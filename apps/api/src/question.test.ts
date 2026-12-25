import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { EventEmitter, once } from "node:events";
import { checkReply, questionRoute } from "./question.ts";

const input = {
  language: "en" as const,
  passages: ["Report by 9:00 AM.", "The exam starts at 10:00 AM."],
  question: "When should I arrive?",
  history: [],
};
const reply = {
  answer: "Arrive by 9:00 AM.",
  citations: [{ id: 1, quote: input.passages[0] }],
};
test("answers require exact supporting text, valid IDs and matching numeric details", () => {
  assert.deepEqual(checkReply(input, reply), reply);
  const both = {
    answer: "Report by 9:00 AM for the 10:00 AM exam.",
    citations: input.passages.map((quote, i) => ({ id: i + 1, quote })),
  };
  assert.deepEqual(checkReply(input, both), both);
  const hindi = { ...reply, answer: "९:०० AM तक पहुँचें।" };
  assert.deepEqual(checkReply({ ...input, language: "hi" }, hindi), hindi);
  assert.equal(checkReply({ ...input, language: "hi" }, reply), null);
  for (const bad of [
    null,
    { ...reply, answer: "" },
    { ...reply, citations: [] },
    { ...reply, answer: "Report by 10:00 AM." },
    { ...reply, answer: "Report by 9:00 PM." },
    { ...reply, citations: [...reply.citations, ...reply.citations] },
    { ...reply, citations: [{ id: 2, quote: input.passages[0] }] },
    { ...reply, citations: [{ id: 3, quote: input.passages[0] }] },
    { ...reply, citations: [{ id: 1, quote: "Arrive by 9:00 AM." }] },
    { ...reply, answer: "Arrive by 9.", citations: [{ id: 1, quote: "9" }] },
    {
      ...reply,
      answer: "Arrive by 9:00 AM.",
      citations: [{ id: 1, quote: "Report by" }],
    },
  ])
    assert.equal(checkReply(input, bad), null);
  const missing = { answer: "", citations: [] };
  assert.deepEqual(checkReply(input, missing), missing);
});
test("local route rejects unsafe or excessive inputs before billing and limits attempts even on failure", async (t) => {
  let count = 0,
    enabled = false;
  const events = new EventEmitter();
  const server = express()
    .use(express.json())
    .post(
      "/",
      questionRoute(
        async (data) => {
          count++;
          if (count === 1) {
            events.emit("started");
            await once(events, "release");
            return reply;
          }
          if (count === 2) {
            assert.deepEqual(data.history, [
              { question: input.question, sources: [1] },
            ]);
            return { answer: "", citations: [] };
          }
          if (count === 3) return { ...reply, citations: [] };
          throw Error("provider failed");
        },
        () => enabled,
      ),
    )
    .listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
  });
  const addr = server.address();
  assert(addr && typeof addr !== "string");
  const send = (data: unknown, origin = "http://localhost:3000") =>
    fetch("http://127.0.0.1:" + addr.port, {
      method: "POST",
      headers: { "Content-Type": "application/json", origin },
      body: JSON.stringify(data),
    });
  assert.equal((await send(input)).status, 503);
  enabled = true;
  assert.equal((await send(input, "https://example.org")).status, 403);
  const previous = { question: input.question, sources: [1] };
  for (const invalid of [
    { question: " " },
    { question: "x".repeat(351) },
    { passages: [""] },
    { passages: Array(17).fill("a") },
    { passages: Array(7).fill("a".repeat(1000)) },
    { history: Array(3).fill(previous) },
    { history: [{ ...previous, sources: [3] }] },
    { title: "private.pdf" },
  ])
    assert.equal((await send({ ...input, ...invalid })).status, 400);
  assert.equal(count, 0);
  const first = send(input);
  await once(events, "started");
  assert.equal((await send(input)).status, 409);
  events.emit("release");
  assert.deepEqual(await (await first).json(), reply);
  const follow = await send({
    ...input,
    history: [previous],
    question: "What about parking?",
  });
  assert.deepEqual(await follow.json(), { answer: "", citations: [] });
  assert.equal((await send(input)).status, 422);
  for (let i = 3; i < 10; i++) assert.equal((await send(input)).status, 502);
  assert.equal((await send(input)).status, 429);
  assert.equal(count, 10);
});
