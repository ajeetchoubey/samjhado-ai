import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { validate, explanationRoute } from "./explain.ts";
const input = {
  language: "hi" as const,
  audience: "family" as const,
  passages: ["Report by 9:00 AM."],
};
const good = { parts: [{ id: 1, speech: "सुबह ९:०० AM तक पहुँचें।" }] };
test("protect passage alignment, language and numeric tokens", () => {
  assert.deepEqual(validate(input, good), [good.parts[0].speech]);
  for (const v of [
    null,
    { parts: [] },
    { parts: [{ id: 2, speech: good.parts[0].speech }] },
    { parts: [{ id: 1, speech: "सुबह 10:00 AM तक पहुँचें।" }] },
    { parts: [{ id: 1, speech: "9:00 AM" }] },
  ])
    assert.equal(validate(input, v), null);
});
test("identical explanations share one operation and large inputs are rejected", async (t) => {
  let count = 0;
  const server = express()
    .use(express.json())
    .post(
      "/",
      explanationRoute(
        async () => {
          count++;
          return good;
        },
        () => true,
      ),
    )
    .listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
  });
  const addr = server.address();
  assert(addr && typeof addr !== "string");
  const send = (body: unknown) =>
    fetch("http://127.0.0.1:" + addr.port, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  assert.equal((await send({ ...input, passages: [""] })).status, 400);
  const replies = await Promise.all([send(input), send(input)]);
  assert.deepEqual(
    replies.map((r) => r.status),
    [200, 200],
  );
  assert.equal(count, 1);
});
