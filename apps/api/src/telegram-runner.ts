import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { createTelegramBot } from "./telegram.ts";
import { telegramTransport, runTelegramPoller } from "./telegram-transport.ts";
import { generate } from "./explain.ts";

async function main() {
  const env = new URL("../../../.env", import.meta.url);
  if (existsSync(env)) loadEnvFile(env);
  if (process.env.SAMJHADO_TELEGRAM_ENABLED !== "1")
    throw Error("Telegram pilot is not enabled.");
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? "";
  const raw = process.env.SAMJHADO_TELEGRAM_CHAT_ID ?? "";
  const chat = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(chat) || chat <= 0)
    throw Error("Configure an allowlisted private chat ID.");
  const transport = telegramTransport(token, chat);
  const bot = createTelegramBot({
    allowedChat: chat,
    send: transport.send,
    explain: generate,
  });
  const controller = new AbortController();
  const shutdown = () => {
    controller.abort();
    bot.close();
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
  console.log(
    "SamjhaDo Telegram text pilot starting (one private allowlisted chat).",
  );
  try {
    await runTelegramPoller(transport, bot.handle, controller.signal);
  } catch (e) {
    if (!controller.signal.aborted) throw e;
  } finally {
    bot.close();
    process.removeListener("SIGINT", shutdown);
    process.removeListener("SIGTERM", shutdown);
  }
}
main().catch(() => {
  console.error(
    "Telegram pilot stopped. Verify the explicit enable flag, private chat allowlist, token, connectivity and that no webhook or other poller is active.",
  );
  process.exitCode = 1;
});
