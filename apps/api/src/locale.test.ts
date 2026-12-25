import test from "node:test";
import assert from "node:assert/strict";
import { messages, translate, resolveLocale } from "../../web/src/locale.ts";
import { languageIds } from "../../shared/languages.ts";
test("locale catalog covers every control and preserves interpolation for all four languages", () => {
  for (const [key, row] of Object.entries(messages)) {
    assert.equal(row.length, 4, key);
    const tokens = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const value of row) {
      assert.ok(value.trim(), key);
      assert.deepEqual(tokens(value), tokens(row[0]), key);
    }
  }
  for (const lang of languageIds) {
    const page = translate(lang, "page", { page: 7 });
    assert.ok(page.includes("7"));
    assert.ok(!page.includes("{page}"));
  }
  assert.notEqual(translate("bn", "share"), translate("en", "share"));
  assert.notEqual(translate("mr", "upload"), translate("en", "upload"));
  assert.notEqual(translate("hi", "listen"), translate("en", "listen"));
});
test("recipient locale follows reading language until explicitly overridden, without mutating reading language", () => {
  assert.equal(resolveLocale("bn", null), "bn");
  assert.equal(resolveLocale("mr", "hi"), "hi");
  assert.equal(resolveLocale("en", null), "en");
});
