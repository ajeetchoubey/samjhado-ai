import { useEffect, useRef, useState } from "react";
import { Mic } from "lucide-react";
import { toWav } from "./wav";

type Phase =
  "idle" | "permission" | "recording" | "preparing" | "ready" | "sending";
const copy = {
  en: {
    notice:
      "Record a question (up to 15 seconds). Only Send recording sends your voice to Sarvam and uses credits. Do not include sensitive details.",
    record: "Record question",
    permission: "Waiting for microphone…",
    stop: "Stop recording",
    preparing: "Preparing recording…",
    ready: "Recording ready. Send it for transcription, or discard it.",
    send: "Send recording",
    discard: "Discard",
    cancel: "Cancel",
    sending: "Transcribing…",
    review:
      "Review and edit the transcript in the search box, then press Find.",
    unavailable: "Microphone or recording unavailable. You can still type.",
    failed:
      "Could not transcribe this recording. Type your question or try a new recording.",
    unsupported:
      "Voice search is unavailable on this browser. You can still type your question.",
  },
  hi: {
    notice:
      "15 सेकंड तक सवाल रिकॉर्ड करें। केवल रिकॉर्डिंग भेजने पर आवाज़ Sarvam को जाएगी और क्रेडिट खर्च होंगे। निजी जानकारी न बोलें।",
    record: "सवाल रिकॉर्ड करें",
    permission: "माइक्रोफ़ोन की अनुमति का इंतज़ार…",
    stop: "रिकॉर्डिंग रोकें",
    preparing: "रिकॉर्डिंग तैयार हो रही है…",
    ready: "रिकॉर्डिंग तैयार है। लिखित सवाल पाने के लिए भेजें या हटा दें।",
    send: "रिकॉर्डिंग भेजें",
    discard: "हटाएँ",
    cancel: "रद्द करें",
    sending: "आवाज़ को शब्दों में बदल रहे हैं…",
    review: "खोज बॉक्स में सवाल पढ़कर सुधारें, फिर खोजें।",
    unavailable: "माइक्रोफ़ोन या रिकॉर्डिंग उपलब्ध नहीं है। आप सवाल लिख सकते हैं।",
    failed: "आवाज़ को शब्दों में नहीं बदल सके। सवाल लिखें या दोबारा रिकॉर्ड करें।",
    unsupported: "इस ब्राउज़र में आवाज़ से खोज उपलब्ध नहीं है। सवाल लिख सकते हैं।",
  },
};

export function VoiceQuestion({
  language,
  disabled,
  onTranscript,
}: {
  language: "en" | "hi";
  disabled: boolean;
  onTranscript: (text: string) => void;
}) {
  const t = copy[language];
  const [phase, setPhase] = useState<Phase>("idle"),
    [notice, setNotice] = useState("");
  const session = useRef(0),
    recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clip = useRef<Blob | null>(null),
    request = useRef<AbortController | null>(null);
  const releaseMic = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  };
  const cleanup = () => {
    session.current++;
    if (recorder.current?.state === "recording") recorder.current.stop();
    recorder.current = null;
    releaseMic();
    clip.current = null;
    request.current?.abort();
    request.current = null;
  };
  useEffect(() => () => cleanup(), []);
  const discard = () => {
    cleanup();
    setPhase("idle");
    setNotice("");
  };
  useEffect(() => {
    if (disabled) discard();
  }, [disabled]);
  async function start() {
    cleanup();
    const id = session.current;
    setNotice("");
    setPhase("permission");
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (id !== session.current) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = media;
      const r = new MediaRecorder(media);
      recorder.current = r;
      let bytes = 0;
      const chunks: Blob[] = [];
      r.ondataavailable = ({ data }) => {
        if (id !== session.current) return;
        bytes += data.size;
        if (bytes > 2_000_000) {
          discard();
          setNotice(t.unavailable);
          return;
        }
        chunks.push(data);
      };
      r.onerror = () => {
        if (id === session.current) {
          discard();
          setNotice(t.unavailable);
        }
      };
      r.onstop = async () => {
        if (id !== session.current) return;
        releaseMic();
        setPhase("preparing");
        try {
          const blob = await toWav(new Blob(chunks, { type: r.mimeType }));
          if (id !== session.current) return;
          clip.current = blob;
          setPhase("ready");
          setNotice("");
        } catch {
          if (id === session.current) {
            discard();
            setNotice(t.unavailable);
          }
        }
      };
      r.start(500);
      setPhase("recording");
      timer.current = setTimeout(() => {
        if (r.state === "recording") r.stop();
      }, 15000);
    } catch {
      if (id === session.current) {
        discard();
        setNotice(t.unavailable);
      }
    }
  }
  async function send() {
    if (!clip.current) return;
    const id = session.current,
      controller = new AbortController();
    request.current = controller;
    const recording = clip.current;
    clip.current = null;
    setPhase("sending");
    try {
      const result = await fetch("/api/transcribe?language=" + language, {
        method: "POST",
        headers: { "Content-Type": "audio/wav" },
        body: recording,
        signal: controller.signal,
      });
      const data = await result.json().catch(() => null);
      if (
        !result.ok ||
        typeof data?.transcript !== "string" ||
        !data.transcript.trim() ||
        data.transcript.length > 350
      )
        throw Error();
      if (id === session.current) {
        onTranscript(data.transcript);
        setPhase("idle");
        setNotice(t.review);
      }
    } catch {
      if (id === session.current) {
        setPhase("idle");
        setNotice(t.failed);
      }
    } finally {
      if (id === session.current) request.current = null;
    }
  }
  const supported =
    !!navigator.mediaDevices?.getUserMedia &&
    typeof MediaRecorder !== "undefined" &&
    typeof AudioContext !== "undefined" &&
    typeof OfflineAudioContext !== "undefined";
  return (
    <div className="voice-question" lang={language}>
      <p className="info">{supported ? t.notice : t.unsupported}</p>
      {supported && (
        <div className="recall-actions">
          {phase === "idle" && (
            <button type="button" disabled={disabled} onClick={start}>
              <Mic />
              {t.record}
            </button>
          )}
          {phase === "recording" && (
            <button type="button" onClick={() => recorder.current?.stop()}>
              {t.stop}
            </button>
          )}
          {phase === "ready" && (
            <button type="button" className="primary" onClick={send}>
              {t.send}
            </button>
          )}
          {phase !== "idle" && (
            <button type="button" onClick={discard}>
              {phase === "ready" ? t.discard : t.cancel}
            </button>
          )}
        </div>
      )}
      <p role="status" aria-live="polite" className="info">
        {
          {
            idle: notice,
            permission: t.permission,
            recording: t.stop,
            preparing: t.preparing,
            ready: t.ready,
            sending: t.sending,
          }[phase]
        }
      </p>
    </div>
  );
}
