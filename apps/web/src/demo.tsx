import {
  languageIds,
  languages,
  isLanguage,
  type Language,
} from "../../shared/languages.ts";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  AudioLines,
  BookOpen,
  Check,
  FileText,
  Headphones,
  Mic,
  ShieldCheck,
} from "lucide-react";
import { RecallPractice } from "./RecallPractice";
import { demoNotices, loadDemo, demoSearch, sampleQuestion } from "./demo-data";
import "./style.css";
import "./demo.css";

function DemoApp() {
  const [id, setID] = useState("school"),
    [language, setLanguage] = useState<Language>("en");
  const [explained, setExplained] = useState(false),
    [pos, setPos] = useState(0);
  const [query, setQuery] = useState(""),
    [answer, setAnswer] = useState("");
  const [quiz, setQuiz] = useState(false),
    [feedback, setFeedback] = useState("");
  const doc = loadDemo(id, language, explained)!;
  const part = doc.parts[pos];
  const stop = () => window.speechSynthesis?.cancel();
  useEffect(() => () => stop(), []);
  function reset() {
    stop();
    setPos(0);
    setExplained(false);
    setQuery("");
    setAnswer("");
    setQuiz(false);
    setFeedback("");
  }
  function listen() {
    stop();
    const synth = window.speechSynthesis;
    // Use only an explicitly local installed voice, never a cloud browser speech service.
    const voice = synth
      ?.getVoices()
      .find(
        (v) =>
          v.localService &&
          v.lang.toLowerCase().startsWith(explained ? language : "en"),
      );
    if (!voice) {
      setFeedback(
        "No installed local voice found for this language. Read the text above.",
      );
      return;
    }
    const utter = new SpeechSynthesisUtterance(part.speech);
    utter.voice = voice;
    utter.lang = voice.lang;
    utter.onerror = () =>
      setFeedback(
        "Device playback unavailable. The transcript is always visible.",
      );
    setFeedback("Playing with your installed device voice.");
    synth.speak(utter);
  }
  return (
    <>
      <header>
        <div className="wrap">
          <span className="brand">
            <AudioLines />
            SamjhaDo<span>AI</span>
          </span>
          <small>TRACK 6 · CALL FAMILY MORE</small>
        </div>
      </header>
      <main className="wrap demo-main">
        <section className="demo-banner" aria-label="Demo disclosure">
          <small>GUIDED PUBLIC DEMO · SYNTHETIC DATA</small>
          <h1>Help the family understand.</h1>
          <p>
            Review a notice, read it in simpler words, find the right passage,
            and practice explaining it back.
          </p>
          <p>
            <ShieldCheck /> This walkthrough uses fictional documents and
            prewritten explanations. Voice questions are simulated; it does not
            call Sarvam, record audio, or upload documents.
          </p>
        </section>
        <section className="generator">
          <div>
            <label>
              Choose a sample notice{" "}
              <select
                value={id}
                onChange={(e) => {
                  reset();
                  setID(e.target.value);
                }}
              >
                {demoNotices.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Explanation language{" "}
              <select
                value={language}
                onChange={(e) => {
                  reset();
                  if (isLanguage(e.target.value)) setLanguage(e.target.value);
                }}
              >
                {languageIds.map((id) => (
                  <option key={id} value={id}>
                    {languages[id].label}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="primary"
              onClick={() => {
                stop();
                setExplained(!explained);
                setAnswer("");
                setFeedback("");
              }}
            >
              {explained ? "Return to source" : "Show sample explanation"}
            </button>
          </div>
          <div className="info">
            <Check /> No uploads, no credentials, no credits. Main controls are
            in English; explanations and practice are available in four
            languages.
          </div>
        </section>
        <div className="title">
          <div>
            <small>
              FICTIONAL NOTICE ·{" "}
              {explained ? "SAMPLE EXPLANATION" : "SOURCE PREVIEW"}
            </small>
            <h1>{doc.title}</h1>
          </div>
        </div>
        <div className="layout">
          <article>
            <div className="top">
              <FileText />
              Original notice <span>Page {part.page}</span>
            </div>
            <div className="passages">
              {doc.parts.map((p, i) => (
                <button
                  key={i}
                  className={pos === i ? "selected" : ""}
                  aria-current={pos === i}
                  onClick={() => {
                    stop();
                    setPos(i);
                    setAnswer("");
                    setFeedback("");
                  }}
                >
                  <b>{String(i + 1).padStart(2, "0")}</b>
                  {p.source}
                </button>
              ))}
            </div>
            <div className="info">
              <BookOpen />
              Select a passage to read and practice.
            </div>
          </article>
          <aside>
            <section className="player">
              <div className="top">
                <Headphones />
                {explained
                  ? "Prewritten sample explanation"
                  : "Read original notice"}
                <span>
                  {pos + 1}/{doc.parts.length}
                </span>
              </div>
              <p lang={explained ? language : "en"}>{part.speech}</p>
              <div className="controls">
                <button type="button" className="listen" onClick={listen}>
                  Listen on device
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stop();
                    setFeedback("");
                  }}
                >
                  Stop
                </button>
              </div>
              <div role="status">{feedback}</div>
            </section>
            <section>
              <div className="tabs">
                <button
                  className={!quiz ? "on" : ""}
                  onClick={() => setQuiz(false)}
                >
                  Find a passage
                </button>
                <button
                  className={quiz ? "on" : ""}
                  onClick={() => setQuiz(true)}
                >
                  {languages[language].check}
                </button>
              </div>
              {quiz ? (
                <RecallPractice
                  key={JSON.stringify([id, pos, language])}
                  language={language}
                  source={part.source}
                  page={part.page}
                  pos={pos}
                />
              ) : (
                <>
                  <p>
                    Try a prepared voice transcript. Edit it, then find relevant
                    text from the notice.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery(sampleQuestion(id, language));
                      setAnswer("");
                    }}
                  >
                    <Mic />
                    Use simulated voice transcript
                  </button>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const result = demoSearch(id, query);
                      if (result < 0) {
                        setAnswer(
                          "No matching passage. Try a keyword from this notice.",
                        );
                        return;
                      }
                      stop();
                      setPos(result);
                      setFeedback("");
                      setAnswer(
                        "Found passage " +
                          String(result + 1).padStart(2, "0") +
                          ", page " +
                          doc.parts[result].page +
                          ".",
                      );
                    }}
                  >
                    <input
                      aria-label="Search"
                      maxLength={350}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Enter a keyword..."
                    />
                    <button type="submit" disabled={!query.trim()}>
                      Find
                    </button>
                  </form>
                  <p role="status" className="info">
                    {answer || "Local keyword matching; no generated answer."}
                  </p>
                </>
              )}
            </section>
          </aside>
        </div>
        <footer>
          <ShieldCheck />
          This public demo is entirely static. The local development build has
          the live Sarvam integrations, document import and temporary sharing.
        </footer>
        <button onClick={reset}>Restart walkthrough</button>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<DemoApp />);
