import { memoryBudget } from "./budget.ts";
import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { speechRoute } from "./speech.ts";

test("speech shares requests, separates languages and caps attempts", async (t) => {
  process.env.SARVAM_API_KEY = "test";
  let calls = 0;
  const server = express()
    .use(express.json())
    .post(
      "/",
      speechRoute(async ({ language }) => {
        calls++;
        if (language === "hi") throw Error();
        return Buffer.from("audio");
      }, memoryBudget()),
    )
    .listen(0, "127.0.0.1");
  t.after(() => {
    server.close();
  });
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const send = async (text: string, language = "en") =>
    (
      await fetch("http://127.0.0.1:" + address.port, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, language }),
      })
    ).status;
  assert.equal(await send(" "), 400);
  assert.deepEqual(
    await Promise.all([send("hello"), send("hello")]),
    [200, 200],
  );
  assert.equal(calls, 1);
  assert.equal(await send("hello", "hi"), 502);
  assert.equal(await send("hello", "hi"), 502);
  for (let i = 0; i < 7; i++) assert.equal(await send(String(i)), 200);
  assert.equal(await send("new"), 429);
  assert.equal(await send("hello"), 200);
  assert.equal(calls, 10);
});
