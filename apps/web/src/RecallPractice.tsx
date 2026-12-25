import type { Language } from "../../shared/languages.ts";
import { useState } from "react";
import { details, matches } from "./recall";

const copy = {
  en: {
    title: "Explain it back",
    page: "Page",
    passage: "Passage",
    prompt:
      "What belongs in the blank? Type the detail as it appears in the original.",
    blank: "blank",
    entry: "Missing detail",
    check: "Check",
    correct: "That matches the source.",
    missed: "Not an exact match. Compare with the original below.",
    show: "Show original",
    source: "Original passage",
    next: "Try another detail",
    reflect:
      "How would you explain this passage to someone at home? Try saying it in your own words.",
    placeholder: "Your words (optional)",
    private:
      "Your practice answer stays in this tab. It isn’t sent, saved or added to shared links.",
    compare: "Compare with the original",
    guide:
      "Did you keep the same meaning, including any conditions or exceptions? This is a self-check, not an AI grade.",
    retry: "Try again",
    hidden: "Detail hidden",
  },
  hi: {
    title: "अपने शब्दों में समझाएँ",
    page: "पृष्ठ",
    passage: "अंश",
    prompt: "खाली जगह में क्या आएगा? मूल पाठ में दिया गया विवरण लिखें।",
    blank: "खाली स्थान",
    entry: "छूटा हुआ विवरण",
    check: "जाँचें",
    correct: "यह मूल पाठ से मेल खाता है।",
    missed: "यह हूबहू मेल नहीं खाता। नीचे मूल पाठ से मिलाएँ।",
    show: "मूल पाठ देखें",
    source: "मूल अंश",
    next: "अगला विवरण आज़माएँ",
    reflect: "घर पर किसी को यह बात कैसे समझाएँगे? अपने शब्दों में कहकर देखें।",
    placeholder: "अपने शब्द लिखें (वैकल्पिक)",
    private:
      "आपका अभ्यास इसी टैब में रहता है। उत्तर न भेजा जाता है, न सहेजा जाता है, न साझा लिंक में जुड़ता है।",
    compare: "मूल पाठ से मिलाएँ",
    guide:
      "क्या अर्थ वही रहा? शर्तों और अपवादों को भी जाँचें। यह स्व-जाँच है, AI का दिया अंक नहीं।",
    retry: "फिर आज़माएँ",
    hidden: "विवरण छिपा है",
  },
  mr: {
    title: "आपल्या शब्दांत समजावून सांगा",
    page: "पान",
    passage: "उतारा",
    prompt: "रिकाम्या जागेत काय येईल? मूळ मजकुरात दिलेली माहिती लिहा.",
    blank: "रिकामी जागा",
    entry: "राहिलेली माहिती",
    check: "तपासा",
    correct: "हे मूळ मजकुराशी जुळते.",
    missed: "हे तंतोतंत जुळत नाही. खाली मूळ मजकुराशी तपासा.",
    show: "मूळ मजकूर पहा",
    source: "मूळ उतारा",
    next: "पुढील माहितीचा सराव करा",
    reflect: "ही माहिती घरी कोणाला कशी समजावून सांगाल? आपल्या शब्दांत सांगून पहा.",
    placeholder: "आपले शब्द (ऐच्छिक)",
    private:
      "आपले उत्तर या टॅबमध्येच राहते. ते पाठवले, साठवले किंवा सामायिक लिंकला जोडले जात नाही.",
    compare: "मूळ मजकुराशी तुलना करा",
    guide:
      "अर्थ, अटी आणि अपवाद तसेच राहिले का? ही स्वतःची तपासणी आहे; AI ने दिलेला गुण नाही.",
    retry: "पुन्हा प्रयत्न करा",
    hidden: "माहिती लपवली आहे",
  },
  bn: {
    title: "নিজের ভাষায় বুঝিয়ে বলুন",
    page: "পৃষ্ঠা",
    passage: "অনুচ্ছেদ",
    prompt: "খালি জায়গায় কী বসবে? মূল লেখায় দেওয়া তথ্যটি লিখুন।",
    blank: "খালি জায়গা",
    entry: "বাদ দেওয়া তথ্য",
    check: "যাচাই করুন",
    correct: "এটি মূল লেখার সঙ্গে মেলে।",
    missed: "হুবহু মেলেনি। নীচের মূল লেখার সঙ্গে মিলিয়ে দেখুন।",
    show: "মূল লেখা দেখুন",
    source: "মূল অনুচ্ছেদ",
    next: "পরের তথ্যটি চেষ্টা করুন",
    reflect:
      "বাড়ির কাউকে এই কথাটি কীভাবে বুঝিয়ে বলবেন? নিজের ভাষায় বলার চেষ্টা করুন।",
    placeholder: "নিজের ভাষায় লিখুন (ঐচ্ছিক)",
    private:
      "আপনার উত্তর শুধু এই ট্যাবে থাকে। পাঠানো, সংরক্ষণ বা শেয়ার করা লিঙ্কে যোগ করা হয় না।",
    compare: "মূল লেখার সঙ্গে মেলান",
    guide:
      "শর্ত ও ব্যতিক্রমসহ অর্থ কি একই আছে? এটি নিজের যাচাই, AI-এর দেওয়া নম্বর নয়।",
    retry: "আবার চেষ্টা করুন",
    hidden: "তথ্য লুকানো আছে",
  },
};

