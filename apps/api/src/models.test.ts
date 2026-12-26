import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { generate } from "./explain.ts";
import { speechRequest, speechRoute } from "./speech.ts";
import { memoryBudget } from "./budget.ts";
import express from "express";
import { once } from "node:events";

const input = {
  language: "hi" as const,
  audience: "family" as const,
  passages: ["Bring your printed admit card."],
};
const output = { parts: [{ id: 1, speech: "प्रिंट किया हुआ एडमिट कार्ड लाएं।" }] };
const voice = {
  en: { code: "en-IN", v4: "aparna_en_edtech", v3: "ratan" },
  hi: { code: "hi-IN", v4: "roopa_hi_companion", v3: "shubh" },
  mr: { code: "mr-IN", v4: "ishita_mr_conversational", v3: "ratan" },
  bn: { code: "bn-IN", v4: "arnab_bn_conversation", v3: "rehan" },
} as const;

function config(t: TestContext) {
  const names = [
    "SARVAM_API_KEY",
    "SAMJHADO_EXPLAIN_MODEL",
    "SAMJHADO_TTS_MODEL",
  ];
  const before = names.map((name) => process.env[name]);
  t.after(() =>
    names.forEach((name, i) => {
      if (before[i] === undefined) delete process.env[name];
      else process.env[name] = before[i];
    }),
  );
  process.env.SARVAM_API_KEY = "synthetic-test-key";
  delete process.env.SAMJHADO_EXPLAIN_MODEL;
  delete process.env.SAMJHADO_TTS_MODEL;
}

test("actual SDK chooses bounded flagship reasoning for detailed notices and v2 conversation model for simple notices", async (t) => {
  config(t);
  const requests: { url: string; body: any }[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    requests.push({ url: String(url), body: JSON.parse(String(init.body)) });
    return Response.json({
      choices: [
        { finish_reason: "stop", message: { content: JSON.stringify(output) } },
      ],
    });
  });
  assert.deepEqual(await generate(input), output);
  assert.deepEqual(
    await generate({ ...input, passages: ["Report by 9:00 AM."] }),
    output,
  );
  assert.deepEqual(
    await generate({
      ...input,
      passages: ["Bring this card.", "Mobile phones are prohibited."],
    }),
    output,
  );
  assert.deepEqual(
    await generate({
      ...input,
      passages: ["Bring the card only if requested."],
    }),
    output,
  );
  assert.deepEqual(
    await generate({
      ...input,
      passages: ["Speak to the administrator. ".repeat(16)],
    }),
    output,
  );
  assert.equal(requests.length, 5);
  for (const r of requests) {
    assert.equal(r.url, "https://api.sarvam.ai/v2/chat/completions");
    assert.equal(r.body.max_tokens, 4096);
    assert.deepEqual(r.body.response_format, { type: "json_object" });
    assert.equal(r.body.stream, undefined);
  }
  assert.equal(requests[0].body.model, "sarvam-105b-conversations");
  assert.equal(requests[0].body.reasoning_effort, undefined);
  for (const r of requests.slice(1)) {
    assert.equal(r.body.model, "sarvam-105b");
    assert.equal(r.body.reasoning_effort, "low");
  }
});

test("server model overrides are explicit, invalid config fails closed, incomplete and failed completions are not retried", async (t) => {
  config(t);
  const requests: any[] = [];
  let failure = false,
    truncated = false;
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, init: RequestInit) => {
      requests.push(JSON.parse(String(init.body)));
      if (failure)
        return Response.json(
          { error: { message: "temporary failure" } },
          { status: 503 },
        );
      return Response.json({
        choices: [
          {
            finish_reason: truncated ? "length" : "stop",
            message: { content: JSON.stringify(output) },
          },
        ],
      });
    },
  );
  process.env.SAMJHADO_EXPLAIN_MODEL = "sarvam-105b";
  await generate(input);
  assert.equal(requests[0].model, "sarvam-105b");
  assert.equal(requests[0].reasoning_effort, "low");
  process.env.SAMJHADO_EXPLAIN_MODEL = "sarvam-105b-conversations";
  await generate({ ...input, passages: ["Report by 9:00 AM."] });
  assert.equal(requests[1].model, "sarvam-105b-conversations");
  assert.equal(requests[1].reasoning_effort, undefined);
  process.env.SAMJHADO_EXPLAIN_MODEL = "invalid";
  await assert.rejects(() => generate(input), /SAMJHADO_EXPLAIN_MODEL/);
  assert.equal(requests.length, 2);
  process.env.SAMJHADO_EXPLAIN_MODEL = "auto";
  truncated = true;
  assert.equal(await generate(input), null);
  assert.equal(requests.length, 3);
  failure = true;
  await assert.rejects(() => generate(input));
  assert.equal(requests.length, 4);
});

test("Bulbul v4 Flash uses a documented persona and correct language for each locale; v3 override stays compatible", (t) => {
  config(t);
  for (const [language, expected] of Object.entries(voice)) {
    const args = {
      language: language as keyof typeof voice,
      text: "Synthetic test",
    };
    const req = speechRequest(args);
    assert.equal(req.model, "bulbul:v4-flash");
    assert.equal(req.speaker, expected.v4);
    assert.equal(req.language_code, expected.code);
    assert.equal(req.output_audio_codec, "mp3");
  }
  process.env.SAMJHADO_TTS_MODEL = "bulbul:v3";
  for (const [language, expected] of Object.entries(voice)) {
    const req = speechRequest({
      language: language as keyof typeof voice,
      text: "Synthetic test",
    });
    assert.equal(req.model, "bulbul:v3");
    assert.equal(req.speaker, expected.v3);
  }
  process.env.SAMJHADO_TTS_MODEL = "invalid";
  assert.throws(
    () => speechRequest({ language: "en", text: "hello" }),
    /SAMJHADO_TTS_MODEL/,
  );
});

test("real speech route reaches the SDK with v4 Flash, shares cached requests and never retries errors", async (t) => {
  config(t);
  const request = globalThis.fetch;
  let failed = false;
  const requests: any[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (String(url).startsWith("http://127.0.0.1:")) return request(url, init);
    assert.equal(String(url), "https://api.sarvam.ai/text-to-speech");
    requests.push(JSON.parse(String(init.body)));
    if (failed)
      return Response.json(
        { error: { message: "temporary failure" } },
        { status: 503 },
      );
    return Response.json({
      audios: [Buffer.from("test audio bytes").toString("base64")],
    });
  });
  const server = express()
    .use(express.json())
    .post("/", speechRoute(undefined, memoryBudget()))
    .listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
  });
  const addr = server.address();
  assert.ok(addr && typeof addr !== "string");
  const send = (text: string) =>
    request("http://127.0.0.1:" + addr.port, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language: "mr" }),
    });
  const a = await send("Synthetic text");
  assert.equal(a.status, 200);
  assert.equal(await a.text(), "test audio bytes");
  assert.equal(requests[0].model, "bulbul:v4-flash");
  assert.equal(requests[0].speaker, voice.mr.v4);
  assert.equal((await send("Synthetic text")).status, 200);
  assert.equal(requests.length, 1);
  failed = true;
  assert.equal((await send("Another message")).status, 502);
  assert.equal(requests.length, 2);
});
