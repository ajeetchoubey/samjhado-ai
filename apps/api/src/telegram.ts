import {
  isLanguage,
  languages,
  type Language,
} from "../../shared/languages.ts";
import { validate } from "./explain.ts";
import { takeAttempt, type Take } from "./budget.ts";
import { botCopy } from "./telegram-copy.ts";

export type TelegramTransport = {
  updates(
    offset: number,
    timeout: number,
    signal?: AbortSignal,
  ): Promise<unknown[]>;
  send(chat: number, text: string): Promise<void>;
};
type Input = Parameters<typeof validate>[0];
type Audience = Input["audience"];
type Update = {
  update_id: number;
  message?: {
    date: number;
    chat?: { id: number; type: string };
    from?: { id: number; is_bot: boolean };
    text?: unknown;
    [key: string]: unknown;
  };
};
const TTL = 10 * 60 * 1000;
const MAX_TEXT = 3000;
const MAX_PASSAGE = 800;
const MAX_MESSAGE = 3500;
const audienceLabel: Record<Language, Record<Audience, string>> = {
  en: { family: "Family", student: "Student", general: "General reader" },
  hi: { family: "परिवार", student: "विद्यार्थी", general: "सामान्य पाठक" },
  mr: { family: "कुटुंब", student: "विद्यार्थी", general: "सर्वसाधारण वाचक" },
  bn: { family: "পরিবার", student: "শিক্ষার্থী", general: "সাধারণ পাঠক" },
};

export function splitNotice(text: string): string[] | null {
  if (text.length > MAX_TEXT) return null;
  const words = text.trim().split(/\s+/u).filter(Boolean);
  if (!words.length || words.some((word) => word.length > MAX_PASSAGE))
    return null;
  const parts: string[] = [];
  let current = "";
  for (const word of words) {
    if (current && current.length + 1 + word.length > MAX_PASSAGE) {
      parts.push(current);
      current = "";
    }
    current = (current + " " + word).trim();
  }
  if (current) parts.push(current);
  return parts.length <= 16 ? parts : null;
}

