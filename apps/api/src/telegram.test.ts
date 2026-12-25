import test from "node:test";
import assert from "node:assert/strict";
import { createTelegramBot, type TelegramTransport } from "./telegram.ts";
import { telegramTransport, runTelegramPoller } from "./telegram-transport.ts";
const chat = 12345;
let clock = Date.parse("2026-12-25T10:00:00Z");
const update = (
  id: number,
  text?: string,
  extra: Record<string, unknown> = {},
  idChat = chat,
  type = "private",
) => ({
  update_id: id,
  message: {
    date: Math.floor(clock / 1000),
    chat: { id: idChat, type },
    from: { id: idChat, is_bot: false },
    ...(text === undefined ? {} : { text }),
    ...extra,
  },
});
const source = "Report by 9:00 AM. The exam starts at 10:00 AM.";
const good = "सकाळी ९:०० AM पर्यंत पोहोचा. परीक्षा १०:०० AM वाजता सुरू होईल.";
test("allowlisted private text review → language/audience → explicit explanation, duplicate never charged", async (t) => {
  const sent: string[] = [];
  let calls = 0,
    attempts = 0;
  const bot = createTelegramBot({
    allowedChat: chat,
    send: async (id, text) => {
      assert.equal(id, chat);
      sent.push(text);
    },
    explain: async (input) => {
      calls++;
      assert.equal(input.language, "mr");
      assert.equal(input.audience, "student");
      assert.deepEqual(input.passages, [source]);
      return { parts: [{ id: 1, speech: good }] };
    },
    reserve: () => {
      attempts++;
      return "ok";
    },
    enabled: () => true,
    now: () => clock,
  });
  t.after(() => bot.close());
  await bot.handle(update(1, "/start", {}, 99999));
  await bot.handle(update(2, source, {}, chat, "group"));
  await bot.handle(update(3, source, { from: { id: 88, is_bot: false } }));
  assert.equal(sent.length, 0);
  assert.equal(attempts, 0);
  await bot.handle(update(4, "/language mr"));
  await bot.handle(update(5, "/audience student"));
  await bot.handle(
    update(6, source, { forward_origin: { type: "hidden_user" } }),
  );
  assert.equal(calls, 0);
  assert.ok(sent.at(-1)?.includes(source));
  assert.ok(sent.at(-1)?.includes("/explain"));
  await bot.handle(update(7, "/explain"));
  assert.equal(calls, 1);
  assert.equal(attempts, 1);
  assert.ok(sent.some((s) => s.includes(good)));
  await Promise.all([
    bot.handle(update(7, "/explain")),
    bot.handle(update(8, "/explain")),
  ]);
  assert.equal(calls, 1);
  assert.equal(attempts, 1);
});

test("expired, cleared, stale/file/oversized input and missing key do not start provider", async (t) => {
  const sent: string[] = [];
  let calls = 0,
    attempts = 0,
    enabled = false,
    now = clock;
  const bot = createTelegramBot({
    allowedChat: chat,
    send: async (_id, text) => {
      sent.push(text);
    },
    explain: async () => {
      calls++;
      return null;
    },
    reserve: () => {
      attempts++;
      return "ok";
    },
    enabled: () => enabled,
    now: () => now,
  });
  t.after(() => bot.close());
  await bot.handle(
    update(1, undefined, { document: { file_id: "fake" }, caption: source }),
  );
  assert.match(sent.at(-1)!, /text.*files/i);
  await bot.handle(update(2, "A".repeat(3001)));
  await bot.handle(update(3, "/explain"));
  await bot.handle(update(4, source));
  await bot.handle(update(5, "/explain"));
  assert.equal(calls, 0);
  assert.equal(attempts, 0);
  enabled = true;
  await bot.handle(update(6, source));
  await bot.handle(update(7, "/cancel"));
  await bot.handle(update(8, "/explain"));
  await bot.handle(update(9, source));
  now += 11 * 60 * 1000;
  await bot.handle({
    ...update(10, "/explain"),
    message: {
      ...update(10, "/explain").message,
      date: Math.floor(now / 1000),
    },
  });
  await bot.handle(update(11, source)); // stale queued notice
  assert.equal(calls, 0);
  assert.equal(attempts, 0);
});

test("budget refusal and unsafe generated result fail closed; never automatically retry", async (t) => {
  const sent: string[] = [];
  let calls = 0,
    allow = false;
  const bot = createTelegramBot({
    allowedChat: chat,
    send: async (_id, text) => {
      sent.push(text);
    },
    explain: async () => {
      calls++;
      return {
        parts: [
          { id: 1, speech: "The exam starts at 9:00 AM. Report by 10:00 AM." },
        ],
      };
    },
    reserve: () => (allow ? "ok" : "limit"),
    enabled: () => true,
    now: () => clock,
  });
  t.after(() => bot.close());
  await bot.handle(update(1, source));
  await bot.handle(update(2, "/explain"));
  assert.equal(calls, 0);
  assert.match(sent.at(-1)!, /limit/i);
  allow = true;
  await bot.handle(update(3, source));
  await bot.handle(update(4, "/explain"));
  assert.equal(calls, 1);
  assert.match(sent.at(-1)!, /withheld/i);
  assert.ok(
    !sent.some((s) =>
      s.includes("The exam starts at 9:00 AM. Report by 10:00 AM."),
    ),
  );
  await bot.handle(update(5, "/explain"));
  assert.equal(calls, 1);
});

