import { languageIds, languages } from "../../shared/languages.ts";
import { takeAttempt, budgetProblem, type Take } from "./budget.ts";
import { SarvamAIClient } from "sarvamai";
import type { RequestHandler } from "express";
import { z } from "zod";
import { localJson } from "./explain.ts";

const passage = z.object({
  text: z.string().trim().min(1).max(900),
  language: z.enum(languageIds),
});
export function speechRequest({ text, language }: z.infer<typeof passage>) {
  const model = process.env.SAMJHADO_TTS_MODEL?.trim() || "bulbul:v4-flash";
  if (model !== "bulbul:v4-flash" && model !== "bulbul:v3")
    throw Error(
      "Invalid SAMJHADO_TTS_MODEL; use bulbul:v4-flash or bulbul:v3.",
    );
  return {
    text,
    language_code: languages[language].code,
    model,
    speaker:
      model === "bulbul:v3"
        ? languages[language].speaker
        : languages[language].speakerV4,
    output_audio_codec: "mp3",
  } as const;
}
async function synthesize(input: z.infer<typeof passage>) {
  const client = new SarvamAIClient({
    apiSubscriptionKey: process.env.SARVAM_API_KEY!.trim(),
  });
  const result = await client.textToSpeech.convert(speechRequest(input), {
    maxRetries: 0,
    timeoutInSeconds: 30,
  });
  const audio = Buffer.from(result.audios?.[0] ?? "", "base64");
  if (!audio.length || audio.length > 2_000_000) throw Error("Invalid audio");
  return audio;
}

export function speechRoute(
  run = synthesize,
  reserve: Take = takeAttempt,
): RequestHandler {
  const cache = new Map<string, Promise<Buffer>>();
  return async (req, res) => {
    if (!localJson(req)) return void res.sendStatus(403);
    const input = passage.safeParse(req.body);
    if (!input.success) return void res.sendStatus(400);
    const key = JSON.stringify(input.data);
    let task = cache.get(key);
    if (!task) {
      if (!process.env.SARVAM_API_KEY?.trim()) return void res.sendStatus(503);
      const decision = reserve("speech");
      if (decision !== "ok") {
        const problem = budgetProblem(decision);
        return void res.status(problem.status).json({ error: problem.error });
      }
      task = Promise.resolve().then(() => run(input.data));
      cache.set(key, task);
    }
    try {
      res.type("audio/mpeg").send(await task);
    } catch {
      cache.delete(key);
      res.sendStatus(502);
    }
  };
}
