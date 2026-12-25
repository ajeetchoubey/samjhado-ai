import { normalizeDigits } from "../../shared/languages.ts";
// Practice only explicit quantities in the original, never invented facts or distractors.
const digit = "[0-9०-९০-৯]";
const time =
  digit + "{1,2}:" + digit + "{2}(?:[ \\t]*(?:AM|PM|बजे|वाजता|টায়|টায়))?";
const clock = digit + "{1,2}[ \\t]*(?:AM|PM|बजे|वाजता|টায়|টায়)";
const date = digit + "{1,4}[-/]" + digit + "{1,2}[-/]" + digit + "{1,4}";
const amount = digit + "+(?:," + digit + "{2,3})*(?:\\." + digit + "+)?";
const money = "(?:₹|INR[ \\t]+)[ \\t]*" + amount;
const percent = amount + "[ \\t]*%";
const detail = new RegExp(
  "(?<![\\p{L}\\p{M}\\p{N}])(?:" +
    [date, time, clock, money, percent].join("|") +
    ")(?![\\p{L}\\p{M}\\p{N}])",
  "giu",
);

export type Detail = { before: string; after: string; answer: string };
export function details(source: string): Detail[] {
  return Array.from(source.matchAll(detail), (match) => ({
    before: source.slice(0, match.index),
    after: source.slice(match.index + match[0].length),
    answer: match[0],
  }));
}

// Match formatting variants only. Never treat different dates, units or times as equivalent.
export function matches(input: string, answer: string): boolean {
  const normalized = (text: string) =>
    normalizeDigits(text.normalize("NFKC").trim())
      .toLowerCase()
      .replace(/\s+/gu, " ")
      .replace(/\s*(am|pm|बजे|वाजता|টায়|টায়|%)$/u, "$1")
      .replace(/^₹\s*/u, "₹")
      .replace(/^inr\s+/u, "₹");
  return !!input.trim() && normalized(input) === normalized(answer);
}
