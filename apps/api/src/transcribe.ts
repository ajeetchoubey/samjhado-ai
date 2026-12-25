import {
  isLanguage,
  languages,
  type Language,
} from "../../shared/languages.ts";
import { takeAttempt, budgetProblem, type Take } from "./budget.ts";
import express from "express";
import { SarvamAIClient } from "sarvamai";

const RATE = 16000;
const MAX_BYTES = 44 + RATE * 2 * 15;
type Run = (audio: Buffer, language: Language) => Promise<unknown>;

export function validWav(b: unknown): b is Buffer {
  // Accept our canonical PCM mono 16-bit WAV only. Validate actual payload duration, not claimed metadata.
  if (
    !Buffer.isBuffer(b) ||
    b.length > MAX_BYTES ||
    b.length < 44 + (RATE * 2) / 4
  )
    return false;
  const size = b.length - 44;
  return (
    size % 2 === 0 &&
    b.toString("ascii", 0, 4) === "RIFF" &&
    b.readUInt32LE(4) === b.length - 8 &&
    b.toString("ascii", 8, 16) === "WAVEfmt " &&
    b.readUInt32LE(16) === 16 &&
    b.readUInt16LE(20) === 1 &&
    b.readUInt16LE(22) === 1 &&
    b.readUInt32LE(24) === RATE &&
    b.readUInt32LE(28) === RATE * 2 &&
    b.readUInt16LE(32) === 2 &&
    b.readUInt16LE(34) === 16 &&
    b.toString("ascii", 36, 40) === "data" &&
    b.readUInt32LE(40) === size
  );
}

export function transcriptionRequest(audio: Buffer, language: Language) {
  return {
    file: new File([new Uint8Array(audio)], "question.wav", {
      type: "audio/wav",
    }),
    model: "saaras:v4",
    mode: "transcribe",
    language_code: languages[language].code,
  } as const;
}
const generate: Run = async (audio, language) => {
  const client = new SarvamAIClient({
    apiSubscriptionKey: process.env.SARVAM_API_KEY!.trim(),
  });
  const result = await client.speechToText.transcribe(
    transcriptionRequest(audio, language),
    { maxRetries: 0, timeoutInSeconds: 30 },
  );
  return result.transcript;
};

export function transcriptionRoute(
  run: Run = generate,
  enabled = () => !!process.env.SARVAM_API_KEY?.trim(),
  reserve: Take = takeAttempt,
): express.Router {
  let active = false;
  const route = express.Router();
  route.post(
    "/",
    (req, res, next) => {
      const origin = req.get("origin");
      const local = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
        req.socket.remoteAddress ?? "",
      );
      if (
        !local ||
        (origin && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
      )
        return void res.sendStatus(403);
      if (!req.is("audio/wav")) return void res.sendStatus(415);
      next();
    },
    express.raw({ type: "audio/wav", limit: MAX_BYTES, inflate: false }),
    async (req, res) => {
      const language = req.query.language;
      if (!isLanguage(language) || !validWav(req.body))
        return void res
          .status(400)
          .json({ error: "Record 0.25 to 15 seconds of audio." });
      if (!enabled())
        return void res.status(503).json({
          error:
            "Voice search needs SARVAM_API_KEY. You can type your question instead.",
        });
      if (active)
        return void res.status(429).json({
          error: "A recording is already processing. You can still type.",
        });
      const decision = reserve("transcribe");
      if (decision !== "ok") {
        const problem = budgetProblem(decision);
        return void res.status(problem.status).json({ error: problem.error });
      }
      active = true;
      // No recording or transcript persistence, no retries, and no document content sent to Sarvam.
      try {
        const result = await run(req.body, language);
        if (
          typeof result !== "string" ||
          !result.trim() ||
          result.trim().length > 350
        )
          return void res.status(422).json({
            error:
              "No short transcript returned. Try typing or record a shorter question.",
          });
        res.json({ transcript: result.trim() });
      } catch {
        res.status(502).json({
          error:
            "Transcription unavailable. Your recording was not saved by this app. You can type instead.",
        });
      } finally {
        active = false;
      }
    },
  );
  route.use(((error, _req, res, _next) => {
    res
      .status(error.status === 413 ? 413 : 400)
      .json({ error: "The recording is too large or not supported." });
  }) as express.ErrorRequestHandler);
  return route;
}
