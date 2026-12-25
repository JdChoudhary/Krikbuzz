import type { balls } from "@repo/database";

export const COMMENTARY_LANGUAGES = ["en", "hi", "bn", "kn", "ta", "te"] as const;
export type CommentaryLanguage = (typeof COMMENTARY_LANGUAGES)[number];

type Delivery = Pick<
  typeof balls.$inferSelect,
  | "seq"
  | "bowler"
  | "striker"
  | "runs"
  | "batterRuns"
  | "extraRuns"
  | "isWicket"
  | "wicketType"
  | "dismissedPlayer"
  | "deliveryType"
  | "ballInOver"
  | "isLegal"
>;

function name(value: string | null, fallback: string) {
  return value?.replace(/\s+/g, " ").trim() || fallback;
}

function runCount(n: number) {
  return n === 1 ? "one run" : n + " runs";
}

function extras(ball: Delivery) {
  const { runs, batterRuns, extraRuns } = ball;
  switch (ball.deliveryType) {
    case "wide":
      return runs === 1
        ? "Wide! One extra and another ball to come."
        : "Wide! " + runs + " runs in extras and another ball to come.";
    case "no_ball":
      return batterRuns
        ? "No-ball! " +
            batterRuns +
            " off the bat plus " +
            (extraRuns === 1 ? "one extra" : extraRuns + " extras") +
            ". That's " +
            runs +
            " in all."
        : "No-ball! " +
            (runs === 1 ? "One extra" : runs + " extras") +
            " and the ball won't count.";
    case "bye":
      return runs === 1
        ? "They take a bye. Nothing off the bat."
        : runs + " byes. Nothing off the bat.";
    case "leg_bye":
      return runs === 1 ? "They cross for a leg bye." : runs + " leg byes added to the total.";
    default:
      return "";
  }
}

function calls(ball: Delivery): string[] {
  const bowler = name(ball.bowler, "The bowler");
  const batter = name(ball.striker, "the batter");
  const intro = bowler + " to " + batter;
  const extra = extras(ball);
  if (ball.isWicket) {
    const out = name(ball.dismissedPlayer, batter);
    const how = ball.wicketType?.toLowerCase().replace(/[ _-]/g, "");
    const runs = extra || (ball.runs ? "They also pick up " + runCount(ball.runs) + "." : "");
    const call =
      how === "runout"
        ? "Run out! " + out + " has to go."
        : how === "caught"
          ? "Caught! " + out + " has to go."
          : how === "bowled"
            ? "Bowled! " + out + " has to go. The stumps are down!"
            : how === "lbw"
              ? "Out lbw! " + out + " is trapped in front."
              : how === "stumped"
                ? "Stumped! " + out + " has to go."
                : "Wicket! " + out + " has to go.";
    return [(intro + ". " + call + " " + runs).trim()];
  }
  if (extra) return [intro + ". " + extra];
  switch (ball.runs) {
    case 0:
      return [
        bowler + " keeps " + batter + " quiet. No run.",
        intro + ", and there's no way through. A dot ball.",
        "Nothing on offer for " + batter + " there. A dot for " + bowler + ".",
        intro + ". No run this time.",
      ];
    case 1:
      return [
        intro + ". They take the single.",
        "Just the one for " + batter + " off " + bowler + ".",
        intro + ", and they cross for one.",
        "A single for " + batter + " off " + bowler + ".",
      ];
    case 2:
      return [
        intro + ". They're back for the second!",
        "Two for " + batter + " off " + bowler + ". Good running between the wickets.",
      ];
    case 3:
      return [
        intro + ". Back for a third! Three runs.",
        "Plenty of running there! Three for " + batter + " off " + bowler + ".",
      ];
    case 4:
      return [
        "FOUR! " + batter + " finds the boundary off " + bowler + ".",
        intro + ", and away it goes to the rope! Four runs.",
        "That's four! " + batter + " gets the better of " + bowler + " this time.",
      ];
    case 6:
      return [
        "SIX! " + batter + " clears the rope off " + bowler + "!",
        intro + ", and that's gone all the way! Six runs.",
        "Over the rope! Six for " + batter + " off " + bowler + ".",
      ];
    default:
      return [intro + ". That's " + runCount(ball.runs) + " off the bat."];
  }
}

// Keep each call intact so the model cannot mix incompatible fragments.
// Rotate the shortlist so identical outcomes vary even in template mode.
export function deliveryPhrases(ball: Delivery) {
  const lines = calls(ball);
  const start = ball.seq % lines.length;
  const suffix = ball.isLegal && ball.ballInOver === 6 ? " End of the over." : "";
  return [
    Array.from(
      { length: Math.min(2, lines.length) },
      (_, i) => lines[(start + i) % lines.length] + suffix,
    ),
  ];
}

const DELIVERY_TERMS: Record<
  Exclude<CommentaryLanguage, "en">,
  Record<"wide" | "no_ball" | "bye" | "leg_bye", string>
> = {
  hi: { wide: "वाइड", no_ball: "नो-बॉल", bye: "बाई", leg_bye: "लेग बाई" },
  bn: { wide: "ওয়াইড", no_ball: "নো-বল", bye: "বাই", leg_bye: "লেগ বাই" },
  kn: { wide: "ವೈಡ್", no_ball: "ನೋ-ಬಾಲ್", bye: "ಬೈ", leg_bye: "ಲೆಗ್ ಬೈ" },
  ta: { wide: "வைட்", no_ball: "நோ-பால்", bye: "பை", leg_bye: "லெக் பை" },
  te: { wide: "వైడ్", no_ball: "నో-బాల్", bye: "బై", leg_bye: "లెగ్ బై" },
};

