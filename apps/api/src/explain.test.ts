import { memoryBudget } from "./budget.ts";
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
        memoryBudget(),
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

const check = (source: string, speech: string, language: "en" | "hi" = "en") =>
  validate(
    { ...input, language, passages: [source] },
    { parts: [{ id: 1, speech }] },
  );

test("reject swaps of equal numeric sets, including swapped labels with original number order", () => {
  const source = "Report by 9:00 AM. The exam starts at 10:00 AM.";
  assert.equal(
    check(source, "Report by 10:00 AM. The exam starts at 9:00 AM."),
    null,
  );
  assert.equal(
    check(source, "The exam starts at 9:00 AM. Report by 10:00 AM."),
    null,
  );
  assert.equal(
    check(source, "परीक्षा ९:०० AM पर शुरू होगी। १०:०० AM तक पहुँचें।", "hi"),
    null,
  );
  assert.ok(
    check(source, "सुबह ९:०० AM तक पहुँचें। परीक्षा १०:०० AM पर शुरू होगी।", "hi"),
  );
  const money = "The fee is ₹500; the refundable deposit is ₹200.";
  assert.equal(check(money, "The deposit is ₹500; the fee is ₹200."), null);
  assert.equal(check(money, "Fee ₹200; refundable deposit ₹500."), null);
  assert.ok(check(money, "शुल्क ₹५०० है। जमा राशि ₹२०० वापस मिलेगी।", "hi"));
  const dates =
    "Application deadline: 15/01/2027. The exam starts on 20/01/2027.";
  assert.equal(
    check(
      dates,
      "The exam starts on 15/01/2027. The application deadline is 20/01/2027.",
    ),
    null,
  );
});

test("reject missing or introduced explicit negation and conditional markers", () => {
  assert.equal(
    check(
      "Original certificates are not required.",
      "Bring original certificates.",
    ),
    null,
  );
  assert.equal(
    check(
      "Original certificates are required.",
      "Original certificates are not required.",
    ),
    null,
  );
  assert.ok(
    check(
      "Original certificates are not required.",
      "मूल प्रमाणपत्र की ज़रूरत नहीं है।",
      "hi",
    ),
  );
  assert.equal(
    check("Pay ₹500 only if your application is accepted.", "Pay ₹500 now."),
    null,
  );
  assert.ok(
    check(
      "Pay ₹500 only if your application is accepted.",
      "केवल अगर आवेदन स्वीकार हो तो ₹५०० दें।",
      "hi",
    ),
  );
  assert.equal(
    check("Attend unless advised otherwise.", "Attend if advised otherwise."),
    null,
  );
});

test("preserve rupee units, decimals, explicit limits and conditions tied to recognized labels", () => {
  assert.ok(check("Fee: Rs. 1,250.50.", "शुल्क १,२५०.५० रुपये है।", "hi"));
  assert.equal(check("Fee: ₹500.", "Fee: 500."), null);
  assert.equal(check("Report by 9:00 AM.", "Report at 9:00 AM."), null);
  assert.equal(
    check(
      "Fee ₹500 only if accepted; deposit ₹200.",
      "Fee ₹500; deposit ₹200 only if accepted.",
    ),
    null,
  );
  assert.equal(
    check(
      "Fee ₹500 only if accepted; deposit ₹200.",
      "Fee ₹500 only if accepted; deposit ₹200.",
    ) === null,
    false,
  );
  assert.equal(check("The fee is non-refundable: ₹500.", "Fee ₹500."), null);
  assert.equal(check("Fee: -500.", "Fee: 500."), null);
});

test("unsafe provider result is withheld, not cached as accepted, and never automatically retried", async (t) => {
  let calls = 0;
  const source = "Report by 9:00 AM. The exam starts at 10:00 AM.";
  const server = express()
    .use(express.json())
    .post(
      "/",
      explanationRoute(
        async () => {
          calls++;
          return {
            parts: [
              {
                id: 1,
                speech:
                  calls === 1
                    ? "The exam starts at 9:00 AM. Report by 10:00 AM."
                    : "Arrive by 9:00 AM. The exam begins at 10:00 AM.",
              },
            ],
          };
        },
        () => true,
        memoryBudget(),
      ),
    )
    .listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  const send = () =>
    fetch("http://127.0.0.1:" + addr.port, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, language: "en", passages: [source] }),
    });
  const bad = await send();
  assert.equal(bad.status, 422);
  const problem = await bad.json();
  assert.match(
    problem.error,
    /Explanation withheld.*original text remains available/,
  );
  assert.equal(problem.speech, undefined);
  assert.equal(calls, 1);
  const retry = await send();
  assert.equal(retry.status, 200);
  assert.deepEqual(await retry.json(), {
    speech: ["Arrive by 9:00 AM. The exam begins at 10:00 AM."],
  });
  assert.equal(calls, 2);
});
