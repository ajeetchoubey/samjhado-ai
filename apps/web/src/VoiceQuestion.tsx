import { translate, languageName } from "./locale";
import type { Language } from "../../shared/languages.ts";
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
  mr: {
    notice:
      "१५ सेकंदांपर्यंत प्रश्न रेकॉर्ड करा. रेकॉर्डिंग पाठवल्यावरच आवाज Sarvam कडे जाईल आणि क्रेडिट खर्च होतील. खाजगी माहिती बोलू नका.",
    record: "प्रश्न रेकॉर्ड करा",
    permission: "मायक्रोफोनच्या परवानगीची प्रतीक्षा…",
    stop: "रेकॉर्डिंग थांबवा",
    preparing: "रेकॉर्डिंग तयार होत आहे…",
    ready: "रेकॉर्डिंग तयार आहे. लेखी प्रश्नासाठी पाठवा किंवा हटवा.",
    send: "रेकॉर्डिंग पाठवा",
    discard: "हटवा",
    cancel: "रद्द करा",
    sending: "आवाजाचे शब्दांत रूपांतर होत आहे…",
    review: "शोध बॉक्समध्ये प्रश्न वाचून दुरुस्त करा, नंतर शोधा दाबा.",
    unavailable: "मायक्रोफोन किंवा रेकॉर्डिंग उपलब्ध नाही. प्रश्न लिहू शकता.",
    failed: "रेकॉर्डिंगचे शब्दांत रूपांतर झाले नाही. प्रश्न लिहा किंवा पुन्हा रेकॉर्ड करा.",
    unsupported: "या ब्राउझरमध्ये आवाजाने शोध उपलब्ध नाही. प्रश्न लिहू शकता.",
  },
  bn: {
    notice:
      "১৫ সেকেন্ড পর্যন্ত প্রশ্ন রেকর্ড করুন। শুধু রেকর্ডিং পাঠালে আপনার কণ্ঠ Sarvam-এ যাবে এবং ক্রেডিট খরচ হবে। ব্যক্তিগত তথ্য বলবেন না।",
    record: "প্রশ্ন রেকর্ড করুন",
    permission: "মাইক্রোফোনের অনুমতির অপেক্ষায়…",
    stop: "রেকর্ডিং থামান",
    preparing: "রেকর্ডিং তৈরি হচ্ছে…",
    ready: "রেকর্ডিং প্রস্তুত। লিখিত প্রশ্ন পেতে পাঠান অথবা মুছে ফেলুন।",
    send: "রেকর্ডিং পাঠান",
    discard: "মুছে ফেলুন",
    cancel: "বাতিল করুন",
    sending: "কণ্ঠকে লেখায় রূপান্তর করা হচ্ছে…",
    review: "সার্চ বক্সে লেখাটি পড়ে সংশোধন করুন, তারপর খুঁজে দেখুন চাপুন।",
    unavailable: "মাইক্রোফোন বা রেকর্ডিং উপলব্ধ নয়। প্রশ্ন লিখতে পারেন।",
    failed: "রেকর্ডিংকে লেখায় রূপান্তর করা যায়নি। প্রশ্ন লিখুন বা আবার রেকর্ড করুন।",
    unsupported: "এই ব্রাউজারে কণ্ঠে খোঁজা যায় না। প্রশ্ন লিখতে পারেন।",
  },
};

export function VoiceQuestion({
  language,
  uiLanguage = language,
  disabled,
  onTranscript,
}: {
  language: Language;
  uiLanguage?: Language;
  disabled: boolean;
  onTranscript: (text: string) => void;
}) {
  const t = copy[uiLanguage];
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
    <div className="voice-question" lang={uiLanguage}>
      <p className="info">
        {translate(uiLanguage, "questionLanguage", {
          language: languageName(uiLanguage, language),
        })}
      </p>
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
