import { takeAttempt, budgetProblem } from "./apps/api/src/budget.ts";
import { loadEnvFile } from "node:process";
import { SarvamAIClient } from "sarvamai";

loadEnvFile(new URL("./.env", import.meta.url));
const apiSubscriptionKey = process.env.SARVAM_API_KEY?.trim();
if (!apiSubscriptionKey) throw new Error("Set SARVAM_API_KEY in .env first.");

const decision = takeAttempt("explain");
if (decision !== "ok") throw new Error(budgetProblem(decision).error);
const client = new SarvamAIClient({ apiSubscriptionKey });
try {
  const reply = await client.chat.completions(
    {
      model: "sarvam-105b-conversations",
      max_tokens: 128,
      messages: [
        {
          role: "user",
          content: "Welcome me to SamjhaDo AI in one short sentence.",
        },
      ],
    },
    { maxRetries: 0, timeoutInSeconds: 45 },
  );
  console.log(reply.choices[0].message.content);
} catch {
  console.error("Sarvam chat request failed.");
  process.exitCode = 1;
}
