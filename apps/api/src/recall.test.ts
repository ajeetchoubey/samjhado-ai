import { test } from "node:test";
import assert from "node:assert/strict";
import { details, matches } from "../../web/src/recall.ts";

test("time and deadline have different source-bound answers", () => {
  const s = "Arrive by 9:00 AM. The workshop starts at 10:00 AM.";
  const c = details(s);
  assert.deepEqual(
    c.map((x) => x.answer),
    ["9:00 AM", "10:00 AM"],
  );
  for (const v of c) assert.equal(v.before + v.answer + v.after, s);
  assert.equal(matches("10:00 AM", c[0].answer), false);
  assert.equal(matches("९:०० am", c[0].answer), true);
  assert.equal(matches("9:00 PM", c[0].answer), false);
});

test("Hindi notice: source units, date order and rupee grouping are preserved", () => {
  const c = details("१२/०१/२०२७ को ९ बजे आएँ। शुल्क ₹१,२५० है, छूट १०% है।");
  assert.deepEqual(
    c.map((x) => x.answer),
    ["१२/०१/२०२७", "९ बजे", "₹१,२५०", "१०%"],
  );
  assert.ok(matches("INR 1,250", c[2].answer));
  assert.ok(!matches("1,250", c[2].answer));
  assert.ok(!matches("01/12/2027", c[0].answer));
  assert.ok(!matches("", c[1].answer));
});

test("no invented detail when the source has no recognized quantity", () => {
  assert.deepEqual(
    details("Bring the signed form. Do not send the original."),
    [],
  );
  assert.deepEqual(details("मूल प्रमाणपत्र घर पर रखें।"), []);
  assert.deepEqual(details("Code X9AMY is not a time."), []);
});
