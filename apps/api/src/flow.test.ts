import test from "node:test";
import assert from "node:assert/strict";
import { lookup, lesson } from "./flow.ts";
const doc = lesson.parse({
  language: "en",
  title: "Exam",
  parts: ["Test at ten", "Report by nine"].map((source) => ({
    source,
    page: 1,
    speech: source,
  })),
});
for (const [query, index] of [
  ["When is the exam?", 0],
  ["When should I arrive?", 1],
  ["कब आना है?", 1],
  ["Bus parking?", -1],
] as const) {
  test(query, async () =>
    assert.equal((await lookup.invoke({ doc, query })).index, index),
  );
}
test("rejects empty and oversized lessons", () => {
  for (const parts of [[], Array(61).fill(doc.parts[0])])
    assert.equal(lesson.safeParse({ ...doc, parts }).success, false);
});
