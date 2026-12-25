import test from "node:test";
import assert from "node:assert/strict";
import {
  loadDemo,
  demoSearch,
  sampleQuestion,
  demoNotices,
} from "../../web/src/demo-data.ts";

test("only fixed synthetic notices can be opened and explained in both languages", () => {
  for (const fixture of demoNotices) {
    for (const language of ["en", "hi"] as const) {
      const raw = loadDemo(fixture.id, language, false);
      const explained = loadDemo(fixture.id, language, true);
      assert.ok(raw && explained);
      assert.ok(raw.parts.every((p) => p.source === p.speech));
      assert.deepEqual(
        raw.parts.map((p) => p.source),
        explained.parts.map((p) => p.source),
      );
      assert.ok(explained.parts.every((p) => p.source !== p.speech));
      if (language === "hi")
        assert.ok(
          explained.parts.every((p) => /[\u0900-\u097f]/.test(p.speech)),
        );
    }
  }
  assert.equal(loadDemo("attacker-provided-document", "en", true), null);
});
test("sample voice transcript directs local lookup to source, unrelated query abstains", () => {
  for (const fixture of demoNotices)
    for (const language of ["en", "hi"] as const) {
      assert.equal(
        demoSearch(fixture.id, sampleQuestion(fixture.id, language)),
        1,
      );
      assert.equal(demoSearch(fixture.id, "unicorn parking"), -1);
      assert.equal(demoSearch(fixture.id, ""), -1);
    }
});

test("development API refuses a non-loopback bind", async () => {
  const { spawnSync } = await import("node:child_process");
  const result = spawnSync(
    process.execPath,
    [new URL("./server.ts", import.meta.url).pathname],
    {
      env: { ...process.env, HOST: "0.0.0.0", SARVAM_API_KEY: "" },
      timeout: 10000,
      encoding: "utf-8",
    },
  );
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /development API only binds loopback/);
});
