import { translate, type MessageKey } from "./locale";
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
  const t = (key: MessageKey, vars?: Record<string, string | number>) =>
    translate(language, key, vars);
  const demoTitle = (id: string) =>
    t(id === "school" ? "schoolSample" : "librarySample");
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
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
      setFeedback(t("noLocalVoice"));
      return;
    }
    const utter = new SpeechSynthesisUtterance(part.speech);
    utter.voice = voice;
    utter.lang = voice.lang;
    utter.onerror = () => setFeedback(t("audioError"));
    setFeedback(t("playingDevice"));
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
          <small>{t("demoTrack")}</small>
        </div>
      </header>
      <main className="wrap demo-main">
        <section className="demo-banner" aria-label={t("demoDisclosure")}>
          <small>{t("demoDisclosure")}</small>
          <h1>{t("demoHeading")}</h1>
          <p>{t("demoIntro")}</p>
          <p className="demo-disclosure">
            <ShieldCheck /> {t("demoWarning")}
          </p>
          <nav className="reviewer-evidence" aria-label={t("reviewerEvidence")}>
            <p>{t("reviewerProof")}</p>
            <div className="reviewer-links">
              <a
                href="https://drive.google.com/file/d/1Stxu2k8Abfd9RzKIGRcFC5aD9dw1henE/view"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("reviewerRecording")}
              </a>
              <a
                href="https://github.com/ajeetchoubey/samjhado-ai"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("reviewerSource")}
              </a>
            </div>
          </nav>
        </section>
        <section className="generator">
          <div>
            <label>
              {t("chooseSample")}{" "}
              <select
                value={id}
                onChange={(e) => {
                  reset();
                  setID(e.target.value);
                }}
              >
                {demoNotices.map((n) => (
                  <option key={n.id} value={n.id}>
                    {demoTitle(n.id)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("explanationLanguage")}{" "}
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
              {explained ? t("returnSource") : t("showSample")}
            </button>
          </div>
          <div className="info">
            <Check /> {t("noUploads")}
          </div>
        </section>
        <div className="title">
          <div>
            <small>
              {t("fictional")} ·{" "}
              {explained ? t("sampleExplanation") : t("sourcePreview")}
            </small>
            <h1>{demoTitle(id)}</h1>
          </div>
        </div>
        <div className="layout">
          <article>
            <div className="top">
              <FileText />
              {t("originalNotice")}{" "}
              <span>{t("page", { page: part.page })}</span>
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
                  <span lang="en">{p.source}</span>
                </button>
              ))}
            </div>
            <div className="info">
              <BookOpen />
              {t("demoChoosePassage")}
            </div>
          </article>
          <aside>
            <section className="player">
              <div className="top">
                <Headphones />
                {explained ? t("prewritten") : t("readOriginal")}
                <span>
                  {pos + 1}/{doc.parts.length}
                </span>
              </div>
              <p lang={explained ? language : "en"}>{part.speech}</p>
              <div className="controls">
                <button type="button" className="listen" onClick={listen}>
                  {t("listenDevice")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stop();
                    setFeedback("");
                  }}
                >
                  {t("stop")}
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
                  {t("findPassage")}
                </button>
                <button
                  className={quiz ? "on" : ""}
                  onClick={() => setQuiz(true)}
                >
                  {t("check")}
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
                  <p>{t("demoVoiceHint")}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery(sampleQuestion(id, language));
                      setAnswer("");
                    }}
                  >
                    <Mic />
                    {t("simulatedTranscript")}
                  </button>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const result = demoSearch(id, query);
                      if (result < 0) {
                        setAnswer(t("noMatch"));
                        return;
                      }
                      stop();
                      setPos(result);
                      setFeedback("");
                      setAnswer(
                        t("foundPassage", {
                          passage: String(result + 1).padStart(2, "0"),
                          page: doc.parts[result].page,
                        }),
                      );
                    }}
                  >
                    <input
                      aria-label={t("search")}
                      maxLength={350}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={t("enterKeyword")}
                    />
                    <button type="submit" disabled={!query.trim()}>
                      {t("find")}
                    </button>
                  </form>
                  <p role="status" className="info">
                    {answer || t("localKeyword")}
                  </p>
                </>
              )}
            </section>
          </aside>
        </div>
        <footer>
          <ShieldCheck />
          {t("demoFooter")}
        </footer>
        <button onClick={reset}>{t("restartDemo")}</button>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<DemoApp />);
