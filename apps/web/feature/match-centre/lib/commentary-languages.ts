import type { BallItem } from "./types";

export type CommentaryLanguage = "en" | "hi" | "bn" | "kn" | "ta" | "te";

export const DEFAULT_COMMENTARY_LANGUAGE: CommentaryLanguage = "en";

export const COMMENTARY_LANGUAGES: ReadonlyArray<{
  code: CommentaryLanguage;
  label: string;
  nativeLabel: string;
}> = [
  { code: "en", label: "English", nativeLabel: "English" },
  { code: "hi", label: "Hindi", nativeLabel: "हिंदी" },
  { code: "bn", label: "Bangla", nativeLabel: "বাংলা" },
  { code: "kn", label: "Kannada", nativeLabel: "ಕನ್ನಡ" },
  { code: "ta", label: "Tamil", nativeLabel: "தமிழ்" },
  { code: "te", label: "Telugu", nativeLabel: "తెలుగు" },
];

export function isCommentaryLanguage(value: string): value is CommentaryLanguage {
  return COMMENTARY_LANGUAGES.some((language) => language.code === value);
}

export function detectCommentaryLanguage(locale: string | null | undefined): CommentaryLanguage {
  if (!locale) return DEFAULT_COMMENTARY_LANGUAGE;
  const base = locale.toLowerCase().split("-")[0] ?? "";
  return isCommentaryLanguage(base) ? base : DEFAULT_COMMENTARY_LANGUAGE;
}

export const COMMENTARY_COPY: Record<
  CommentaryLanguage,
  {
    heading: string;
    live: string;
    empty: string;
    over: string;
    recentDeliveries: string;
  }
> = {
  en: {
    heading: "Ball-by-ball",
    live: "Live commentary",
    empty: "Waiting for the first ball. The feed updates live.",
    over: "Over",
    recentDeliveries: "Recent deliveries",
  },
  hi: {
    heading: "बॉल-दर-बॉल",
    live: "लाइव कमेंट्री",
    empty: "पहली गेंद का इंतज़ार है। फ़ीड लाइव अपडेट होती रहेगी।",
    over: "ओवर",
    recentDeliveries: "हाल की गेंदें",
  },
  bn: {
    heading: "বল-বল",
    live: "লাইভ ধারাভাষ্য",
    empty: "প্রথম বলের অপেক্ষা। ফিড লাইভ আপডেট হবে।",
    over: "ওভার",
    recentDeliveries: "সাম্প্রতিক ডেলিভারি",
  },
  kn: {
    heading: "ಬಾಲ್-ಬೈ-ಬಾಲ್",
    live: "ಲೈವ್ ಕಾಮೆಂಟರಿ",
    empty: "ಮೊದಲ ಎಸೆತಕ್ಕಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ. ಫೀಡ್ ಲೈವ್ ಆಗಿ ಅಪ್‌ಡೇಟ್ ಆಗುತ್ತದೆ.",
    over: "ಓವರ್",
    recentDeliveries: "ಇತ್ತೀಚಿನ ಎಸೆತಗಳು",
  },
  ta: {
    heading: "பால்-பை-பால்",
    live: "நேரலை வர்ணனை",
    empty: "முதல் பந்துக்காக காத்திருக்கிறது. ஃபீட் நேரலையாக புதுப்பிக்கப்படும்.",
    over: "ஓவர்",
    recentDeliveries: "சமீபத்திய பந்துகள்",
  },
  te: {
    heading: "బాల్-బై-బాల్",
    live: "లైవ్ వ్యాఖ్యానం",
    empty: "మొదటి బంతి కోసం వేచి ఉంది. ఫీడ్ లైవ్‌గా అప్‌డేట్ అవుతుంది.",
    over: "ఓవర్",
    recentDeliveries: "ఇటీవలి బంతులు",
  },
};

const DELIVERY_TERMS: Record<
  CommentaryLanguage,
  Record<"wide" | "no_ball" | "bye" | "leg_bye", string>
> = {
  en: { wide: "wide", no_ball: "no-ball", bye: "bye", leg_bye: "leg bye" },
  hi: { wide: "वाइड", no_ball: "नो-बॉल", bye: "बाई", leg_bye: "लेग बाई" },
  bn: { wide: "ওয়াইড", no_ball: "নো-বল", bye: "বাই", leg_bye: "লেগ বাই" },
  kn: { wide: "ವೈಡ್", no_ball: "ನೋ-ಬಾಲ್", bye: "ಬೈ", leg_bye: "ಲೆಗ್ ಬೈ" },
  ta: { wide: "வைட்", no_ball: "நோ-பால்", bye: "பை", leg_bye: "லெக் பை" },
  te: { wide: "వైడ్", no_ball: "నో-బాల్", bye: "బై", leg_bye: "లెగ్ బై" },
};

const WICKET_TERMS: Record<CommentaryLanguage, Record<string, string>> = {
  en: { caught: "caught", bowled: "bowled", lbw: "lbw", "run out": "run out", stumped: "stumped" },
  hi: { caught: "कैच", bowled: "बोल्ड", lbw: "एलबीडब्ल्यू", "run out": "रन आउट", stumped: "स्टंप्ड" },
  bn: { caught: "ক্যাচ", bowled: "বোল্ড", lbw: "এলবিডব্লিউ", "run out": "রান আউট", stumped: "স্টাম্পড" },
  kn: { caught: "ಕ್ಯಾಚ್", bowled: "ಬೌಲ್ಡ್", lbw: "ಎಲ್‌ಬಿಡಬ್ಲ್ಯೂ", "run out": "ರನ್ ಔಟ್", stumped: "ಸ್ಟಂಪ್ಡ್" },
  ta: { caught: "கேட்ச்", bowled: "பவுல்ட்", lbw: "எல்பிடபிள்யூ", "run out": "ரன் அவுட்", stumped: "ஸ்டம்ப்ட்" },
  te: { caught: "క్యాచ్", bowled: "బౌల్డ్", lbw: "ఎల్‌బీడబ్ల్యూ", "run out": "రన్ అవుట్", stumped: "స్టంప్డ్" },
};

