import type { TelegramTransport } from "./telegram.ts";

const delay = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));
function updateID(raw: unknown) {
  if (!raw || typeof raw !== "object") throw Error("Invalid Telegram update.");
  const id = (raw as { update_id?: unknown }).update_id;
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id < 0)
    throw Error("Invalid Telegram update.");
  return id;
}
export function telegramTransport(
  token: string,
  allowedChat: number,
  fetcher: typeof fetch = fetch,
  pause: (ms: number) => Promise<void> = delay,
): TelegramTransport {
  if (
    !/^\d+:[A-Za-z0-9_-]{16,}$/.test(token) ||
    !Number.isSafeInteger(allowedChat) ||
    allowedChat <= 0
  )
    throw Error("Invalid Telegram bot configuration.");
  let sent = false;
  async function call(
    method: "getUpdates" | "sendMessage",
    body: object,
    signal?: AbortSignal,
  ) {
    try {
      const timeout = AbortSignal.timeout(35000);
      const response = await fetcher(
        "https://api.telegram.org/bot" + token + "/" + method,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          redirect: "error",
          signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        },
      );
      if (!response.ok) throw Error();
      const raw = await response.text();
      if (raw.length > 1_000_000) throw Error();
      const result = JSON.parse(raw);
      if (!result || result.ok !== true || !("result" in result)) throw Error();
      return result.result;
    } catch {
      // Do not print provider errors, URLs, tokens, or inbound/outbound chat content.
      throw Error(
        "Telegram request unsuccessful. Check local configuration and connectivity.",
      );
    }
  }
  return {
    async updates(offset, timeout, signal) {
      const result = await call(
        "getUpdates",
        {
          offset,
          timeout,
          limit: offset === -1 ? 1 : 10,
          allowed_updates: ["message"],
        },
        signal,
      );
      if (!Array.isArray(result) || result.length > 10)
        throw Error("Invalid Telegram update batch.");
      return result;
    },
    async send(chat, text) {
      if (
        chat !== allowedChat ||
        typeof text !== "string" ||
        !text.trim() ||
        text.length > 3500
      )
        throw Error("Unsafe Telegram destination or size.");
      if (sent) await pause(1100);
      sent = true;
      await call("sendMessage", {
        chat_id: chat,
        text,
        protect_content: true,
        link_preview_options: { is_disabled: true },
        allow_paid_broadcast: false,
      });
    },
  };
}

export async function runTelegramPoller(
  transport: TelegramTransport,
  handle: (update: unknown) => Promise<void>,
  signal: AbortSignal,
) {
  if (signal.aborted) return;
  // Drop queued/pre-start updates deliberately; old confirmations must not execute after a restart.
  const initial = await transport.updates(-1, 0, signal);
  let offset = initial.length ? Math.max(...initial.map(updateID)) + 1 : 0;
  while (!signal.aborted) {
    const batch = await transport.updates(offset, 20, signal);
    for (const update of batch
      .slice()
      .sort((a, b) => updateID(a) - updateID(b))) {
      if (signal.aborted) return;
      const id = updateID(update);
      if (id < offset) continue;
      await handle(update);
      offset = id + 1;
    }
  }
}
