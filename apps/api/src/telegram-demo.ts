// A local reviewable transcript, not a connected Telegram bot or live model demonstration.
import { createTelegramBot } from "./telegram.ts";
import { memoryBudget } from "./budget.ts";
const argv = process.argv.slice(2);
if (argv.length)
  throw Error("This dry run accepts no user data or credentials.");
const chat = 12345,
  now = Date.now();
const bot = createTelegramBot({
  allowedChat: chat,
  send: async (_chat, text) => console.log("\n[MOCK BOT] " + text),
  enabled: () => true,
  reserve: memoryBudget(),
  explain: async () => ({
    parts: [
      { id: 1, speech: "सुबह ९:०० AM तक पहुँचें। परीक्षा १०:०० AM पर शुरू होगी।" },
    ],
  }),
  now: () => now,
});
console.log(
  "SIMULATION ONLY · synthetic source, mocked Telegram delivery and mocked Sarvam reply; no network requests.",
);
try {
  for (const [i, text] of [
    "/start",
    "/language hi",
    "/audience family",
    "Report by 9:00 AM. The exam starts at 10:00 AM.",
    "/explain",
    "/cancel",
  ].entries()) {
    console.log("\n[SYNTHETIC CHAT] " + text);
    await bot.handle({
      update_id: i + 1,
      message: {
        date: Math.floor(now / 1000),
        chat: { id: chat, type: "private" },
        from: { id: chat, is_bot: false },
        text,
      },
    });
  }
} finally {
  bot.close();
}
