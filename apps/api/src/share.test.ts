import { test, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { app } from "./app.ts";
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
after(() => server.close());
const address = server.address();
if (!address || typeof address === "string") throw Error("Missing port");
const url = "http://127.0.0.1:" + address.port + "/api/share";
const doc = {
  title: "Test",
  language: "en",
  parts: [{ source: "Sample", speech: "Sample", page: 1 }],
};
function create(data: unknown) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}
test("share is read only for recipients and revocable only by owner", async () => {
  const reply = await create({ ...doc, internal: "never share" });
  assert.equal(reply.status, 201);
  const { id, owner } = await reply.json();
  const endpoint = url + "/" + id;
  const access = await fetch(endpoint);
  assert.equal(access.headers.get("cache-control"), "no-store");
  assert.deepEqual(await access.json(), doc);
  for (const key of ["", id, "incorrect"]) {
    const bad = await fetch(endpoint, {
      method: "DELETE",
      headers: { "X-Owner": key },
    });
    assert.equal(bad.status, 403);
  }
  assert.equal(
    (await fetch(endpoint, { method: "DELETE", headers: { "X-Owner": owner } }))
      .status,
    204,
  );
  assert.equal((await fetch(endpoint)).status, 404);
});
test("reject invalid language and missing passages", async () => {
  for (const input of [
    { ...doc, language: "xx" },
    { ...doc, parts: [] },
  ]) {
    assert.equal((await create(input)).status, 400);
  }
});
test("expired links cannot be opened", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const { id } = await (await create(doc)).json();
  t.mock.timers.tick(86400001);
  assert.equal((await fetch(url + "/" + id)).status, 404);
});