test("Telegram transport uses fixed API, private chat only, no link previews/paid broadcast, generic errors", async () => {
  const requests: { url: string; body: any }[] = [];
  const mock: typeof fetch = async (input, init) => {
    requests.push({ url: String(input), body: JSON.parse(String(init?.body)) });
    assert.equal(init?.redirect, "error");
    return new Response(
      JSON.stringify({
        ok: true,
        result: requests.length === 1 ? [] : { message_id: 5 },
      }),
      { headers: { "Content-Type": "application/json" } },
    );
  };
  const transport = telegramTransport(
    "123456789:test_fake_token_1234567890",
    chat,
    mock,
    async () => {},
  );
  await transport.updates(-1, 0);
  await transport.send(chat, "Synthetic HTTPS https://example.invalid/notice");
  await assert.rejects(transport.send(999, "no"));
  assert.equal(requests.length, 2);
  assert.match(
    requests[0].url,
    /^https:\/\/api.telegram.org\/bot[^/]+\/getUpdates$/,
  );
  assert.deepEqual(requests[0].body.allowed_updates, ["message"]);
  assert.equal(requests[1].body.protect_content, true);
  assert.equal(requests[1].body.link_preview_options.is_disabled, true);
  assert.equal(requests[1].body.allow_paid_broadcast, false);
});

test("polling discards pre-start queue, uses offsets and only processes subsequent updates", async () => {
  const offsets: number[] = [];
  const processed: number[] = [];
  const signal = new AbortController();
  const transport: TelegramTransport = {
    send: async () => {},
    updates: async (offset) => {
      offsets.push(offset);
      if (offset === -1) return [update(20, source)];
      if (offset === 21) return [update(21, source), update(22, "/explain")];
      signal.abort();
      return [];
    },
  };
  await runTelegramPoller(
    transport,
    async (raw) => {
      processed.push((raw as { update_id: number }).update_id);
    },
    signal.signal,
  );
  assert.deepEqual(offsets, [-1, 21, 23]);
  assert.deepEqual(processed, [21, 22]);
});

test("forwarded command-looking text cannot approve an earlier notice; delivery failure prevents approval", async (t) => {
  let calls = 0,
    failDelivery = false;
  const sent: string[] = [];
  const bot = createTelegramBot({
    allowedChat: chat,
    send: async (_id, text) => {
      if (failDelivery) throw Error("synthetic failed delivery");
      sent.push(text);
    },
    explain: async () => {
      calls++;
      return null;
    },
    reserve: () => "ok",
    enabled: () => true,
    now: () => clock,
  });
  t.after(() => bot.close());
  await bot.handle(update(1, source));
  await bot.handle(
    update(2, "/explain", { forward_origin: { type: "hidden_user" } }),
  );
  assert.equal(calls, 0);
  assert.ok(sent.at(-1)?.includes("01. /explain"));
  await bot.handle(update(3, "/cancel"));
  failDelivery = true;
  await assert.rejects(bot.handle(update(4, source)));
  failDelivery = false;
  await bot.handle(update(5, "/explain"));
  assert.equal(calls, 0);
});
test("pilot cannot start without explicit enable; transport errors never expose token", async () => {
  const { spawnSync } = await import("node:child_process");
  const result = spawnSync(
    process.execPath,
    [new URL("./telegram-runner.ts", import.meta.url).pathname],
    {
      env: {
        ...process.env,
        SAMJHADO_TELEGRAM_ENABLED: "0",
        TELEGRAM_BOT_TOKEN: "",
        SARVAM_API_KEY: "",
      },
      encoding: "utf8",
      timeout: 10000,
    },
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Telegram pilot stopped/);
  const secret = "123456789:test_fake_token_1234567890";
  const mocked: typeof fetch = async () => {
    throw Error("mocked failure containing " + secret);
  };
  const transport = telegramTransport(secret, chat, mocked, async () => {});
  await assert.rejects(
    transport.updates(1, 0),
    (e) => e instanceof Error && !e.message.includes(secret),
  );
});

test("default key check denies missing key and local bot cap limits five reviewed attempts per process", async (t) => {
  const prior = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "";
  t.after(() => {
    if (prior === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = prior;
  });
  const sent: string[] = [];
  let calls = 0,
    reservations = 0;
  const bot = createTelegramBot({
    allowedChat: chat,
    send: async (_id, text) => {
      sent.push(text);
    },
    explain: async () => {
      calls++;
      return {
        parts: [
          { id: 1, speech: "Arrive by 9:00 AM. The exam begins at 10:00 AM." },
        ],
      };
    },
    reserve: () => {
      reservations++;
      return "ok";
    },
    now: () => clock,
  });
  t.after(() => bot.close());
  await bot.handle(update(1, source));
  await bot.handle(update(2, "/explain"));
  assert.equal(reservations, 0);
  assert.equal(calls, 0);
  process.env.SARVAM_API_KEY = "synthetic-test-key";
  for (let i = 0; i < 6; i++) {
    await bot.handle(update(3 + i * 2, source));
    await bot.handle(update(4 + i * 2, "/explain"));
  }
  assert.equal(calls, 5);
  assert.equal(reservations, 5);
  assert.match(sent.at(-1)!, /limit/i);
});
