import { once } from "node:events";
import test from "node:test";
import assert from "node:assert/strict";
import {
  languages,
  languageIds,
  normalizeDigits,
  hasScript,
} from "../../shared/languages.ts";
import { lesson, lookup } from "./flow.ts";
import { validate } from "./explain.ts";
import { speechRequest } from "./speech.ts";
import { transcriptionRequest } from "./transcribe.ts";
import { details, matches } from "../../web/src/recall.ts";
import {
  loadDemo,
  sampleQuestion,
  demoSearch,
} from "../../web/src/demo-data.ts";
const source = "Report by 9:00 AM. The exam starts at 10:00 AM.";
const cases = [
  {
    language: "mr" as const,
    code: "mr-IN",
    speaker: "ishita_mr_conversational",
    correct: "सकाळी ९:०० AM पर्यंत पोहोचा. परीक्षा १०:०० AM वाजता सुरू होईल.",
    wrong: "परीक्षा ९:०० AM वाजता सुरू होईल. १०:०० AM पर्यंत पोहोचा.",
    question: "किती वाजता पोहोचायचे?",
  },
  {
    language: "bn" as const,
    code: "bn-IN",
    speaker: "arnab_bn_conversation",
    correct: "সকাল ৯:০০ AM এর মধ্যে পৌঁছান। পরীক্ষা ১০:০০ AM-এ শুরু হবে।",
    wrong: "পরীক্ষা ৯:০০ AM-এ শুরু হবে। ১০:০০ AM এর মধ্যে পৌঁছান।",
    question: "কয়টায় পৌঁছাতে হবে?",
  },
];
test("language registry maps all four languages to proper STT and TTS request settings", () => {
  assert.deepEqual(languageIds, ["en", "hi", "mr", "bn"]);
  for (const c of cases) {
    assert.equal(languages[c.language].code, c.code);
    assert.equal(
      speechRequest({ language: c.language, text: c.correct }).language_code,
      c.code,
    );
    assert.equal(
      speechRequest({ language: c.language, text: c.correct }).speaker,
      c.speaker,
    );
    assert.equal(
      transcriptionRequest(Buffer.alloc(100), c.language).language_code,
      c.code,
    );
    assert.ok(hasScript(c.language, c.correct));
    assert.equal(hasScript(c.language, "English only"), false);
  }
  assert.equal(normalizeDigits("९:०० ৯:০০"), "9:00 9:00");
  assert.equal(hasScript("bn", "९:०० AM"), false);
});
test("new-language explanation/lookup preserve time labels, conditions, and numeric recall", async () => {
  for (const c of cases) {
    const input = {
      language: c.language,
      audience: "family" as const,
      passages: [source],
    };
    const output = (speech: string) => ({ parts: [{ id: 1, speech }] });
    assert.ok(validate(input, output(c.correct)));
    assert.equal(validate(input, output(c.wrong)), null);
    assert.equal(validate(input, output(source)), null);
    const data = lesson.parse({
      title: "Synthetic test",
      language: c.language,
      parts: [
        {
          page: 1,
          source: "Bring the printed admit card.",
          speech: "Bring the printed admit card.",
        },
        { page: 1, source, speech: c.correct },
      ],
    });
    assert.equal(
      (await lookup.invoke({ doc: data, query: c.question })).index,
      1,
    );
  }
  assert.ok(matches("৯:০০ am", "9:00 AM"));
  assert.deepEqual(
    details("ফি ₹৫০০। সময় ৯:০০ AM।").map((x) => x.answer),
    ["₹৫০০", "৯:০০ AM"],
  );
});
test("public demo includes actual prewritten Marathi/Bengali text and sample lookup", () => {
  for (const c of cases) {
    const fixture = loadDemo("school", c.language, true);
    assert.ok(fixture?.parts.every((p) => hasScript(c.language, p.speech)));
    assert.equal(demoSearch("school", sampleQuestion("school", c.language)), 1);
  }
});