export function createTelegramBot({
  allowedChat,
  send,
  explain,
  reserve = takeAttempt,
  enabled = () => !!process.env.SARVAM_API_KEY?.trim(),
  now = Date.now,
}: {
  allowedChat: number;
  send: TelegramTransport["send"];
  explain: (input: Input) => Promise<unknown>;
  reserve?: Take;
  enabled?: () => boolean;
  now?: () => number;
}) {
  if (!Number.isSafeInteger(allowedChat) || allowedChat <= 0)
    throw Error("A valid private chat allowlist is required.");
  let language: Language = "en",
    audience: Audience = "family",
    remaining = 5,
    lastID = -1;
  let pending: { passages: string[]; expires: number } | null = null;
  let expiry: ReturnType<typeof setTimeout> | undefined;
  let closed = false;
  let queue = Promise.resolve();
  const copy = () => botCopy[language];
  const publish = (text: string) => send(allowedChat, text);
  function clear() {
    pending = null;
    if (expiry) clearTimeout(expiry);
    expiry = undefined;
  }
  function getPending() {
    if (pending && pending.expires <= now()) clear();
    return pending;
  }
  async function publishParts(parts: string[], heading: string, footer = "") {
    let buffer = heading;
    for (const [i, part] of parts.entries()) {
      const row = "\n\n" + String(i + 1).padStart(2, "0") + ". " + part;
      if (buffer.length + row.length > MAX_MESSAGE) {
        await publish(buffer);
        buffer = "";
      }
      buffer += row;
    }
    if (footer) {
      const end = "\n\n" + footer;
      if (buffer.length + end.length > MAX_MESSAGE) {
        await publish(buffer.trim());
        buffer = footer;
      } else buffer += end;
    }
    if (buffer.trim()) await publish(buffer.trim());
  }
  async function review(passages: string[]) {
    clear();
    const c = copy();
    // A pending attempt is created only after the entire review and approval instruction were sent.
    await publishParts(
      passages,
      c.review +
        "\n" +
        languages[language].label +
        " · " +
        audienceLabel[language][audience] +
        "\n" +
        c.source,
      c.ready,
    );
    if (closed) return;
    const current = { passages: [...passages], expires: now() + TTL };
    pending = current;
    expiry = setTimeout(() => {
      if (pending === current) clear();
    }, TTL);
    expiry.unref();
  }
  async function processUpdate(raw: unknown) {
    if (closed || !raw || typeof raw !== "object") return;
    const update = raw as Update;
    const message = update.message;
    if (!Number.isSafeInteger(update.update_id) || update.update_id <= lastID)
      return;
    lastID = update.update_id;
    if (
      !message ||
      message.chat?.type !== "private" ||
      message.chat.id !== allowedChat ||
      message.from?.id !== allowedChat ||
      message.from.is_bot !== false
    )
      return;
    if (
      !Number.isSafeInteger(message.date) ||
      message.date * 1000 < now() - TTL ||
      message.date * 1000 > now() + 60000
    )
      return;
    getPending();
    if (
      typeof message.text !== "string" ||
      [
        "document",
        "photo",
        "audio",
        "voice",
        "video",
        "animation",
        "sticker",
        "video_note",
      ].some((key) => message[key] !== undefined)
    ) {
      clear();
      await publish(copy().files);
      return;
    }
    if (message.text.length > MAX_TEXT) {
      clear();
      await publish(copy().long);
      return;
    }
    const text = message.text.trim();
    const forwarded = [
      "forward_origin",
      "forward_date",
      "forward_from",
      "forward_from_chat",
      "forward_sender_name",
      "is_automatic_forward",
    ].some((key) => message[key] !== undefined);
    // Forwarded command-looking text is a notice, never user approval.
    if (text.startsWith("/") && !forwarded) {
      const match = text.match(/^\/(\w+)(?:@[A-Za-z0-9_]+)?(?:\s+([^\s]+))?$/u);
      const cmd = match?.[1]?.toLowerCase(),
        arg = match?.[2]?.toLowerCase();
      if (cmd === "start" || cmd === "help" || !cmd) {
        if (cmd === "start") clear();
        const c = copy();
        await publish(c.intro + "\n\n" + c.help + "\n\n" + c.privacy);
        return;
      }
      if (cmd === "cancel") {
        clear();
        await publish(copy().cancelled);
        return;
      }
      if (cmd === "language") {
        if (!isLanguage(arg)) {
          await publish(copy().language);
          return;
        }
        language = arg;
        const current = getPending();
        if (current) await review(current.passages);
        else
          await publish(
            copy().intro + "\n" + copy().help + "\n\n" + copy().privacy,
          );
        return;
      }
      if (cmd === "audience") {
        if (arg !== "family" && arg !== "student" && arg !== "general") {
          await publish(copy().audience);
          return;
        }
        audience = arg;
        const current = getPending();
        if (current) await review(current.passages);
        else
          await publish(
            copy().intro +
              "\n" +
              copy().audience +
              "\n" +
              audienceLabel[language][audience],
          );
        return;
      }
      if (cmd === "source") {
        const current = getPending();
        if (current) await review(current.passages);
        else await publish(copy().none);
        return;
      }
      if (cmd !== "explain" || arg) {
        await publish(copy().help);
        return;
      }
      const current = getPending();
      if (!current) {
        await publish(copy().none);
        return;
      }
      // Consume one review even when the request fails: duplicates/rapid repeats never resend.
      clear();
      if (!enabled()) {
        await publish(copy().keyMissing);
        return;
      }
      if (!remaining) {
        await publish(copy().limit);
        return;
      }
      const decision = reserve("explain");
      if (decision !== "ok") {
        await publish(decision === "limit" ? copy().limit : copy().ledger);
        return;
      }
      remaining--;
      const input = { language, audience, passages: current.passages };
      const c = copy();
      await publish(c.running);
      if (closed) return;
      let speech: string[] | null;
      try {
        speech = validate(input, await explain(input));
      } catch {
        await publish(c.failed);
        return;
      }
      if (closed) return;
      if (!speech) {
        await publish(c.withheld);
        return;
      }
      await publishParts(speech, c.result);
      return;
    }
    // Accept only text/forwarded text; never fetch links or file IDs.
    const passages = splitNotice(text);
    if (!passages) {
      clear();
      await publish(copy().long);
      return;
    }
    await review(passages);
  }
  return {
    handle(update: unknown) {
      const work = queue.then(() => processUpdate(update));
      queue = work.catch(() => {});
      return work;
    },
    close() {
      closed = true;
      clear();
    },
  };
}
