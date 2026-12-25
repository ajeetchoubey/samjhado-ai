import { languageIds, normalizeDigits } from "../../shared/languages.ts";
import { Annotation, StateGraph, START, END } from "@langchain/langgraph";
import { z } from "zod";

export const lesson = z.object({
  title: z.string().trim().min(1).max(120),
  language: z.enum(languageIds),
  parts: z
    .array(
      z.object({
        source: z.string().trim().min(1).max(4000),
        page: z.number().int().min(1).max(5),
        speech: z.string().trim().min(1).max(4000),
      }),
    )
    .min(1)
    .max(60),
});
export type Lesson = z.infer<typeof lesson>;
const State = Annotation.Root({
  doc: Annotation<Lesson>(),
  query: Annotation<string>(),
  index: Annotation<number>(),
  answer: Annotation<string>(),
});
function terms(s: string) {
  return new Set(
    normalizeDigits(s)
      .toLowerCase()
      .replace(
        /\b(when|where|which|what|must|should|the|and|can|are|how|do|is|to|a|i|my|कब|है|क्या)\b/gu,
        " ",
      )
      .replace(
        /arrive|reach|arrival|पहुंचना|पहुँचना|रिपोर्ट|आना|aana|pahuchna|पोहोच[\p{L}\p{M}]*|हजर|यायचे|यावे|पौঁछ|পৌঁছ[\p{L}\p{M}]*|পৌছ[\p{L}\p{M}]*|আসতে|আসুন|উপস্থিত/gu,
        "report",
      )
      .replace(/exam\w*|test|परीक्षा|পরীক্ষা/gu, "exam")
      .replace(/लाना|bring|documents|लाऊँ|आणायचे|आणा|আনতে|আনুন/gu, "carry")
      .split(/[^\p{L}\p{M}\d]+/u)
      .filter(
        (w) =>
          w.length > 1 &&
          ![
            "है",
            "क्या",
            "कब",
            "को",
            "कितने",
            "बजे",
            "का",
            "कधी",
            "किती",
            "वाजता",
            "होईल",
            "काय",
            "কখন",
            "কয়টায়",
            "কত",
            "হবে",
            "কি",
            "বাজে",
          ].includes(w),
      ),
  );
}
export const lookup = new StateGraph(State)
  .addNode("match", ({ doc, query }) => {
    const q = terms(query);
    let best = 0,
      index = -1;
    doc.parts.forEach((part, i) => {
      const words = terms(part.source + " " + part.speech);
      let score = [...q].filter((t) => words.has(t)).length;
      if (q.has("report") && words.has("report")) score += 2;
      if (score > best) {
        index = i;
        best = score;
      }
    });
    return { index };
  })
  .addNode("quote", ({ index, doc }) => ({ answer: doc.parts[index].speech }))
  .addNode("missing", () => ({
    answer: "No matching passage found. Try a word from the document.",
  }))
  .addEdge(START, "match")
  .addConditionalEdges("match", (s) => (s.index < 0 ? "missing" : "quote"))
  .addEdge("quote", END)
  .addEdge("missing", END)
  .compile();