const WICKET_TERMS: Record<Exclude<CommentaryLanguage, "en">, Record<string, string>> = {
  hi: { caught: "कैच", bowled: "बोल्ड", lbw: "एलबीडब्ल्यू", runout: "रन आउट", stumped: "स्टंप्ड" },
  bn: { caught: "ক্যাচ", bowled: "বোল্ড", lbw: "এলবিডব্লিউ", runout: "রান আউট", stumped: "স্টাম্পড" },
  kn: { caught: "ಕ್ಯಾಚ್", bowled: "ಬೌಲ್ಡ್", lbw: "ಎಲ್‌ಬಿಡಬ್ಲ್ಯೂ", runout: "ರನ್ ಔಟ್", stumped: "ಸ್ಟಂಪ್ಡ್" },
  ta: { caught: "கேட்ச்", bowled: "பவுல்ட்", lbw: "எல்பிடபிள்யூ", runout: "ரன் அவுட்", stumped: "ஸ்டம்ப்ட்" },
  te: { caught: "క్యాచ్", bowled: "బౌల్డ్", lbw: "ఎల్‌బీడబ్ల్యూ", runout: "రన్ అవుట్", stumped: "స్టంప్డ్" },
};

const OVER_END: Record<Exclude<CommentaryLanguage, "en">, string> = {
  hi: " ओवर समाप्त।",
  bn: " ওভার শেষ।",
  kn: " ಓವರ್ ಮುಗಿಯಿತು.",
  ta: " ஓவர் முடிந்தது.",
  te: " ఓవర్ ముగిసింది.",
};

function localizedRuns(lang: Exclude<CommentaryLanguage, "en">, runs: number) {
  if (lang === "hi") return `${runs} रन`;
  if (lang === "bn") return `${runs} রান`;
  if (lang === "kn") return `${runs} ರನ್`;
  if (lang === "ta") return `${runs} ரன்`;
  return `${runs} రన్లు`;
}

export function localizedFallbackLine(ball: Delivery, lang: CommentaryLanguage): string {
  if (lang === "en") return deliveryPhrases(ball)[0]![0]!;
  const bowler = name(ball.bowler, "Bowler");
  const batter = name(ball.striker, "Batter");
  const overEnd = ball.isLegal && ball.ballInOver === 6 ? OVER_END[lang] : "";
  const lead =
    lang === "hi"
      ? `${bowler} की गेंद पर ${batter}`
      : lang === "bn"
        ? `${bowler}-এর বলে ${batter}`
        : lang === "kn"
          ? `${bowler} ಎಸೆತಕ್ಕೆ ${batter}`
          : lang === "ta"
            ? `${bowler} பந்தில் ${batter}`
            : `${bowler} బంతికి ${batter}`;
  const stop = lang === "hi" || lang === "bn" ? "।" : ".";

  if (ball.isWicket) {
    const out = name(ball.dismissedPlayer, batter);
    const howKey = ball.wicketType?.toLowerCase().replace(/[ _-]/g, "") ?? "";
    const how = WICKET_TERMS[lang][howKey] ?? "";
    const extraText = ball.runs ? `, ${localizedRuns(lang, ball.runs)}` : "";
    const outWord =
      lang === "hi"
        ? "आउट!"
        : lang === "bn"
          ? "আউট!"
          : lang === "kn"
            ? "ಔಟ್!"
            : lang === "ta"
              ? "ஆட்டமிழந்தார்!"
              : "అవుట్!";
    return `${lead} ${outWord} ${out}${how ? ` (${how})` : ""}${extraText}${stop}${overEnd}`;
  }

  if (ball.deliveryType !== "legal") {
    const term = DELIVERY_TERMS[lang][ball.deliveryType];
    return `${lead}, ${term}, ${localizedRuns(lang, ball.runs)}${stop}${overEnd}`;
  }

  if (ball.runs === 0) {
    const dot =
      lang === "hi"
        ? "कोई रन नहीं"
        : lang === "bn"
          ? "কোনো রান নেই"
          : lang === "kn"
            ? "ರನ್ ಇಲ್ಲ"
            : lang === "ta"
              ? "ரன் இல்லை"
              : "రన్ లేదు";
    return `${lead}, ${dot}${stop}${overEnd}`;
  }

  if (ball.runs === 4) {
    const four =
      lang === "hi"
        ? "चौका!"
        : lang === "bn"
          ? "চার!"
          : lang === "kn"
            ? "ನಾಲ್ಕು!"
            : lang === "ta"
              ? "நான்கு!"
              : "నాలుగు!";
    return `${lead}, ${four}${overEnd}`;
  }

  if (ball.runs === 6) {
    const six =
      lang === "hi"
        ? "छक्का!"
        : lang === "bn"
          ? "ছক্কা!"
          : lang === "kn"
            ? "ಆರು!"
            : lang === "ta"
              ? "ஆறு!"
              : "ఆరు!";
    return `${lead}, ${six}${overEnd}`;
  }

  return `${lead}, ${localizedRuns(lang, ball.runs)}${stop}${overEnd}`;
}

export function localizedFallbackMap(ball: Delivery): Record<CommentaryLanguage, string> {
  return {
    en: localizedFallbackLine(ball, "en"),
    hi: localizedFallbackLine(ball, "hi"),
    bn: localizedFallbackLine(ball, "bn"),
    kn: localizedFallbackLine(ball, "kn"),
    ta: localizedFallbackLine(ball, "ta"),
    te: localizedFallbackLine(ball, "te"),
  };
}
