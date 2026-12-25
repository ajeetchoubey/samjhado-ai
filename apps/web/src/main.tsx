import {
  translate,
  resolveLocale,
  languageName,
  type MessageKey,
} from "./locale";
import {
  languageIds,
  languages,
  isLanguage,
  sourceVoice,
  type Language,
} from "../../shared/languages.ts";
import { VoiceQuestion } from "./VoiceQuestion";
import { RecallPractice } from "./RecallPractice";
import { extract } from "./extract";
import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  FileText,
  Share2,
  Pause,
  Play,
  ArrowUp,
  ArrowLeft,
  ArrowRight,
  Upload,
  Check,
  Headphones,
  BookOpen,
  AudioLines,
  Copy,
  ShieldCheck,
} from "lucide-react";
import QRCode from "qrcode";
import type { Lesson } from "../../api/src/flow";
import "./style.css";

const examples = [
  [
    "The written examination will be held on 15 January 2027.",
    "Your exam is on 15 January 2027.",
    "आपकी परीक्षा पंद्रह जनवरी दो हज़ार सत्ताईस को है।",
    "तुमची लेखी परीक्षा १५ जानेवारी २०२७ रोजी आहे.",
    "আপনার লিখিত পরীক্ষা ১৫ জানুয়ারি ২০২৭ তারিখে হবে।",
  ],
  [
    "Candidates must report to the centre by 9:00 AM. The examination will commence at 10:00 AM.",
    "Arrive by nine in the morning. The exam starts an hour later, at ten.",
    "सुबह नौ बजे तक परीक्षा केंद्र पहुँच जाइए। परीक्षा एक घंटे बाद, दस बजे शुरू होगी।",
    "सकाळी ९:०० AM पर्यंत परीक्षा केंद्रावर पोहोचा. परीक्षा १०:०० AM वाजता सुरू होईल.",
    "সকাল ৯:০০ AM এর মধ্যে পরীক্ষা কেন্দ্রে পৌঁছান। পরীক্ষা ১০:০০ AM-এ শুরু হবে।",
  ],
  [
    "Candidates must carry a printed admit card and an original photo ID.",
    "Bring your printed admit card and an original photo ID.",
    "अपना एडमिट कार्ड प्रिंट करके लाएँ और असली फोटो पहचान पत्र साथ रखें।",
    "छापलेले प्रवेशपत्र आणि मूळ फोटो ओळखपत्र सोबत आणा.",
    "ছাপানো প্রবেশপত্র ও আসল ছবি-সহ পরিচয়পত্র সঙ্গে আনুন।",
  ],
  [
    "Mobile phones and smartwatches are prohibited in the examination hall.",
    "Leave phones and smartwatches outside the exam hall.",
    "परीक्षा कक्ष में फ़ोन और स्मार्टवॉच ले जाने की अनुमति नहीं है।",
    "परीक्षा कक्षात फोन आणि स्मार्टवॉच नेण्यास मनाई आहे.",
    "পরীক্ষার হলে মোবাইল ফোন ও স্মার্টওয়াচ নেওয়া নিষিদ্ধ।",
  ],
];
function sample(language: Language = "en"): Lesson {
  return {
    title: "Entrance exam notice",
    language,
    parts: examples.map(([source, en, hi, mr, bn]) => ({
      page: 1,
      source,
      speech: { en, hi, mr, bn }[language],
    })),
  };
}
type Problem = { key: MessageKey; detail?: string };
class UiError extends Error {
  constructor(
    readonly key: MessageKey,
    detail?: string,
  ) {
    super(detail);
  }
}
const token = location.hash.match(/^#read=([\w-]+)$/)?.[1];
async function api(path: string, data?: unknown, owner?: string) {
  const response = await fetch("/api/" + path, {
    method: owner ? "DELETE" : data ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(owner ? { "X-Owner": owner } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    const key: MessageKey =
      response.status === 404
        ? "linkExpired"
        : response.status === 422 && path === "explain"
          ? "withheld"
          : response.status === 429
            ? "serviceLimit"
            : response.status === 503
              ? "serviceUnavailable"
              : path === "explain"
                ? "explainError"
                : "requestError";
    throw new UiError(
      key,
      typeof problem?.error === "string" ? problem.error : undefined,
    );
  }
  if (response.status !== 204) return response.json();
}
function App() {
  const [doc, setDoc] = useState(sample()),
    [demo, setDemo] = useState(true),
    [pos, setPos] = useState(1),
    [play, setPlay] = useState(false),
    [speed, setSpeed] = useState(1);
  const [question, setQ] = useState(""),
    [answer, setAnswer] = useState<string | null>(""),
    [loading, setLoading] = useState(!!token),
    [err, setErr] = useState<Problem | null>(null),
    [quiz, setQuiz] = useState(false);
  const [share, setShare] = useState<{
      url: string;
      owner: string;
      qr: string;
      id: string;
    }>(),
    [popup, setPopup] = useState(false),
    [copied, setCopied] = useState(false);
  const [localeOverride, setLocaleOverride] = useState<Language | null>(null);
  const locale = resolveLocale(doc.language, localeOverride);
  const t = (key: MessageKey, vars?: Record<string, string | number>) =>
    translate(locale, key, vars);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  function error(key: MessageKey | "", detail?: string) {
    setErr(key ? { key, detail } : null);
  }
  function showError(e: unknown, fallback: MessageKey = "requestError") {
    if (e instanceof UiError) error(e.key, e.message || undefined);
    else error(fallback, e instanceof Error ? e.message : undefined);
  }
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  useEffect(() => {
    if (!popup) return;
    const previous =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const items = () =>
      Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),[tabindex="0"]',
        ),
      );
    items()[0]?.focus();
    function keydown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setPopup(false);
      }
      if (e.key === "Tab") {
        const all = items();
        if (!all.length) return;
        if (e.shiftKey && document.activeElement === all[0]) {
          e.preventDefault();
          all[all.length - 1].focus();
        } else if (
          !e.shiftKey &&
          document.activeElement === all[all.length - 1]
        ) {
          e.preventDefault();
          all[0].focus();
        }
      }
    }
    dialog.addEventListener("keydown", keydown);
    return () => {
      dialog.removeEventListener("keydown", keydown);
      previous?.focus();
    };
  }, [popup]);
  const seq = useRef(0),
    part = doc.parts[pos];
  useEffect(() => {
    if (token)
      api("share/" + token)
        .then((d) => {
          setDoc(d);
          setDemo(
            examples.every((x, i) => x[0] === d.parts[i]?.source) &&
              d.parts.length === 4,
          );
          setPos(0);
          setLoading(false);
        })
        .catch((e) => showError(e));
  }, []);
  const player = useRef<HTMLAudioElement | null>(null);
  function stop() {
    player.current?.pause();
    player.current = null;
    seq.current++;
    window.speechSynthesis?.cancel();
    setPlay(false);
  }
  function move(i: number) {
    stop();
    setPos(i);
    setAnswer("");
    error("");
  }
  async function narrate() {
    stop();
    const id = seq.current;
    const audio = new Audio();
    player.current = audio;
    setPlay(true);
    error("");
    try {
      const response = await fetch("/api/speech", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language:
            doc.parts[pos].speech === doc.parts[pos].source
              ? sourceVoice(doc.parts[pos].source, doc.language)
              : doc.language,
          text: doc.parts[pos].speech,
        }),
      });
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        const key: MessageKey =
          response.status === 429
            ? "serviceLimit"
            : response.status === 503
              ? "serviceUnavailable"
              : "sarvamError";
        throw new UiError(key, problem?.error);
      }
      const blob = await response.blob();
      if (id !== seq.current) return;
      const url = URL.createObjectURL(blob);
      audio.src = url;
      audio.playbackRate = speed;
      audio.onended = () => {
        if (id === seq.current) stop();
      };
      audio.onerror = () => {
        if (id === seq.current) {
          stop();
          error("audioError");
        }
      };
      try {
        await audio.play();
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      if (id === seq.current) {
        stop();
        showError(e, "sarvamError");
      }
    }
  }
  function speak(i: number) {
    stop();
    if (!window.speechSynthesis) return error("speechUnavailable");
    const id = seq.current,
      utter = new SpeechSynthesisUtterance(doc.parts[i].speech);
    utter.rate = speed;
    utter.lang =
      languages[
        doc.parts[i].speech === doc.parts[i].source
          ? sourceVoice(doc.parts[i].source, doc.language)
          : doc.language
      ].code;
    utter.onend = () => {
      if (seq.current !== id) return;
      if (i + 1 < doc.parts.length) {
        setPos(i + 1);
        speak(i + 1);
      } else setPlay(false);
    };
    utter.onerror = () => {
      if (seq.current === id) {
        setPlay(false);
        error("voiceMissing");
      }
    };
    error("");
    setPlay(true);
    speechSynthesis.speak(utter);
  }
  function reset(d: Lesson, isDemo: boolean) {
    move(0);
    setDoc(d);
    setDemo(isDemo);
    setQuiz(false);
    setQ("");
  }
  async function create() {
    try {
      if (!share) {
        if (!demo && !window.confirm(t("shareConfirm"))) return;
        const s = await api("share", doc);
        const url = location.origin + location.pathname + "#read=" + s.id;
        setShare({
          ...s,
          url,
          qr: await QRCode.toDataURL(url, { width: 180 }),
        });
      }
      setPopup(true);
      setCopied(false);
    } catch (e) {
      showError(e);
    }
  }
  useEffect(() => {
    const list = document.querySelector(".passages"),
      active = list?.querySelector(".selected");
    if (list && active)
      list.scrollTop +=
        active.getBoundingClientRect().top -
        list.getBoundingClientRect().top -
        120;
  }, [pos, loading]);
  const [progress, setProgress] = useState("Opening document…");
  const [audience, setAudience] = useState("family");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const explained = doc.parts.some((p) => p.source !== p.speech);
  const locked = !!token || !!share || busy;
  const length = doc.parts.reduce((n, p) => n + p.source.length, 0);
  const tooLong = length > 6000 || doc.parts.length > 16;
  const clearExplanation = () => {
    move(0);
    setDoc((d) => ({
      ...d,
      parts: d.parts.map((p) => ({ ...p, speech: p.source })),
    }));
  };
  async function explain() {
    if (busy) return;
    move(0);
    setBusy(true);
    setEditing(false);
    try {
      const { speech } = await api("explain", {
        language: doc.language,
        audience,
        passages: doc.parts.map((p) => p.source),
      });
      stop();
      setPos(0);
      setAnswer("");
      setDoc({
        ...doc,
        parts: doc.parts.map((p, i) => ({ ...p, speech: speech[i] })),
      });
    } catch (e) {
      showError(e, "explainError");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header>
        <div className="wrap">
          <a className="brand" href="/">
            <AudioLines />
            SamjhaDo<span>AI</span>
          </a>
          <label className="interface-choice">
            <span>{t("interfaceLanguage")}</span>
            <select
              aria-label={t("interfaceLanguage")}
              value={localeOverride ?? "auto"}
              onChange={(e) =>
                setLocaleOverride(
                  isLanguage(e.target.value) ? e.target.value : null,
                )
              }
            >
              <option value="auto">{t("followReading")}</option>
              {languageIds.map((id) => (
                <option key={id} value={id}>
                  {languages[id].label}
                </option>
              ))}
            </select>
          </label>
          {!token && (
            <div className="actions">
              <button
                type="button"
                className="upload"
                onClick={() => inputRef.current?.click()}
                disabled={locked || loading}
              >
                <Upload />
                {t("upload")}
              </button>
              <input
                ref={inputRef}
                aria-label={t("upload")}
                hidden
                disabled={locked || loading}
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  stop();
                  error("");
                  setProgress("Opening document…");
                  setEditing(false);
                  setLoading(true);
                  try {
                    reset(
                      {
                        ...(await extract(f, setProgress)),
                        language: doc.language,
                      },
                      false,
                    );
                  } catch (e) {
                    showError(e, "extractError");
                  } finally {
                    setLoading(false);
                  }
                }}
              />
              <button
                className="primary"
                disabled={loading || busy || editing}
                onClick={create}
              >
                <Share2 />
                {share ? t("manageLink") : t("share")}
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="wrap">
        {err && (
          <div role="alert">
            {locale === "en" && err.detail ? err.detail : t(err.key)}
            {locale !== "en" && err.detail && (
              <details>
                <summary>{t("technicalDetails")}</summary>
                <span lang="en">{err.detail}</span>
              </details>
            )}
          </div>
        )}
        {loading ? (
          <h2>
            {err
              ? t("unavailable")
              : token
                ? t("loadingShared")
                : progress.match(/Reading page (\d+)/)
                  ? t("readingPage", {
                      page: progress.match(/Reading page (\d+)/)![1],
                    })
                  : t("opening")}
          </h2>
        ) : (
          <>
            <div className="title">
              <div>
                <small>
                  {token
                    ? t("shared")
                    : demo
                      ? t("sample")
                      : explained
                        ? t("reviewExplanation")
                        : t("sourcePreview")}
                </small>
                <h1>
                  {demo && doc.title === "Entrance exam notice"
                    ? t("sampleTitle")
                    : doc.title}
                </h1>
              </div>
              <select
                aria-label={t("readingLanguage")}
                disabled={locked}
                value={doc.language}
                onChange={(e) => {
                  stop();
                  const language = e.target.value;
                  if (!isLanguage(language)) return;
                  setDoc(
                    demo
                      ? sample(language)
                      : {
                          ...doc,
                          language,
                          parts: doc.parts.map((p) => ({
                            ...p,
                            speech: p.source,
                          })),
                        },
                  );
                  setAnswer("");
                  setQ("");
                }}
              >
                {languageIds.map((id) => (
                  <option key={id} value={id}>
                    {languages[id].label}
                  </option>
                ))}
              </select>
            </div>
            {token && (
              <p className="info">
                {t("sharedReading", {
                  language: languageName(locale, doc.language),
                })}
              </p>
            )}
            {!demo && !token && !share && (
              <section className="generator">
                <div>
                  <strong>{t("audiencePrompt")}</strong>
                  <select
                    aria-label={t("audience")}
                    value={audience}
                    disabled={busy}
                    onChange={(e) => {
                      setAudience(e.target.value);
                      clearExplanation();
                    }}
                  >
                    <option value="family">{t("family")}</option>
                    <option value="student">{t("student")}</option>
                    <option value="general">{t("general")}</option>
                  </select>
                  <button
                    disabled={busy}
                    onClick={() => {
                      stop();
                      setEditing(!editing);
                    }}
                  >
                    {editing ? t("doneEditing") : t("reviewText")}
                  </button>
                  <button
                    className="primary"
                    disabled={
                      busy ||
                      tooLong ||
                      editing ||
                      doc.parts.some((p) => !p.source.trim())
                    }
                    onClick={explained ? clearExplanation : explain}
                  >
                    {busy
                      ? t("explaining")
                      : explained
                        ? t("returnSource")
                        : t("explainIn", {
                            language: languageName(locale, doc.language),
                          })}
                  </button>
                </div>
                <div className="info" role="status">
                  {tooLong
                    ? t("tooLong")
                    : busy
                      ? t("preparingExplanation")
                      : explained
                        ? t("reviewWarning")
                        : t("extractionWarning")}
                </div>
                {editing && (
                  <label>
                    {t("correctPassage", { passage: pos + 1 })}
                    <textarea
                      maxLength={1000}
                      value={part.source}
                      onChange={(e) => {
                        const value = e.target.value;
                        stop();
                        setAnswer("");
                        setDoc({
                          ...doc,
                          parts: doc.parts.map((p, i) => ({
                            ...p,
                            source: i === pos ? value : p.source,
                            speech: i === pos ? value : p.source,
                          })),
                        });
                      }}
                    />
                  </label>
                )}
              </section>
            )}
            <div className="layout">
              <article>
                <div className="top">
                  <FileText />
                  {t("sourceText")}
                  <span>{t("page", { page: part.page })}</span>
                </div>
                <div className="passages">
                  {doc.parts.map((p, i) => (
                    <button
                      key={i}
                      className={pos === i ? "selected" : ""}
                      aria-current={pos === i}
                      onClick={() => move(i)}
                    >
                      <b>{String(i + 1).padStart(2, "0")}</b>
                      <span lang={sourceVoice(p.source, doc.language)}>
                        {p.source}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="info">
                  <BookOpen />
                  {t("choosePassage")}
                </div>
              </article>
              <aside>
                <section className="player">
                  <div className="top">
                    <Headphones />
                    {demo || explained ? t("simpleWords") : t("readAloud")}
                    <span>
                      {pos + 1} / {doc.parts.length}
                    </span>
                  </div>
                  <p
                    lang={
                      part.speech === part.source
                        ? sourceVoice(part.source, doc.language)
                        : doc.language
                    }
                  >
                    {part.speech}
                  </p>
                  <div className="wave">
                    {Array.from({ length: 63 }, (_, i) => (
                      <i
                        key={i}
                        style={{
                          height:
                            6 +
                            Math.abs(29 * Math.sin(i * 23) * Math.cos(i / 7)),
                          opacity:
                            i < (63 * (pos + 1)) / doc.parts.length ? 1 : 0.23,
                        }}
                      />
                    ))}
                  </div>
                  {!demo && (
                    <button disabled={play || busy} onClick={narrate}>
                      {t("sarvamVoice")}
                    </button>
                  )}
                  <div className="controls">
                    <button
                      aria-label={t("previous")}
                      disabled={!pos}
                      onClick={() => move(pos - 1)}
                    >
                      <ArrowLeft />
                    </button>
                    <button
                      className="listen"
                      onClick={() => (play ? stop() : speak(pos))}
                    >
                      {play ? <Pause /> : <Play />}
                      {play ? t("stop") : t("listen")}
                    </button>
                    <button
                      aria-label={t("next")}
                      disabled={pos === doc.parts.length - 1}
                      onClick={() => move(pos + 1)}
                    >
                      <ArrowRight />
                    </button>
                    <button
                      className="rate"
                      aria-label={t("speed", { speed })}
                      onClick={() => {
                        stop();
                        setSpeed(
                          speed === 1 ? 0.75 : speed === 0.75 ? 1.25 : 1,
                        );
                      }}
                    >
                      {speed}×
                    </button>
                  </div>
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
                      aria-pressed={quiz}
                      onClick={() => setQuiz(true)}
                    >
                      {t("check")}
                    </button>
                  </div>
                  {quiz ? (
                    <RecallPractice
                      key={JSON.stringify([pos, part.source, locale])}
                      source={part.source}
                      page={part.page}
                      pos={pos}
                      language={locale}
                    />
                  ) : (
                    <>
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!question.trim()) return;
                          try {
                            const r = await api("ask", {
                              doc,
                              query: question,
                            });
                            if (r.index >= 0) move(r.index);
                            setAnswer(r.index < 0 ? null : r.answer);
                          } catch (e) {
                            showError(e);
                          }
                        }}
                      >
                        <input
                          aria-label={t("search")}
                          value={question}
                          maxLength={350}
                          placeholder={
                            demo ? t("sampleQuestion") : t("enterKeyword")
                          }
                          onChange={(e) => setQ(e.target.value)}
                        />
                        <button aria-label={t("find")}>
                          <ArrowUp />
                        </button>
                      </form>
                      <div className="info" role="status">
                        {answer === null ? (
                          t("noMatch")
                        ) : answer ? (
                          <span lang={doc.language}>{answer}</span>
                        ) : (
                          t("searchHint")
                        )}
                      </div>
                      <VoiceQuestion
                        key={JSON.stringify([
                          doc.title,
                          doc.language,
                          locale,
                          doc.parts.map((p) => p.source),
                        ])}
                        language={doc.language}
                        uiLanguage={locale}
                        disabled={busy || editing || loading || play}
                        onTranscript={(text) => {
                          setQ(text);
                          setAnswer("");
                        }}
                      />
                    </>
                  )}
                </section>
              </aside>
            </div>
            <footer>
              <ShieldCheck />
              {t("footer")}{" "}
              {demo
                ? t("sampleFooter")
                : explained
                  ? t("reviewFooter")
                  : t("sourceFooter")}
            </footer>
            {!demo && !locked && (
              <button
                onClick={() => {
                  setEditing(false);
                  reset(sample(doc.language), true);
                }}
              >
                {t("returnSample")}
              </button>
            )}
            {share && <p>{t("sharingActive")}</p>}
          </>
        )}
      </main>
      {popup && share && (
        <div className="overlay">
          <section
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={t("shareDocument")}
          >
            <h2>{t("shareReading")}</h2>
            <p>{t("shareDescription")}</p>
            <img src={share.qr} alt={t("qrAlt")} />
            <br />
            <a href={share.url} target="_blank" rel="noreferrer">
              {t("openRecipient")}
            </a>
            <p>
              {["localhost", "127.0.0.1"].includes(location.hostname)
                ? t("localLink")
                : ""}
            </p>
            <div className="options">
              <button
                className="primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(share.url);
                    setCopied(true);
                  } catch {
                    window.prompt(t("copyPrompt"), share.url);
                  }
                }}
              >
                {copied ? <Check /> : <Copy />}
                {copied ? t("copied") : t("copyLink")}
              </button>
              <button onClick={() => setPopup(false)}>{t("close")}</button>
              <button
                onClick={async () => {
                  try {
                    await api("share/" + share.id, undefined, share.owner);
                    setShare(undefined);
                    setPopup(false);
                  } catch (e) {
                    showError(e);
                    setPopup(false);
                  }
                }}
              >
                {t("revoke")}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
