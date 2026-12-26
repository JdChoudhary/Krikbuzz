import { calls } from "./gemini-calls";
import type { balls } from "@repo/database";
import {
  COMMENTARY_LANGUAGES,
  localizedFallbackLine,
  localizedFallbackMap,
  type CommentaryLanguage,
} from "./delivery-phrases";
import type { Model } from "./provider";
import { recordAiScore, withAiTrace, type AiTrace } from "./telemetry";

type Ball = typeof balls.$inferSelect;

function outcome(ball: Ball) {
  const { runs, deliveryType, isWicket, batterRuns, extraRuns } = ball;
  let score = runs === 0 ? "no run" : runs === 1 ? "one run" : runs + " runs";
  if (deliveryType === "wide") score = runs === 1 ? "wide" : runs + " wides";
  if (deliveryType === "no_ball")
    score =
      "no-ball, " +
      batterRuns +
      " off the bat and " +
      extraRuns +
      (extraRuns === 1 ? " extra" : " extras");
  if (deliveryType === "bye") score = runs === 1 ? "one bye" : runs + " byes";
  if (deliveryType === "leg_bye") score = runs === 1 ? "one leg bye" : runs + " leg byes";
  if (!isWicket) return score;
  const dismissal = ball.wicketType?.toLowerCase().replace(/[_-]/g, " ");
  const how =
    dismissal && ["caught", "bowled", "lbw", "run out", "stumped"].includes(dismissal)
      ? dismissal
      : "out";
  return (
    (ball.dismissedPlayer || ball.striker || "Batter") + " " + how + (runs ? ", " + score : "")
  );
}

// Keep the score phrase exact and allow natural delivery verbs while still
// rejecting invented shot types, field positions, milestones, names and numbers.
const vocabulary = new Set(
  [
    "a an the to from off by on in at for with of and but as that this there it is are was",
    "it's that's there's he's they're they've what how oh yes just only here now this time again",
    "comes goes gets takes adds added picks up gives away concedes faces facing against delivers",
    "bowls bowled plays played pushes pushed defends defended hits hit sends sent strikes struck",
    "steers steered nudges nudged collects collected grabs grabbed rotates rotated holds held",
    "beats beat scores scored no-ball nothing room chance way straight cleanly comfortably",
    "delivery ball bat batter bowler bowling pair they them he his their both between ends line",
    "well good great fine superb brilliant excellent lovely nicely crisp tight tidy solid clean",
    "calm cool quiet sharp fast strong smart steady indeed work effort response moment",
  ]
    .join(" ")
    .split(" "),
);

const SCRIPT_RANGES: Record<Exclude<CommentaryLanguage, "en">, RegExp> = {
  hi: /[\u0900-\u097F]/,
  bn: /[\u0980-\u09FF]/,
  kn: /[\u0C80-\u0CFF]/,
  ta: /[\u0B80-\u0BFF]/,
  te: /[\u0C00-\u0C7F]/,
};