function runsText(language: CommentaryLanguage, runs: number): string {
  if (language === "en") return `${runs} run${runs === 1 ? "" : "s"}`;
  if (language === "hi") return `${runs} रन`;
  if (language === "bn") return `${runs} রান`;
  if (language === "kn") return `${runs} ರನ್`;
  if (language === "ta") return `${runs} ரன்`;
  return `${runs} రన్లు`;
}

function wicketTypeLabel(language: CommentaryLanguage, wicketType: string | null): string {
  if (!wicketType) return "";
  const key = wicketType.toLowerCase();
  return WICKET_TERMS[language][key] ?? wicketType;
}

export function commentaryText(ball: BallItem, language: CommentaryLanguage): string {
  const bowler = ball.bowler ?? "Bowler";
  const striker = ball.striker ?? "Batter";

  if (ball.isWicket) {
    const who = ball.dismissedPlayer ?? ball.striker;
    const kind = wicketTypeLabel(language, ball.wicketType);
    const detail = [who, kind ? `(${kind})` : ""].filter(Boolean).join(" ");
    switch (language) {
      case "hi":
        return `${bowler} की गेंद पर ${striker} आउट!${detail ? ` ${detail}` : ""}।`;
      case "bn":
        return `${bowler}-এর বলে ${striker} আউট!${detail ? ` ${detail}` : ""}।`;
      case "kn":
        return `${bowler} ಎಸೆತಕ್ಕೆ ${striker} ಔಟ್!${detail ? ` ${detail}` : ""}.`;
      case "ta":
        return `${bowler} பந்தில் ${striker} ஆட்டமிழந்தார்!${detail ? ` ${detail}` : ""}.`;
      case "te":
        return `${bowler} బంతికి ${striker} అవుట్!${detail ? ` ${detail}` : ""}.`;
      default:
        return `${bowler} to ${striker}, OUT!${detail ? ` ${detail}` : ""}.`;
    }
  }

  if (ball.deliveryType !== "legal") {
    const term = DELIVERY_TERMS[language][ball.deliveryType];
    const runs = runsText(language, ball.runs);
    switch (language) {
      case "hi":
        return `${bowler} की गेंद पर ${striker}, ${term}, ${runs}।`;
      case "bn":
        return `${bowler}-এর বলে ${striker}, ${term}, ${runs}।`;
      case "kn":
        return `${bowler} ಎಸೆತಕ್ಕೆ ${striker}, ${term}, ${runs}.`;
      case "ta":
        return `${bowler} பந்தில் ${striker}, ${term}, ${runs}.`;
      case "te":
        return `${bowler} బంతికి ${striker}, ${term}, ${runs}.`;
      default:
        return `${bowler} to ${striker}, ${term}, ${runs}.`;
    }
  }

  if (ball.runs === 0) {
    switch (language) {
      case "hi":
        return `${bowler} की गेंद पर ${striker}, कोई रन नहीं।`;
      case "bn":
        return `${bowler}-এর বলে ${striker}, কোনো রান নেই।`;
      case "kn":
        return `${bowler} ಎಸೆತಕ್ಕೆ ${striker}, ರನ್ ಇಲ್ಲ.`;
      case "ta":
        return `${bowler} பந்தில் ${striker}, ரன் இல்லை.`;
      case "te":
        return `${bowler} బంతికి ${striker}, రన్ లేదు.`;
      default:
        return `${bowler} to ${striker}, no run.`;
    }
  }

  if (ball.runs === 4) {
    switch (language) {
      case "hi":
        return `${bowler} की गेंद पर ${striker}, चौका!`;
      case "bn":
        return `${bowler}-এর বলে ${striker}, চার!`;
      case "kn":
        return `${bowler} ಎಸೆತಕ್ಕೆ ${striker}, ನಾಲ್ಕು!`;
      case "ta":
        return `${bowler} பந்தில் ${striker}, நான்கு!`;
      case "te":
        return `${bowler} బంతికి ${striker}, నాలుగు!`;
      default:
        return `${bowler} to ${striker}, FOUR!`;
    }
  }

  if (ball.runs === 6) {
    switch (language) {
      case "hi":
        return `${bowler} की गेंद पर ${striker}, छक्का!`;
      case "bn":
        return `${bowler}-এর বলে ${striker}, ছক্কা!`;
      case "kn":
        return `${bowler} ಎಸೆತಕ್ಕೆ ${striker}, ಆರು!`;
      case "ta":
        return `${bowler} பந்தில் ${striker}, ஆறு!`;
      case "te":
        return `${bowler} బంతికి ${striker}, ఆరు!`;
      default:
        return `${bowler} to ${striker}, SIX!`;
    }
  }

  const runs = runsText(language, ball.runs);
  switch (language) {
    case "hi":
      return `${bowler} की गेंद पर ${striker}, ${runs}।`;
    case "bn":
      return `${bowler}-এর বলে ${striker}, ${runs}।`;
    case "kn":
      return `${bowler} ಎಸೆತಕ್ಕೆ ${striker}, ${runs}.`;
    case "ta":
      return `${bowler} பந்தில் ${striker}, ${runs}.`;
    case "te":
      return `${bowler} బంతికి ${striker}, ${runs}.`;
    default:
      return `${bowler} to ${striker}, ${runs}.`;
  }
}
