import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Send } from "lucide-react";
import type { Lesson } from "../../api/src/flow";
import type { Reply } from "../../api/src/question";

type Turn = Reply & { question: string };
const copy = {
  en: {
    notice:
      "Ask sends the full notice, your question and up to two earlier questions with source references to Sarvam. It uses credits. Leave out private details.",
    prompt: "Ask about this notice",
    follow: "Ask a follow-up",
    ask: "Ask",
    pending: "Checking the notice…",
    clear: "Clear chat",
    missing:
      "I couldn’t find that in the notice. Try asking about a specific detail.",
    verify: "Check the answer against the original text.",
    source: "Page",
    passage: "Passage",
    search: "Use free keyword search",
    failed: "Sarvam couldn’t answer right now.",
    errors: {
      400: "Use up to 16 nonempty passages and 6,000 characters.",
      409: "Another question is being answered. Try again shortly.",
      422: "The answer failed a source, language or number check. Try a more specific question.",
      429: "This session has used all 10 AI questions.",
      503: "AI answers need SARVAM_API_KEY in the server’s .env file. Restart the API after adding it.",
    },
  },
  hi: {
    notice:
      "आपका सवाल और पूरा नोटिस Sarvam को भेजा जाएगा। पिछले दो सवाल और उनके स्रोत भी भेजे जा सकते हैं। क्रेडिट खर्च होंगे। निजी जानकारी न लिखें।",
    prompt: "नोटिस के बारे में पूछें",
    follow: "अगला सवाल पूछें",
    ask: "पूछें",
    pending: "नोटिस पढ़ रहे हैं…",
    clear: "चैट मिटाएँ",
    missing: "नोटिस में यह जानकारी नहीं मिली। किसी खास बात के बारे में पूछें।",
    verify: "जवाब को मूल पाठ से मिलाएँ।",
    source: "पृष्ठ",
    passage: "अंश",
    search: "मुफ़्त में शब्द खोजें",
    failed: "अभी Sarvam से जवाब नहीं मिला।",
    errors: {
      400: "अधिकतम 16 अंश और 6,000 अक्षर रखें। कोई अंश खाली न छोड़ें।",
      409: "एक और सवाल का जवाब तैयार हो रहा है। थोड़ी देर बाद कोशिश करें।",
      422: "जवाब के स्रोत, भाषा या संख्याओं की पुष्टि नहीं हुई। सवाल और स्पष्ट करें।",
      429: "इस सत्र में 10 सवालों की सीमा पूरी हो गई है।",
      503: "AI के लिए सर्वर की .env फ़ाइल में SARVAM_API_KEY जोड़कर API फिर शुरू करें।",
    },
  },
};
export function NoticeChat({
  doc,
  disabled,
  onSource,
  onSearch,
}: {
  doc: Lesson;
  disabled: boolean;
  onSource: (index: number) => void;
  onSearch: (query: string) => void;
}) {
  const t = copy[doc.language];
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState("");
  const request = useRef<AbortController | null>(null);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (log.current)
      log.current.scrollTop =
        (log.current.lastElementChild as HTMLElement | null)?.offsetTop ?? 0;
  }, [turns]);
  function clear() {
    request.current?.abort();
    request.current = null;
    setTurns([]);
    setDraft("");
    setProblem("");
    setPending(false);
  }
  async function submit() {
    const question = draft.trim();
    if (!question || request.current || disabled) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setProblem("");
    try {
      const response = await fetch("/api/question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          language: doc.language,
          passages: doc.parts.map((p) => p.source),
          question,
          history: turns
            .filter((turn) => turn.citations.length)
            .slice(-2)
            .map((turn) => ({
              question: turn.question,
              sources: turn.citations.map((c) => c.id),
            })),
        }),
      });
      if (!response.ok) {
        const errors: Record<number, string> = t.errors;
        if (!controller.signal.aborted)
          setProblem(errors[response.status] || t.failed);
        return;
      }
      const reply: Reply = await response.json();
      if (controller.signal.aborted) return;
      setTurns([...turns, { ...reply, question }]);
      setDraft("");
    } catch {
      if (!controller.signal.aborted) setProblem(t.failed);
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending(false);
      }
    }
  }
  const placeholder = turns.length ? t.follow : t.prompt;
  return (
    <div className="notice-chat" lang={doc.language}>
      <p className="info">{t.notice}</p>
      <div role="log" aria-label={t.prompt} ref={log}>
        {turns.map(({ question, answer, citations }, i) => (
          <div className="turn" key={i}>
            <p className="asked">{question}</p>
            <p>{answer || t.missing}</p>
            {citations.map(({ id, quote }) => (
              <button
                className="citation"
                key={id}
                onClick={() => onSource(id - 1)}
              >
                <span>
                  {t.source} {doc.parts[id - 1].page} · {t.passage} {id}{" "}
                  <ArrowUpRight />
                </span>
                <q>{quote}</q>
              </button>
            ))}
            {answer && <p className="info">{t.verify}</p>}
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          value={draft}
          disabled={pending || disabled}
          maxLength={350}
          aria-label={placeholder}
          placeholder={placeholder}
          onChange={(e) => {
            setDraft(e.target.value);
            setProblem("");
          }}
        />
        <button disabled={pending || disabled || !draft.trim()}>
          <Send />
          {t.ask}
        </button>
      </form>
      <div role="status" className="info">
        {pending ? t.pending : problem}
      </div>
      <div className="recall-actions">
        {problem && <button onClick={() => onSearch(draft)}>{t.search}</button>}
        {(turns.length > 0 || pending || problem) && (
          <button onClick={clear}>{t.clear}</button>
        )}
      </div>
    </div>
  );
}