function validEnglish(line: string, ball: Ball, score: string) {
  if (!line || line.length > 180 || /[\r\n]/.test(line)) return false;
  let rest = line.toLowerCase();
  const fixed = score.toLowerCase();
  const index = rest.indexOf(fixed);
  if (
    index < 0 ||
    /[a-z0-9]/.test(rest[index - 1] ?? "") ||
    /[a-z0-9]/.test(rest[index + fixed.length] ?? "")
  )
    return false;
  rest = rest.replace(fixed, " ");
  for (const name of [ball.bowler, ball.striker]) {
    if (!name) continue;
    if (!line.includes(name)) return false;
    rest = rest.replaceAll(name.toLowerCase(), " ");
  }
  if (/[^a-z' !,?.—–-]/.test(rest)) return false;
  const allowed = new Set(vocabulary);
  const allow = (words: string) => words.split(" ").forEach((word) => allowed.add(word));
  if (ball.runs === 0 && !ball.isWicket) allow("dot quiet tight tidy nothing doing zero");
  if (ball.runs > 0) allow("scoreboard ticking moving along board total run runs");
  if (ball.batterRuns >= 1 && ball.batterRuns <= 3) allow("run running back across cross quick");
  if (ball.batterRuns === 1) allow("single one");
  if (ball.batterRuns === 2) allow("two double second");
  if (ball.batterRuns === 3) allow("three third");
  if (ball.batterRuns === 4 || ball.batterRuns === 6)
    allow("rope boundary fence finds found all way four");
  if (ball.batterRuns === 6) allow("clears cleared ropes over maximum big huge massive six");
  if (ball.isWicket)
    allow("wicket gone out go has breakthrough dismisses dismissed claims removes");
  return (rest.match(/[a-z']+/g) ?? []).every((word) => allowed.has(word));
}

function validLocalized(line: string, ball: Ball, lang: Exclude<CommentaryLanguage, "en">) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 220 || /[\r\n]/.test(trimmed)) return false;
  if (!SCRIPT_RANGES[lang].test(trimmed)) return false;
  // Disallow fabricated digits outside the delivery's recorded run figures.
  const allowedDigits = new Set([
    String(ball.runs),
    String(ball.batterRuns),
    String(ball.extraRuns),
  ]);
  const digits = trimmed.match(/\d+/g) ?? [];
  return digits.every((token) => allowedDigits.has(token));
}

function parseCommentaryResponse(raw: string): Partial<Record<CommentaryLanguage, string>> | null {
  const stripped = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  if (!stripped.startsWith("{")) return null;
  try {
    const parsed: unknown = JSON.parse(stripped);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    const out: Partial<Record<CommentaryLanguage, string>> = {};
    for (const lang of COMMENTARY_LANGUAGES) {
      if (typeof record[lang] === "string") out[lang] = record[lang].trim();
    }
    return out;
  } catch {
    return null;
  }
}

export interface GeneratedCommentary {
  content: string;
  translations: Record<CommentaryLanguage, string>;
  model: string;
}

export async function generateCommentary(
  model: Model,
  ball: Ball,
  trace: AiTrace,
): Promise<GeneratedCommentary | null> {
  const fallbackMap = localizedFallbackMap(ball);
  const fallback = (): GeneratedCommentary => ({
    content: fallbackMap.en,
    translations: fallbackMap,
    model: "template",
  });
  if (!model) return fallback();
  const score = outcome(ball);
  const prompt = JSON.stringify({
    bowler: ball.bowler,
    batter: ball.striker,
    deliveryType: ball.deliveryType,
    runs: ball.runs,
    batterRuns: ball.batterRuns,
    extraRuns: ball.extraRuns,
    wicket: ball.isWicket,
    outcome: score,
    languages: COMMENTARY_LANGUAGES,
  });
  return withAiTrace(trace, async () => {
    try {
      const raw = (await model.complete(prompt, trace)).trim();
      const parsed = parseCommentaryResponse(raw);
      if (parsed) {
        const english = parsed.en ?? "";
        const enValid = validEnglish(english, ball, score);
        const translations: Record<CommentaryLanguage, string> = {
          ...fallbackMap,
          ...(enValid ? { en: english } : {}),
        };
        let acceptedCount = enValid ? 1 : 0;
        for (const lang of COMMENTARY_LANGUAGES) {
          if (lang === "en") continue;
          const candidate = parsed[lang];
          if (candidate && validLocalized(candidate, ball, lang)) {
            translations[lang] = candidate;
            acceptedCount++;
          } else {
            translations[lang] = localizedFallbackLine(ball, lang);
          }
        }
        const accepted = enValid;
        recordAiScore({
          name: "grounding_valid",
          value: acceptedCount / COMMENTARY_LANGUAGES.length,
          comment: enValid
            ? `${acceptedCount}/${COMMENTARY_LANGUAGES.length} languages verified`
            : "Unsupported English delivery details",
        });
        if (accepted) {
          return {
            content: translations.en,
            translations,
            model: model.name,
          };
        }
        if (process.env.AI_DEBUG === "true")
          console.info("[AI] commentary fallback: unsupported multilingual wording");
        return fallback();
      }

      // Backward compatibility for single-line English model responses / tests.
      const accepted = validEnglish(raw, ball, score);
      recordAiScore({
        name: "grounding_valid",
        value: Number(accepted),
        comment: accepted ? "Delivery verified" : "Unsupported delivery details",
      });
      if (accepted) {
        return {
          content: raw,
          translations: { ...fallbackMap, en: raw },
          model: model.name,
        };
      }
      if (process.env.AI_DEBUG === "true")
        console.info("[AI] commentary fallback: unsupported wording");
    } catch (error) {
      recordAiScore({ name: "grounding_valid", value: 0, comment: "Commentary provider failed" });
      // Leave the durable job pending so the worker backs off and retries after a 429.
      if (error instanceof Error && "statusCode" in error && error.statusCode === 429) return null;
    }
    return fallback();
  });
}

/** Only reuse reviewed English calls with exactly the same scoring outcome. */
export function reuseCommentary(ball: Ball): GeneratedCommentary | null {
  if (
    !ball.bowler ||
    !ball.striker ||
    (ball.isWicket && ball.dismissedPlayer && ball.dismissedPlayer !== ball.striker)
  )
    return null;
  const key = outcome({ ...ball, striker: "BatterName", dismissedPlayer: "BatterName" });
  const options = calls.lines[key];
  if (!options?.length) return null;
  const content = options[ball.seq % options.length]!.replace(/BowlerName|BatterName/g, (token) =>
    token === "BowlerName" ? ball.bowler! : ball.striker!,
  );
  if (!validEnglish(content, ball, outcome(ball))) return null;
  return {
    content,
    translations: { ...localizedFallbackMap(ball), en: content },
    model: "cached:" + calls.model,
  };
}