test("Marathi and Bengali recognized amount labels and explicit negatives remain guarded", () => {
  const input = (language: "mr" | "bn", source: string) => ({
    language,
    audience: "family" as const,
    passages: [source],
  });
  const out = (speech: string) => ({ parts: [{ id: 1, speech }] });
  const money = "The fee is ₹500; the deposit is ₹200.";
  assert.ok(
    validate(input("mr", money), out("शुल्क ₹५०० आहे. अनामत रक्कम ₹२०० आहे.")),
  );
  assert.equal(
    validate(input("mr", money), out("अनामत रक्कम ₹५०० आहे. शुल्क ₹२०० आहे.")),
    null,
  );
  assert.ok(validate(input("bn", money), out("ফি ₹৫০০; জামানত ₹২০০।")));
  assert.equal(
    validate(input("bn", money), out("জামানত ₹৫০০; ফি ₹২০০।")),
    null,
  );
  const neg = "Mobile phones are prohibited.";
  assert.ok(validate(input("mr", neg), out("मोबाईल नेण्यास मनाई आहे.")));
  assert.ok(validate(input("bn", neg), out("মোবাইল ফোন নেওয়া নিষিদ্ধ।")));
  assert.equal(validate(input("mr", neg), out("मोबाईल न्या.")), null);
  assert.equal(validate(input("bn", neg), out("মোবাইল ফোন আনুন।")), null);
});

test("actual route adapters accept both new languages, use per-language requests, reject unsupported languages", async (t) => {
  const { default: express } = await import("express");
  const { explanationRoute } = await import("./explain.ts");
  const { speechRoute } = await import("./speech.ts");
  const { transcriptionRoute } = await import("./transcribe.ts");
  const { memoryBudget } = await import("./budget.ts");
  const before = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "synthetic-test-key";
  t.after(() => {
    if (before === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = before;
  });
  const reserve = memoryBudget();
  const app = express().use(express.json());
  app.post(
    "/explain",
    explanationRoute(
      async (input) => ({
        parts: [
          {
            id: 1,
            speech: cases.find((c) => c.language === input.language)!.correct,
          },
        ],
      }),
      () => true,
      reserve,
    ),
  );
  app.post(
    "/speech",
    speechRoute(async (input) => {
      const expected = cases.find((c) => c.language === input.language)!;
      const req = speechRequest(input);
      assert.equal(req.language_code, expected.code);
      assert.equal(req.speaker, expected.speaker);
      return Buffer.from("mock synthetic audio");
    }, reserve),
  );
  app.use(
    "/transcribe",
    transcriptionRoute(
      async (audio, language) => {
        const expected = cases.find((c) => c.language === language)!;
        assert.equal(
          transcriptionRequest(audio, language).language_code,
          expected.code,
        );
        return expected.question;
      },
      () => true,
      reserve,
    ),
  );
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
  });
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const base = "http://127.0.0.1:" + address.port;
  const json = (path: string, body: unknown) =>
    fetch(base + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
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
  for (const c of cases) {
    const e = await json("/explain", {
      language: c.language,
      audience: "family",
      passages: [source],
    });
    assert.equal(e.status, 200);
    assert.deepEqual(await e.json(), { speech: [c.correct] });
    const s = await json("/speech", { language: c.language, text: c.correct });
    assert.equal(s.status, 200);
    const tr = await fetch(base + "/transcribe?language=" + c.language, {
      method: "POST",
      headers: { "Content-Type": "audio/wav" },
      body: new Uint8Array(wav),
    });
    assert.equal(tr.status, 200);
    assert.deepEqual(await tr.json(), { transcript: c.question });
  }
  assert.equal(
    (
      await json("/explain", {
        language: "fr",
        audience: "family",
        passages: [source],
      })
    ).status,
    400,
  );
  assert.equal(
    (await json("/speech", { language: "fr", text: "Synthetic" })).status,
    400,
  );
  assert.equal(
    (
      await fetch(base + "/transcribe?language=fr", {
        method: "POST",
        headers: { "Content-Type": "audio/wav" },
        body: new Uint8Array(wav),
      })
    ).status,
    400,
  );
});
