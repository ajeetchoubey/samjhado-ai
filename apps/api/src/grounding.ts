import { normalizeDigits } from "../../shared/languages.ts";
// Conservative mechanical checks only. They do not establish semantic truth or certify a notice.
const amount = "[+\\-]?\\d+(?:[.,:/-]\\d+)*";
const quantity = new RegExp(
  "(?:₹|INR\\s*|Rs\\.?\\s*)\\s*" +
    amount +
    "|" +
    amount +
    "(?:\\s*(?:am\\b|pm\\b|%|रुपये|रुपए|रुपया|रु\\.?))?",
  "giu",
);

function normalize(text: string) {
  return normalizeDigits(
    text
      .normalize("NFC")
      .replace(/−/gu, "-")
      .replace(/\b(?:Rs\.?|INR)\s*(?=[+\-\d०-९০-৯])/giu, "₹"),
  );
}
function value(raw: string) {
  const s = raw.toLowerCase().replace(/\s+/gu, "");
  return s
    .replace(/^(?:inr|rs\.?)/u, "₹")
    .replace(/^(\d[\d.,]*)रुप(?:ये|ए|या)$/u, "₹$1")
    .replace(/^(\d[\d.,]*)रु\.?$/u, "₹$1");
}
type Kind = "money" | "dateTime" | "percent" | "plain";
function kind(n: string): Kind {
  if (n.startsWith("₹")) return "money";
  if (n.endsWith("%")) return "percent";
  if (/[:/-]|(?:am|pm)$/u.test(n)) return "dateTime";
  return "plain";
}

const labels: ReadonlyArray<{ kind: Kind; role: string; regex: RegExp }> = [
  {
    kind: "dateTime",
    role: "report",
    regex:
      /\b(?:report(?:ing)?|arriv(?:e|al|ing)|reach)\b|पहुँच|पहुंच|आना|आएँ|आयें|आइए|उपस्थित|पोहोच|हजर|यावे|পৌঁছ|পৌছ|উপস্থিত|আসুন|আসতে/iu,
  },
  {
    kind: "dateTime",
    role: "start",
    regex:
      /\b(?:starts?|starting|begins?|beginning|commence[sd]?|commencement)\b|शुरू|शुरुआत|प्रारंभ|प्रारम्भ|आरंभ|आरम्भ|सुरू|শুরু|আরম্ভ/iu,
  },
  {
    kind: "dateTime",
    role: "deadline",
    regex:
      /\b(?:deadline|due date|last date)\b|अंतिम तिथि|अन्तिम तिथि|आखिरी तारीख|अंतिम तारीख|শে[ষশ] তারিখ|সময়সীমা|সময়সীমা/iu,
  },
  {
    kind: "dateTime",
    role: "end",
    regex:
      /\b(?:ends?|closes?|closing|concludes?)\b|समाप्त|खत्म|ख़त्म|बंद|संपेल|समाप्त|শেষ|বন্ধ/iu,
  },
  { kind: "money", role: "fee", regex: /\bfees?\b|शुल्क|फीस|फ़ीस|ফি|শুল্ক/iu },
  {
    kind: "money",
    role: "deposit",
    regex:
      /\bdeposits?\b|जमा राशि|जमानत राशि|सुरक्षा राशि|अनामत|ठेव रक्कम|জামানত|জমার টাকা/iu,
  },
  {
    kind: "money",
    role: "refund",
    regex: /\brefund(?:ed|s)?\b|वापसी राशि|परतावा|ফেরতের টাকা/iu,
  },
  {
    kind: "percent",
    role: "discount",
    regex: /\bdiscounts?\b|छूट|सवलत|ছাড়|ছাড়/iu,
  },
  {
    kind: "percent",
    role: "tax",
    regex: /\b(?:tax|gst)\b|कर दर|जीएसटी|জিএসটি|কর হার/iu,
  },
];

