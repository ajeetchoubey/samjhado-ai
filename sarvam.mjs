import { loadEnvFile } from "node:process";
import { SarvamAIClient } from "sarvamai";

loadEnvFile(new URL("./.env", import.meta.url));
const apiSubscriptionKey = process.env.SARVAM_API_KEY?.trim();
if (!apiSubscriptionKey) throw new Error("Set SARVAM_API_KEY in .env first.");

const client = new SarvamAIClient({ apiSubscriptionKey });
try {
  const reply = await client.chat.completions({
    model: "sarvam-105b-conversations",
    messages: [{ role: "user", content: "Welcome me to SamjhaDo AI in one short sentence." }],
  }, { maxRetries: 0 });
  console.log(reply.choices[0].message.content);
} catch {
  console.error("Sarvam chat request failed.");
  process.exitCode = 1;
}
