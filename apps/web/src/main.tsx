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
  if (!response.ok)
    throw Error(
      response.status === 404
        ? "This link expired or was revoked."
        : "Could not complete the request. Check the local server and try again.",
    );
  if (response.status !== 204) return response.json();
}
async function pdf(file: File): Promise<Lesson> {
  if (file.size > 5242880) throw Error("Choose a PDF under 5 MB.");
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = (
    await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url")
  ).default;
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() })
    .promise;
  try {
    if (doc.numPages > 5) throw Error("Choose a PDF with up to five pages.");
    const parts: Lesson["parts"] = [];
    for (let page = 1; page <= doc.numPages; page++) {
      const content = await (await doc.getPage(page)).getTextContent();
      const text = content.items
        .map((x) => ("str" in x ? x.str : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (!text)
        throw Error(
          "A page has no readable text. Scanned pages need OCR, which is not enabled yet.",
        );
      let source = "";
      function save() {
        if (source) parts.push({ page, source, speech: source });
        source = "";
      }
      for (const word of text.split(" ")) {
        if (word.length > 500)
          throw Error(
            "This file has a long unbroken passage. Try another PDF.",
          );
        if (
          source.length + word.length > 500 ||
          (source.length > 150 && /[.!?।]$/.test(source))
        )
          save();
        source = (source + " " + word).trim();
      }
      save();
    }
    if (parts.length > 60 || new Blob([JSON.stringify(parts)]).size > 100000)
      throw Error("Too much text for the demo. Try a shorter notice.");
    return { title: file.name.slice(0, 110), language: "en", parts };
  } finally {
    await doc.destroy();
  }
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
    [quiz, setQuiz] = useState(false),
    [pick, setPick] = useState("");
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
  function stop() {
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
    setQuiz(false);
    setPick("");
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
  const locked = !!token || !!share;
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
                Open PDF
                <input
                  hidden
                  disabled={!!share}
                  type="file"
                  accept="application/pdf"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    stop();
                    setLoading(true);
                    try {
                      reset(await pdf(f), false);
                    } catch (e) {
                      error(String(e));
                    } finally {
                      setLoading(false);
                    }
                  }}
                />
              </label>
              <button className="primary" disabled={loading} onClick={create}>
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
          <h2>{err ? "Document unavailable" : "Opening document…"}</h2>
        ) : (
          <>
            <div className="title">
              <div>
                <small>
                  {token
                    ? "SHARED WITH YOU"
                    : demo
                      ? "SAMPLE DOCUMENT"
                      : "TEXT-ONLY PREVIEW"}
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
                    demo ? sample(hi) : { ...doc, language: hi ? "hi" : "en" },
                  );
                  setAnswer("");
                }}
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
              </select>
            </div>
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
                    {demo ? "In simple words" : "Read aloud"}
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
                      className={!quiz ? "on" : ""}
                      onClick={() => setQuiz(false)}
                    >
                      Find a passage
                    </button>
                    {demo && (
                      <button
                        className={quiz ? "on" : ""}
                        onClick={() => setQuiz(true)}
                      >
                        Check understanding
                      </button>
                    )}
                  </div>
                  {quiz ? (
                    <>
                      <p>What time should you arrive by?</p>
                      <div className="options">
                        {["9:00 am", "10:00 am"].map((x) => (
                          <button
                            key={x}
                            onClick={() => {
                              move(1);
                              setPick(x);
                            }}
                          >
                            {x}
                          </button>
                        ))}
                      </div>
                      {pick && (
                        <p role="status">
                          {pick.startsWith("9")
                            ? "Correct. Arrive by nine."
                            : "Ten is the exam start. Arrive by nine. See passage 02."}
                        </p>
                      )}
                    </>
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
                    </>
                  )}
                </section>
              </aside>
            </div>
            <footer>
              <ShieldCheck />
              Demo mode · Device speech and text search.{" "}
              {demo
                ? "The sample includes a Hindi explanation."
                : "PDFs play as written. The language selector sets the voice only."}
            </footer>
            {!demo && !locked && (
              <button onClick={() => reset(sample(), true)}>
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
