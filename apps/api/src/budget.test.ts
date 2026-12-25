import { once } from "node:events";
import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { persistentBudget, parseLimits } from "./budget.ts";

const limits = {
  explain: { daily: 2, total: 3 },
  speech: { daily: 2, total: 4 },
  transcribe: { daily: 1, total: 2 },
};
const iso = (day: string) => () => new Date(day + "T10:00:00Z");
function fixture(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "samjhado-budget-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, "counter.sqlite");
}

test("persistent attempts survive reopening; UTC day reset does not reset total; products separate", (t) => {
  const file = fixture(t),
    today = iso("2026-12-25"),
    tomorrow = iso("2026-12-26");
  const first = persistentBudget(file, limits, today);
  assert.equal(first("explain"), "ok");
  assert.equal(first("explain"), "ok");
  assert.equal(persistentBudget(file, limits, today)("explain"), "limit");
  assert.equal(first("speech"), "ok");
  assert.equal(first("transcribe"), "ok");
  const next = persistentBudget(file, limits, tomorrow);
  assert.equal(next("explain"), "ok");
  assert.equal(next("explain"), "limit");
  assert.equal(next("transcribe"), "ok");
  assert.equal(next("transcribe"), "limit");
  assert.equal(first("speech"), "unavailable"); // clock moved backward relative to persisted rows
});

test("malformed state is not silently reset; disabled and invalid configuration fail closed", (t) => {
  const file = fixture(t);
  writeFileSync(file, "corrupt state");
  assert.equal(persistentBudget(file, limits)("explain"), "unavailable");
  const good = fixture(t),
    take = persistentBudget(good, limits);
  assert.equal(take("explain"), "ok");
  const db = new DatabaseSync(good);
  db.exec("DELETE FROM attempts WHERE product='speech'");
  db.close();
  assert.equal(take("explain"), "unavailable");
  assert.equal(parseLimits({ SAMJHADO_EXPLAIN_DAILY: "0" })?.explain.daily, 0);
  assert.equal(parseLimits({ SAMJHADO_EXPLAIN_DAILY: "-1" }), null);
  assert.equal(parseLimits({ SAMJHADO_SPEECH_TOTAL: "1000000" }), null);
  assert.equal(parseLimits({ SAMJHADO_TRANSCRIBE_DAILY: "1.5" }), null);
});

test("concurrent processes cannot overshoot durable cap", async (t) => {
  const file = fixture(t);
  const day = iso("2026-12-25");
  assert.equal(persistentBudget(file, limits, day)("speech"), "ok");
  const module = new URL("./budget.ts", import.meta.url).href;
  const code = `import { persistentBudget } from ${JSON.stringify(module)};const take=persistentBudget(${JSON.stringify(file)},${JSON.stringify(limits)},()=>new Date("2026-12-25T10:00:00Z"));console.log(take("explain"));`;
  const results = await Promise.all(
    Array.from(
      { length: 6 },
      () =>
        new Promise<string>((resolve, reject) => {
          const child = spawn(
            process.execPath,
            ["--input-type=module", "-e", code],
            { stdio: ["ignore", "pipe", "ignore"] },
          );
          let stdout = "";
          child.stdout.on("data", (chunk) => (stdout += chunk));
          child.on("error", reject);
          child.on("exit", (code) =>
            code === 0
              ? resolve(stdout.trim())
              : reject(Error("child exited " + code)),
          );
        }),
    ),
  );
  assert.equal(results.filter((r) => r === "ok").length, 2);
  assert.equal(results.filter((r) => r === "limit").length, 4);
});

test("real route adapters reserve only new calls, count failures, and preserve non-provider functionality when blocked", async (t) => {
  const { default: express } = await import("express");
  const { explanationRoute } = await import("./explain.ts");
  const { speechRoute } = await import("./speech.ts");
  const { transcriptionRoute } = await import("./transcribe.ts");
  const file = fixture(t);
  const caps = {
    explain: { daily: 1, total: 1 },
    speech: { daily: 1, total: 1 },
    transcribe: { daily: 1, total: 1 },
  };
  const take = persistentBudget(file, caps);
  const keyBefore = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "synthetic-test-key";
  t.after(() => {
    if (keyBefore === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = keyBefore;
  });
  let ec = 0,
    sc = 0,
    tc = 0;
  const server = express()
    .use(express.json())
    .post(
      "/explain",
      explanationRoute(
        async () => {
          ec++;
          return { parts: [{ id: 1, speech: "Read this notice." }] };
        },
        () => true,
        take,
      ),
    )
    .post(
      "/speech",
      speechRoute(async () => {
        sc++;
        throw Error("synthetic service failure");
      }, take),
    )
    .use(
      "/transcribe",
      transcriptionRoute(
        async () => {
          tc++;
          return "Where is the notice?";
        },
        () => true,
        take,
      ),
    )
    .get("/local-source", (_req, res) => res.send("Original synthetic notice"))
    .listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  const base = "http://127.0.0.1:" + addr.port;
  const send = (route: string, body: unknown) =>
    fetch(base + route, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const explain = {
    language: "en",
    audience: "family",
    passages: ["Read this notice."],
  };
  assert.equal(
    (await send("/explain", { ...explain, passages: [""] })).status,
    400,
  );
  assert.equal((await send("/explain", explain)).status, 200);
  assert.equal((await send("/explain", explain)).status, 200); // same cached reply is free
  assert.equal(
    (await send("/explain", { ...explain, audience: "student" })).status,
    429,
  );
  assert.equal(
    (await send("/speech", { text: "Synthetic notice", language: "en" }))
      .status,
    502,
  );
  assert.equal(
    (await send("/speech", { text: "Synthetic notice", language: "en" }))
      .status,
    429,
  ); // failed provider attempt still counted
  const wav = Buffer.alloc(44 + 16000 * 2);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(16000, 24);
  wav.writeUInt32LE(32000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(wav.length - 44, 40);
  const record = () =>
    fetch(base + "/transcribe?language=en", {
      method: "POST",
      headers: { "Content-Type": "audio/wav" },
      body: new Uint8Array(wav),
    });
  assert.equal((await record()).status, 200);
  assert.equal((await record()).status, 429);
  assert.deepEqual([ec, sc, tc], [1, 1, 1]);
  const db = new DatabaseSync(file);
  const rows = db
    .prepare("SELECT product,daily,total FROM attempts ORDER BY product")
    .all();
  assert.deepEqual(
    rows.map((r) => [r.product, r.daily, r.total]),
    [
      ["explain", 1, 1],
      ["speech", 1, 1],
      ["transcribe", 1, 1],
    ],
  );
  const columns = db.prepare("PRAGMA table_info(attempts)").all();
  assert.deepEqual(
    columns.map((c) => c.name),
    ["product", "day", "daily", "total"],
  );
  db.exec("DELETE FROM attempts WHERE product='speech'");
  db.close();
  assert.equal(
    (await send("/explain", { ...explain, audience: "general" })).status,
    503,
  );
  assert.equal(
    (await send("/speech", { text: "another notice", language: "en" })).status,
    503,
  );
  assert.equal((await record()).status, 503);
  assert.deepEqual([ec, sc, tc], [1, 1, 1]);
  assert.equal(
    await (await fetch(base + "/local-source")).text(),
    "Original synthetic notice",
  );
});
