import { NoticeChat } from "./NoticeChat";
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
  ],
  [
    "Candidates must report to the centre by 9:00 AM. The examination will commence at 10:00 AM.",
    "Arrive by nine in the morning. The exam starts an hour later, at ten.",
    "सुबह नौ बजे तक परीक्षा केंद्र पहुँच जाइए। परीक्षा एक घंटे बाद, दस बजे शुरू होगी।",
  ],
  [
    "Candidates must carry a printed admit card and an original photo ID.",
    "Bring your printed admit card and an original photo ID.",
    "अपना एडमिट कार्ड प्रिंट करके लाएँ और असली फोटो पहचान पत्र साथ रखें।",
  ],
  [
    "Mobile phones and smartwatches are prohibited in the examination hall.",
    "Leave phones and smartwatches outside the exam hall.",
    "परीक्षा कक्ष में फ़ोन और स्मार्टवॉच ले जाने की अनुमति नहीं है।",
  ],
];
function sample(hi = false): Lesson {
  return {
    title: "Entrance exam notice",
    language: hi ? "hi" : "en",
    parts: examples.map(([source, en, hindi]) => ({
      page: 1,
      source,
      speech: hi ? hindi : en,
    })),
  };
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
  if (!response.ok && path === "explain") {
    const problem = await response.json().catch(() => null);
    throw Error(
      problem?.error || "Generation failed. Check that the API is running.",
    );
  }
  if (!response.ok)
    throw Error(
      response.status === 404
        ? "This link expired or was revoked."
        : "Could not complete the request. Check the local server and try again.",
    );
  if (response.status !== 204) return response.json();
}
function App() {
  const [doc, setDoc] = useState(sample()),
    [demo, setDemo] = useState(true),
    [pos, setPos] = useState(1),
    [play, setPlay] = useState(false),
    [speed, setSpeed] = useState(1);
  const [question, setQ] = useState(""),
    [answer, setAnswer] = useState(""),
    [loading, setLoading] = useState(!!token),
    [err, error] = useState(""),
    [tab, setTab] = useState<"find" | "chat" | "quiz">("find");
  const [share, setShare] = useState<{
      url: string;
      owner: string;
      qr: string;
      id: string;
    }>(),
    [popup, setPopup] = useState(false),
    [copied, setCopied] = useState(false);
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
        .catch((e) => error(e.message));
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
          language: doc.language,
          text: doc.parts[pos].speech,
        }),
      });
      if (!response.ok) throw Error();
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
          error("Audio unavailable. Try Listen for device speech.");
        }
      };
      try {
        await audio.play();
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch {
      if (id === seq.current) {
        stop();
        error("Sarvam playback unavailable. Try Listen for device speech.");
      }
    }
  }
  function speak(i: number) {
    stop();
    if (!window.speechSynthesis)
      return error(
        "Speech is unavailable in this browser. Read the transcript below.",
      );
    const id = seq.current,
      utter = new SpeechSynthesisUtterance(doc.parts[i].speech);
    utter.rate = speed;
    utter.lang = doc.language === "hi" ? "hi-IN" : "en-IN";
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
        error(
          "Voice unavailable. Try installing a device voice for this language.",
        );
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
    setTab("find");
    setQ("");
  }
  async function create() {
    try {
      if (!share) {
        if (
          !demo &&
          !window.confirm(
            "Create a temporary link that shares all extracted text, including the filename? Use only non-sensitive material.",
          )
        )
          return;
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
      error(String(e));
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
      error((e as Error).message);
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
          {!token && (
            <div className="actions">
              <label className="upload">
                <Upload />
                Open file
                <input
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
                      reset(await extract(f, setProgress), false);
                    } catch (e) {
                      error(String(e));
                    } finally {
                      setLoading(false);
                    }
                  }}
                />
              </label>
              <button
                className="primary"
                disabled={loading || busy || editing}
                onClick={create}
              >
                <Share2 />
                {share ? "Manage link" : "Share"}
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="wrap">
        {err && <p role="alert">{err}</p>}
        {loading ? (
          <h2>{err ? "Document unavailable" : progress}</h2>
        ) : (
          <>
            <div className="title">
              <div>
                <small>
                  {token
                    ? "SHARED WITH YOU"
                    : demo
                      ? "SAMPLE DOCUMENT"
                      : explained
                        ? "REVIEW EXPLANATION"
                        : "SOURCE PREVIEW"}
                </small>
                <h1>{doc.title}</h1>
              </div>
              <select
                aria-label="Narration language"
                disabled={locked}
                value={doc.language}
                onChange={(e) => {
                  stop();
                  const hi = e.target.value === "hi";
                  setDoc(
                    demo
                      ? sample(hi)
                      : {
                          ...doc,
                          language: hi ? "hi" : "en",
                          parts: doc.parts.map((p) => ({
                            ...p,
                            speech: p.source,
                          })),
                        },
                  );
                  setAnswer("");
                }}
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
              </select>
            </div>
            {!demo && !token && !share && (
              <section className="generator">
                <div>
                  <strong>Who is this for?</strong>
                  <select
                    aria-label="Audience"
                    value={audience}
                    disabled={busy}
                    onChange={(e) => {
                      setAudience(e.target.value);
                      clearExplanation();
                    }}
                  >
                    <option value="family">Family</option>
                    <option value="student">Student</option>
                    <option value="general">General reader</option>
                  </select>
                  <button
                    disabled={busy}
                    onClick={() => {
                      stop();
                      setEditing(!editing);
                    }}
                  >
                    {editing ? "Done editing" : "Review text"}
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
                      ? "Explaining…"
                      : explained
                        ? "Return to source"
                        : "Explain in " +
                          (doc.language === "en" ? "English" : "Hindi")}
                  </button>
                </div>
                <div className="info" role="status">
                  {tooLong
                    ? "For AI explanations choose a shorter document (up to 6,000 characters and 16 passages)."
                    : busy
                      ? "Preparing your explanation. You can still read the source."
                      : explained
                        ? "Compare each explanation with the original before sharing. Names, dates and conditions may be misread."
                        : "Check the extracted text first. Explain sends the text to Sarvam and uses credits. Only use non-sensitive documents."}
                </div>
                {editing && (
                  <label>
                    Correct passage {pos + 1} below. Select another passage to
                    edit it. Editing resets the explanation.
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
                  Source text<span>Page {part.page}</span>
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
                      {p.source}
                    </button>
                  ))}
                </div>
                <div className="info">
                  <BookOpen />
                  Select a passage to start listening there.
                </div>
              </article>
              <aside>
                <section className="player">
                  <div className="top">
                    <Headphones />
                    {demo || explained ? "In simple words" : "Read aloud"}
                    <span>
                      {pos + 1} / {doc.parts.length}
                    </span>
                  </div>
                  <p lang={doc.language}>{part.speech}</p>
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
                      Sarvam voice · current passage
                    </button>
                  )}
                  <div className="controls">
                    <button
                      aria-label="Previous"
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
                      {play ? "Stop" : "Listen"}
                    </button>
                    <button
                      aria-label="Next"
                      disabled={pos === doc.parts.length - 1}
                      onClick={() => move(pos + 1)}
                    >
                      <ArrowRight />
                    </button>
                    <button
                      className="rate"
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
                      className={tab === "find" ? "on" : ""}
                      aria-pressed={tab === "find"}
                      onClick={() => setTab("find")}
                    >
                      Find a passage
                    </button>
                    {!token && (
                      <button
                        className={tab === "chat" ? "on" : ""}
                        aria-pressed={tab === "chat"}
                        onClick={() => setTab("chat")}
                      >
                        {doc.language === "hi" ? "AI से पूछें" : "Ask AI"}
                      </button>
                    )}
                    <button
                      className={tab === "quiz" ? "on" : ""}
                      aria-pressed={tab === "quiz"}
                      onClick={() => setTab("quiz")}
                    >
                      {doc.language === "hi"
                        ? "समझ जाँचें"
                        : "Check understanding"}
                    </button>
                  </div>
                  {!token && (
                    <div hidden={tab !== "chat"}>
                      <NoticeChat
                        key={JSON.stringify([
                          doc.language,
                          doc.parts.map((p) => p.source),
                        ])}
                        doc={doc}
                        disabled={editing || busy}
                        onSource={(i) => {
                          move(i);
                          const source =
                            document.querySelectorAll<HTMLButtonElement>(
                              ".passages button",
                            )[i];
                          source?.focus({ preventScroll: true });
                          source?.scrollIntoView({ block: "center" });
                        }}
                        onSearch={(query) => {
                          setTab("find");
                          setQ(query);
                          setAnswer("");
                        }}
                      />
                    </div>
                  )}
                  {tab === "chat" ? null : tab === "quiz" ? (
                    <RecallPractice
                      key={JSON.stringify([pos, part.source, doc.language])}
                      source={part.source}
                      page={part.page}
                      pos={pos}
                      language={doc.language}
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
                            setAnswer(r.answer);
                          } catch (e) {
                            error(String(e));
                          }
                        }}
                      >
                        <input
                          aria-label="Search"
                          value={question}
                          maxLength={350}
                          placeholder={
                            demo ? "When should I arrive?" : "Enter a keyword…"
                          }
                          onChange={(e) => setQ(e.target.value)}
                        />
                        <button aria-label="Find">
                          <ArrowUp />
                        </button>
                      </form>
                      <div className="info" role="status">
                        {answer ||
                          "Search the text by keyword. The matching passage is highlighted."}
                      </div>
                      <VoiceQuestion
                        key={JSON.stringify([
                          doc.title,
                          doc.language,
                          doc.parts.map((p) => p.source),
                        ])}
                        language={doc.language}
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
              Device speech and keyword search.{" "}
              {demo
                ? "The sample includes a Hindi explanation."
                : explained
                  ? "Review AI explanations against the source."
                  : "Source text plays as written."}
            </footer>
            {!demo && !locked && (
              <button
                onClick={() => {
                  setEditing(false);
                  reset(sample(), true);
                }}
              >
                Return to sample
              </button>
            )}
            {share && (
              <p>
                Sharing is active. Revoke the link under Manage link to change
                documents or languages.
              </p>
            )}
          </>
        )}
      </main>
      {popup && share && (
        <div className="overlay">
          <section role="dialog" aria-label="Share document">
            <h2>Share this reading</h2>
            <p>
              Anyone with the link can read all extracted text for 24 hours or
              until the server restarts. Revocation blocks new opens.
            </p>
            <img src={share.qr} alt="QR code for this reading" />
            <br />
            <a href={share.url} target="_blank" rel="noreferrer">
              Open recipient view
            </a>
            <p>
              {["localhost", "127.0.0.1"].includes(location.hostname)
                ? "Local demo link works on this computer only."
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
                    window.prompt("Copy this link", share.url);
                  }
                }}
              >
                {copied ? <Check /> : <Copy />}
                {copied ? "Copied" : "Copy link"}
              </button>
              <button onClick={() => setPopup(false)}>Close</button>
              <button
                onClick={async () => {
                  try {
                    await api("share/" + share.id, undefined, share.owner);
                    setShare(undefined);
                    setPopup(false);
                  } catch (e) {
                    error(String(e));
                    setPopup(false);
                  }
                }}
              >
                Revoke
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
