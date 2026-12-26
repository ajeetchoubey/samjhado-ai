// The shared language registry drives UI, schema and speech-service request codes.
// Script presence is a sanity check, not a language identifier: Marathi and Hindi share Devanagari.
export const languageIds = ["en", "hi", "mr", "bn"] as const;
export type Language = (typeof languageIds)[number];
export const languages = {
  en: {
    name: "English",
    label: "English",
    code: "en-IN",
    speaker: "ratan",
    speakerV4: "aparna_en_edtech",
    script: "Latin",
    check: "Check understanding",
  },
  hi: {
    name: "Hindi",
    label: "हिन्दी",
    code: "hi-IN",
    speaker: "shubh",
    speakerV4: "roopa_hi_companion",
    script: "Devanagari",
    check: "समझ जाँचें",
  },
  mr: {
    name: "Marathi",
    label: "मराठी",
    code: "mr-IN",
    speaker: "ratan",
    speakerV4: "ishita_mr_conversational",
    script: "Devanagari",
    check: "समज तपासा",
  },
  bn: {
    name: "Bengali",
    label: "বাংলা",
    code: "bn-IN",
    speaker: "rehan",
    speakerV4: "arnab_bn_conversation",
    script: "Bengali",
    check: "বুঝেছেন কি না যাচাই করুন",
  },
} as const;
export function isLanguage(value: unknown): value is Language {
  return (
    typeof value === "string" &&
    (languageIds as readonly string[]).includes(value)
  );
}
export function normalizeDigits(value: string) {
  return value.replace(/[०-९০-৯]/gu, (d) =>
    String(d.charCodeAt(0) - (/[०-९]/u.test(d) ? 0x966 : 0x9e6)),
  );
}
export function hasScript(language: Language, text: string) {
  if (language === "en") return /[A-Za-z]/u.test(text);
  if (language === "bn")
    return /[\u0985-\u09B9\u09DC-\u09DF\u09F0-\u09F1]/u.test(text);
  return /[\u0904-\u0939\u0958-\u0961\u0972-\u097F]/u.test(text);
}
export function sourceVoice(text: string, preferred: Language): Language {
  if (hasScript("bn", text)) return "bn";
  if (hasScript("hi", text)) return preferred === "mr" ? "mr" : "hi";
  return "en";
}