function markers(text: string) {
  const except = /\bexcept\b|सिवाय|छोड़कर|वगळता|व्यतिरिक्त|ব্যতীত/iu.test(text);
  const unless =
    /\bunless\b|जब तक[^।.!?;]*?(?:नहीं|न\s)|जोपर्यंत[^।.!?;]*?नाही|যতক্ষণ[^।.!?;]*?না/iu.test(
      text,
    );
  // Exclude common non-negating limit phrases and the conditional idiom above.
  const rest = text
    .replace(
      /\b(?:no later than|not later than|not more than|not less than|no earlier than|not earlier than)\b/giu,
      " ",
    )
    .replace(
      /जब तक[^।.!?;]*?(?:नहीं|न\s)|जोपर्यंत[^।.!?;]*?नाही|যতক্ষণ[^।.!?;]*?না/gu,
      " ",
    );
  const negation =
    /\b(?:not|no|never|without|non[- ]?refundable|prohibited|forbidden|cannot|can't|mustn't|needn't)\b|नहीं|निषिद्ध|वर्जित|प्रतिबंध|मना|बिना|नाही|नको|मनाई|নিষিদ্ধ|নেই|নয়|নয়|বিনা|(?<![\p{L}\p{M}])না(?=\s|[।.!?;]|$)|(?<![\p{L}\p{M}])मत\s|(?<![\p{L}\p{M}])न\s/iu.test(
      rest,
    );
  const conditional =
    /\b(?:if|provided that|subject to)\b|(?:यदि|अगर|शर्त पर|जर|अटीवर|যদি|শর্তে)/iu.test(
      text,
    );
  const only = /\bonly\b|केवल|सिर्फ|मात्र|फक्त|শুধু|মাত্র/iu.test(text);
  const upper =
    /\b(?:by|no later than|not later than|at most|not more than|up to)\b|तक|अधिकतम|पर्यंत|कमाल|মধ্যে|পর্যন্ত|সর্বোচ্চ/iu.test(
      text,
    );
  const lower =
    /\b(?:no earlier than|not earlier than|at least|not less than)\b|कम से कम|न्यूनतम|किमान|অন্তত|সর্বনিম্ন/iu.test(
      text,
    );
  return { negation, conditional, only, unless, except, upper, lower };
}
type Markers = ReturnType<typeof markers>;

function details(text: string) {
  const clauses = normalize(text).split(
    /(?<=[.!?])\s+|[।;]\s*|\s+(?:and|then|but|और|तथा|फिर|लेकिन)\s+/iu,
  );
  // Sentence punctuation splits only before whitespace; decimals and dates remain intact.
  return clauses.flatMap((clause) => {
    const m = markers(clause);
    return Array.from(clause.matchAll(quantity), (match) => {
      const n = value(match[0]);
      const k = kind(n);
      const candidates = labels.filter(
        (label) => label.kind === k && label.regex.test(clause),
      );
      return { n, roles: candidates.map((c) => c.role), markers: m };
    });
  });
}
type Failure = "numbers" | "labels" | "conditions";
function same(a: Markers, b: Markers) {
  return (Object.keys(a) as Array<keyof Markers>).every(
    (key) => a[key] === b[key],
  );
}

export function groundingFailure(
  source: string,
  speech: string,
): Failure | null {
  const a = details(source),
    b = details(speech);
  if (a.length !== b.length || a.some((entry, i) => entry.n !== b[i].n))
    return "numbers";
  // When the source clause has one recognized role, require the same single role in the
  // corresponding generated clause. Unrecognized or ambiguous wording is withheld, not asserted.
  for (const [i, item] of a.entries()) {
    if (
      item.roles.length === 1 &&
      (b[i].roles.length !== 1 || b[i].roles[0] !== item.roles[0])
    )
      return "labels";
    if (item.roles.length === 1 && !same(item.markers, b[i].markers))
      return "conditions";
  }
  const {
    upper: sourceUpper,
    lower: sourceLower,
    ...sourceFlags
  } = markers(source);
  const {
    upper: speechUpper,
    lower: speechLower,
    ...speechFlags
  } = markers(speech);
  if (
    Object.keys(sourceFlags).some(
      (key) =>
        sourceFlags[key as keyof typeof sourceFlags] !==
        speechFlags[key as keyof typeof speechFlags],
    )
  )
    return "conditions";
  return null;
}
