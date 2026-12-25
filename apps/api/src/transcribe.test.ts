import { memoryBudget } from "./budget.ts";
import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { transcriptionRoute, validWav } from "./transcribe.ts";

function wav(samples = 16000) {
  const b = Buffer.alloc(44 + samples * 2);
  b.write("RIFF", 0);
  b.writeUInt32LE(b.length - 8, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(16000, 24);
  b.writeUInt32LE(32000, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(b.length - 44, 40);
  return b;
}

test("enforce actual duration and canonical PCM format", () => {
  assert.ok(validWav(wav()));
  assert.ok(validWav(wav(240000)));
  assert.ok(!validWav(wav(240001)));
  assert.ok(!validWav(wav(3999)));
  const wrongRate = wav();
  wrongRate.writeUInt32LE(8000, 24);
  assert.ok(!validWav(wrongRate));
  const wrongSize = wav();
  wrongSize.writeUInt32LE(16, 40);
  assert.ok(!validWav(wrongSize));
  assert.ok(!validWav(Buffer.from("not audio")));
});

test("transcription validates before charging, caps concurrent and total attempts, and returns reviewed text only", async (t) => {
  let enabled = false,
    calls = 0;
  let release!: () => void, received!: () => void;
  const waiting = new Promise<void>((r) => (release = r)),
    called = new Promise<void>((r) => (received = r));
  const server = express()
    .use(
      "/",
      transcriptionRoute(
        async (audio, language) => {
          calls++;
          assert.ok(validWav(audio));
          if (calls === 1) {
            assert.equal(language, "hi");
            received();
            await waiting;
            return " कब आना है? ";
          }
          if (calls === 2) return "";
          if (calls === 3) throw Error("service unavailable");
          return "When should I arrive?";
        },
        () => enabled,
        memoryBudget(),
      ),
    )
    .listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
  });
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const send = (
    bytes = wav(),
    lang = "hi",
    headers: Record<string, string> = {},
  ) =>
    fetch("http://127.0.0.1:" + address.port + "/?language=" + lang, {
      method: "POST",
      headers: { "Content-Type": "audio/wav", ...headers },
      body: new Uint8Array(bytes),
    });
  assert.equal((await send()).status, 503);
  enabled = true;
  assert.equal((await send(wav(), "fr")).status, 400);
  assert.equal((await send(wav(240001))).status, 413);
  assert.equal(
    (await send(wav(), "hi", { Origin: "https://other.example" })).status,
    403,
  );
  assert.equal(
    (await send(wav(), "hi", { "Content-Type": "audio/mpeg" })).status,
    415,
  );
  assert.equal(calls, 0);
  const first = send();
  await called;
  assert.equal((await send()).status, 429);
  release();
  const answer = await first;
  assert.equal(answer.status, 200);
  assert.deepEqual(await answer.json(), { transcript: "कब आना है?" });
  assert.equal((await send()).status, 422);
  assert.equal((await send()).status, 502);
  for (let i = 0; i < 5; i++)
    assert.equal((await send(wav(), "en")).status, 200);
  assert.equal((await send()).status, 429);
  assert.equal(calls, 8);
});
