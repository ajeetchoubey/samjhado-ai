import { SarvamAIClient } from "sarvamai";
import type { RequestHandler } from "express";
import { z } from "zod";
import { localJson } from "./explain.ts";

const passage = z.object({
  text: z.string().trim().min(1).max(900),
  language: z.enum(["en", "hi"]),
});
async function synthesize({ text, language }: z.infer<typeof passage>) {
  const client = new SarvamAIClient({
    apiSubscriptionKey: process.env.SARVAM_API_KEY!.trim(),
  });
  const result = await client.textToSpeech.convert(
    {
      text,
      language_code: language === "hi" ? "hi-IN" : "en-IN",
      model: "bulbul:v3",
      speaker: "shubh",
      output_audio_codec: "mp3",
    },
    { maxRetries: 0, timeoutInSeconds: 30 },
  );
  const audio = Buffer.from(result.audios?.[0] ?? "", "base64");
  if (!audio.length || audio.length > 2_000_000) throw Error("Invalid audio");
  return audio;
}

export function speechRoute(run = synthesize): RequestHandler {
  const cache = new Map<string, Promise<Buffer>>();
  let remaining = 10;
  return async (req, res) => {
    if (!localJson(req)) return void res.sendStatus(403);
    const input = passage.safeParse(req.body);
    if (!input.success) return void res.sendStatus(400);
    const key = JSON.stringify(input.data);
    let task = cache.get(key);
    if (!task) {
      if (!remaining) return void res.sendStatus(429);
      if (!process.env.SARVAM_API_KEY?.trim()) return void res.sendStatus(503);
      remaining--;
      task = run(input.data);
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