export function RecallPractice({
  source,
  page,
  pos,
  language,
}: {
  source: string;
  page: number;
  pos: number;
  language: Language;
}) {
  const t = copy[language],
    cards = details(source);
  const [idx, setIdx] = useState(0),
    [answer, setAnswer] = useState("");
  const [result, setResult] = useState<
    "hidden" | "correct" | "missed" | "shown"
  >("hidden");
  const card = cards[idx];
  const reset = (next: number) => {
    setIdx(next);
    setAnswer("");
    setResult("hidden");
  };
  return (
    <div className="recall" lang={language}>
      <h3>{t.title}</h3>
      <small>
        {t.page} {page} · {t.passage} {pos + 1}
      </small>
      <p>{card ? t.prompt : t.reflect}</p>
      {card && (
        <blockquote>
          {card.before}
          <mark aria-label={t.hidden}>［{t.blank}］</mark>
          {card.after}
        </blockquote>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (card && !answer.trim()) return;
          setResult(
            card
              ? matches(answer, card.answer)
                ? "correct"
                : "missed"
              : "shown",
          );
        }}
      >
        <label>
          {card ? t.entry : t.placeholder}
          <input
            value={answer}
            maxLength={card ? 100 : 500}
            autoComplete="off"
            onChange={(e) => {
              setAnswer(e.target.value);
              setResult("hidden");
            }}
          />
        </label>
        <button type="submit" disabled={!!card && !answer.trim()}>
          {card ? t.check : t.compare}
        </button>
      </form>
      <div role="status" aria-live="polite">
        {result !== "hidden" && (
          <>
            {result === "correct" && <p>{t.correct}</p>}
            {result === "missed" && <p>{t.missed}</p>}
            <strong>{t.source}</strong>
            <blockquote>{source}</blockquote>
            {!card && <p>{t.guide}</p>}
          </>
        )}
      </div>
      <div className="recall-actions">
        {card && result === "hidden" && (
          <button onClick={() => setResult("shown")}>{t.show}</button>
        )}
        {result !== "hidden" && (
          <button onClick={() => reset(idx)}>{t.retry}</button>
        )}
        {cards.length > 1 && (
          <button onClick={() => reset((idx + 1) % cards.length)}>
            {t.next} ({idx + 1}/{cards.length})
          </button>
        )}
      </div>
      <p className="info">{t.private}</p>
    </div>
  );
}
