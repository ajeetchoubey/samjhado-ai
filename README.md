# SamjhaDo AI

Turn a short notice into a multilingual reading experience with source-linked explanations. This is a local development prototype for the Sarvam Year-End Hackathon.

## Run on Node 24

From the repository root, use `npm ci`, then `npm run dev`. Open the local Vite URL. Run `npm run check` for tests, type checks and the production build. After a build, `npm start` serves the app on http://127.0.0.1:3000.

For live explanations, set SARVAM_API_KEY in the ignored root .env file and restart the API. Never put this key in a Vite variable or Git. No Sarvam call happens on startup, file import, source editing or sample playback. The independent sarvam.mjs script can make one live call if run manually; it reserves an explanation attempt from the same ledger first.

## Try a notice

1. Open a PDF (up to five pages), PNG or JPEG, up to 5 MB. PDF.js reads embedded text. Tesseract.js handles images and pages without text in the browser using local English and Hindi data. Mixed pages with embedded text may omit text inside images. Use Review text to check each passage, especially dates and amounts. Scans should be upright and clear.
2. Choose Family, Student or General reader and English, Hindi, Marathi or Bengali. Press Explain to send reviewed text to Sarvam. Up to 16 passages, 1,000 characters each and 6,000 characters total. Try a shorter document if necessary.
3. Compare each returned explanation with its source. Press Listen to use device speech synthesis. Voice availability and processing depend on the browser and OS. Passage search uses LangGraph.js keyword matching. The built-in example has prewritten narration in all four languages and an exam notice to practice on. **Check understanding** works for imported or shared notices too: recall a date, time, percentage or rupee amount from the selected source passage, or explain a passage without a recognized numeric detail in your own words. Feedback checks the exact detail (Latin, Devanagari and Bengali digits supported); free-text reflection is self-assessed. Practice responses never leave the tab.
4. Share opens a link and QR code for the reviewed text. Localhost links work only on the host computer. Use a second tab to test. Revoke before refreshing the owner tab.

## Cost and safety

The local API uses Sarvam's [V2 chat completions](https://docs.sarvam.ai/api/token-factory/chat-completions) with a server-only key, a 45-second timeout, no automatic retries or model fallback, a durable daily/total attempt ledger and a ten-minute in-memory cache. By default it routes straightforward short passages to `sarvam-105b-conversations` and passages containing numbers or recognized conditional markers, multiple passages, or more than 350 characters to the flagship `sarvam-105b` with low reasoning effort. Both have an explicit 4,096-completion-token cap (including any thinking tokens), compatible with the documented Starter limit. A truncated, incomplete or structurally invalid completion is withheld. The routing heuristic is not a measure of document difficulty or a guarantee of better accuracy.

Optional settings in the ignored server .env, followed by an API restart:

```dotenv
SAMJHADO_EXPLAIN_MODEL=auto
SAMJHADO_TTS_MODEL=bulbul:v4-flash
```

The explanation model can be explicitly pinned to `sarvam-105b` or `sarvam-105b-conversations`. Voice playback can be pinned to `bulbul:v3` to use the older voices. Invalid model IDs fail closed instead of silently switching providers. The independent `sarvam.mjs` diagnostic uses the legacy V1 conversation model; the app and Telegram pilot use the configured V2 route. The V2 model selection, V4 Flash speech request format and rollback options are tested with intercepted SDK calls, not a live provider. The earlier checkpoint demonstration used the real conversation model through V1. Restarting does not reset the attempt limits. The ledger is not a monetary cap. Use the Indus dashboard to monitor your actual credits.

The model supplies only numbered explanations. Zod checks alignment. A conservative text guard also compares ordered digit expressions (Latin, Devanagari and Bengali numerals, rupee units, times and percentages), recognizes a small multilingual set of labels such as reporting/start times, deadlines, fees/deposits and discounts, and checks explicit negation and conditional markers. For a recognized source label, the generated clause must have the same unambiguous label and explicit condition/limit markers. This catches common swapped values and labels, dropped negatives, and changed clauses that a sorted numeric-token check misses. Uncertain or mismatched generations are withheld rather than shown or silently retried; the original remains readable. The guard cannot certify facts, perform full semantic comparison, or catch all reversed relationships. It may reject equivalent rephrasings, especially idioms and unlabeled quantities. Review against the source before sharing.

Use non-sensitive examples only. Search and sharing send extracted text to the local API. Each share grants access to all extracted text, filename and current narration. Shares expire after 24 hours or restart. Revocation blocks new opens but cannot recall existing copies. Temporary share and cache storage is in RAM. Do not expose this development service publicly.

## Next

Extend guided practice beyond exact detail recall and self-assessment, then add authenticated private storage. Add a durable credit ledger before opening the service to other users. A Telegram interface can then reuse the same explanation workflow.

## Sarvam playback

For imported notices, tap **Sarvam voice · current passage** to send the displayed narration (up to 900 characters) to Bulbul v4 Flash (or explicitly configured Bulbul v3) in the selected supported explanation language. If reading unmodified source, script-based voice selection is approximate. Stop halts playback. A request already sent can still incur charges. Use Listen for device speech if mobile playback is blocked.

The local API shares simultaneous requests and caches MP3s by language and trimmed text in memory until restart. Each new synthesis reserves one durable speech attempt, including failures, with no automatic retries. Cached playback remains available after the limit. Restarting clears audio but preserves counters, and speech attempts are independent of explanation attempts. The ledger does not track your actual account balance.

## Ask by voice

In **Find a passage**, record a question in the selected English/Hindi/Marathi/Bengali language, then stop or wait for the 15-second recording limit. It is still local until **Send recording** is pressed. Review the editable transcript and press Find to run the existing source-passage search. The notice isn't sent to the transcription service. This is keyword-based passage retrieval, not an unrestricted conversational answer engine.

Use a compatible browser on localhost (or a secure context) and grant microphone permission. If access, recording or transcription fails, type the question instead. The browser converts short recordings into canonical 16 kHz mono PCM WAV. The server checks the byte format, exact payload size and duration (0.25–15 seconds), accepts only local requests, and sends audio to Sarvam [Saaras v4's transcription endpoint](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) with the server key. The SDK uses a 30-second request timeout and zero retries. The local server allows one active transcription per process. Each new recording reserves a durable transcription attempt, including failures. Restarting does not reset the counters.

The app does not store recordings or transcripts on the server or attach them to shared links. Sarvam processes the audio when you send it, so speak only non-sensitive information. No voice service request is made during recording, import, playback, or practice.

## Public walkthrough (safe, zero-credit static demo)

For a reviewable public prototype without a server or credential, run `npm ci` and `npm run build:demo`. Serve **only** `apps/web/demo-dist/` on a static host, at a root or subpath. For a local preview:

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory apps/web/demo-dist
```

Open http://127.0.0.1:4173/. The public walkthrough is a separate bundle with fictional school and library notices, four-language prewritten explanations, a clearly marked simulated voice transcript, genuine local passage matching, and the same exact-detail/self-reflection practice component used by the app. A compatible installed **local** device voice can read the text; if no local voice is available, the text stays visible. No microphone access, file upload, backend, storage, paid service, secrets or credit consumption is needed. Its HTML uses a restrictive Content Security Policy that disallows outbound connections.

The walkthrough links to the [public source](https://github.com/ajeetchoubey/samjhado-ai) and [real checkpoint 2 video](https://drive.google.com/file/d/1Stxu2k8Abfd9RzKIGRcFC5aD9dw1henE/view), which records a real conversation-model 105B explanation of a fictional notice. These are explicitly labeled external links, not embedded services; the static page itself makes no provider or microphone requests. When publishing to GitHub Pages, use a dedicated `gh-pages` branch with only the verified contents of `apps/web/demo-dist/` plus `.nojekyll`. Set Pages to deploy from that branch's root. The build uses a relative base for the project URL `/samjhado-ai/`; never publish the working directory, live server bundle, `.env`, SQLite ledger, or other project files.

This is an honest walkthrough of the UI, not a live Sarvam demo. The local development application remains the real integration for file import, Sarvam explanations, speech and transcription; it now refuses to bind its API to non-loopback addresses. Do not reverse-proxy or tunnel that API publicly. Before real public service deployment, add authentication, privacy protections, per-user limits, and a provider-account monetary/credit budget. The persistent global attempt ledger is a development safeguard, not a complete public security boundary.

## Durable local attempt ledger

On Node 24 the local API uses built-in SQLite (no paid service or additional dependency). The first valid, key-enabled uncached provider request creates `.samjhado-budget/attempts.sqlite` in the project root. The database records only product name, UTC day, daily attempt count, and cumulative attempt count; no document, prompt, transcript, audio, user ID, or key is persisted there. Failed provider requests still consume an attempt. Invalid or keyless requests and cache hits do not. A transaction commits a reservation before any new provider call, even across simultaneous local processes sharing the same ledger file.

| Product | Default daily ceiling (UTC) | Default cumulative ceiling |
| --- | ---: | ---: |
| Explain / chat diagnostic | 20 | 60 |
| Speech synthesis | 10 | 30 |
| Speech transcription | 8 | 24 |

Optional server-only environment variables can **lower** these ceilings (nonnegative integers; 0 blocks new calls):

```dotenv
SAMJHADO_EXPLAIN_DAILY=10
SAMJHADO_EXPLAIN_TOTAL=20
SAMJHADO_SPEECH_DAILY=5
SAMJHADO_SPEECH_TOTAL=10
SAMJHADO_TRANSCRIBE_DAILY=4
SAMJHADO_TRANSCRIBE_TOTAL=8
```

Keep one persistent ledger on a local disk and back it up as needed. The optional `SAMJHADO_BUDGET_FILE` must be an absolute path outside the web app into a writable, private directory. Do not put it in the public static bundle, commit it to Git, change the path, delete it or restore an older backup to evade the limits. A new file starts new counters; this guard cannot prevent an administrator from deliberately replacing its state. Corrupt, malformed, locked, inaccessible or clock-regressed state fails closed (503) for new provider calls; reaching either ceiling returns 429. A UTC day change refreshes only the daily allowance. Process restarts never reset a retained ledger. Cached explanations/playback and local reading, practice and keyword search need no provider reservation.

These ceilings count **requests**, not tokens, audio duration billing or money, so check the Sarvam account balance independently. For any future live reviewer-accessible service, use a stable persistent disk, authenticate reviewers and add per-user/rate/concurrency limits, provider credit caps, TLS and privacy controls. Do not expose the local API or its key through a tunnel.

## Language coverage

English, Hindi, Marathi and Bengali are explanation/voice-question output choices in both local app and static walkthrough. Navigation, file review, reading controls, sharing, keyword search, practice, voice prompts and key error/loading messages are localized in all four languages. The interface follows narration language by default; the Interface language menu can be used independently, including in a shared recipient view. This does not change or regenerate the actual shared reading. Original source text and filenames are preserved; optional technical error details may be in English. All four languages have prewritten, fictional demo examples and keyword matching. The real app requests selected-language prose from the Sarvam chat model. Sarvam's documented [Bulbul voice catalog](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/voices) and [Saaras language codes](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/how-to/specify-language-codes) drive the speech adapters. V4 Flash uses en-IN/aparna_en_edtech, hi-IN/roopa_hi_companion, mr-IN/ishita_mr_conversational and bn-IN/arnab_bn_conversation. When V3 is explicitly selected, use the documented V3 speakers en-IN/ratan, hi-IN/shubh, mr-IN/ratan and bn-IN/rehan. STT uses the selected language code, and the transcript stays editable before keyword search.

OCR still uses only local English/Hindi language packs. Embedded-text PDFs can contain additional scripts; do not assume scanned Marathi/Bengali documents will extract accurately. Review source text before explanation. The numeric guard supports Bengali digits, and includes selected Marathi/Bengali timing, amount and negation markers alongside Hindi/English. Script presence is only a lightweight guard, not proof that the requested language was returned; Hindi and Marathi share Devanagari. New-language flows have synthetic mocked-provider and local browser tests; live model accuracy and voice pronunciation have not been verified.

## Interface and recipient accessibility

Choose the narration language to have the controls follow it automatically, or use **Interface language** to override only the controls. The independent choice is tab-local. On a shared link, the owner's reading language remains fixed, but a family member can change the interface language without editing the document or triggering generation. Voice-question prompts show the actual transcription language separately. Controls, notices, review options, share-link warnings, practice and the static demo use a typed English/Hindi/Marathi/Bengali catalog. File upload is keyboard-operable, and the share dialog traps keyboard focus, restores it on close and supports Escape. Actual mobile synthetic-document browser QA covered the localized upload, edit, keyless failure, share/recipient, independent locale, Bengali practice, revoke, and expired-link paths. Static walkthrough tests in the three Indian languages made no API calls. Technical provider messages may still be shown as optional English details.

## Optional Telegram text pilot (not deployed)

The second interface is a standalone, local long-polling pilot using the official [Telegram Bot API](https://core.telegram.org/bots/api#getupdates). It reuses the web app's real Sarvam explanation generator, conservative source validator, supported output languages, and durable explanation-attempt ledger. It does **not** use a webhook, host an inbound service, change the web app's local-only API binding, or require another paid service.

This pilot is disabled by default. Only run it on your own trusted computer with a dedicated bot configured by you via Telegram's official bot setup. Keep the token private. Do not paste it into a conversation, command history, Git, frontend configuration, or the static demo. Configure the following in the ignored project-root `.env` (the placeholders below are not credentials):

```dotenv
SAMJHADO_TELEGRAM_ENABLED=1
TELEGRAM_BOT_TOKEN=YOUR_PRIVATE_BOT_TOKEN
SAMJHADO_TELEGRAM_CHAT_ID=YOUR_NUMERIC_PRIVATE_CHAT_ID
SARVAM_API_KEY=YOUR_PRIVATE_SARVAM_KEY
```

Use your own private chat ID (a positive integer) rather than a group or channel ID. The runner accepts messages only from that same allowlisted user in that private chat, ignores other chats/senders, and never downloads an attached file, resolves a URL, or opens a webpage. Do not configure an outgoing webhook or start more than one poller for the dedicated bot; the runner will stop rather than alter webhook settings automatically. Startup deliberately discards previously queued messages to avoid replaying old approvals. Stop with Ctrl+C when finished.

Run `npm run bot` only when you intend to connect to Telegram and potentially use Sarvam credits. In a private conversation:

1. Send `/start` for instructions. Choose `/language en`, `/language hi`, `/language mr` or `/language bn`, then `/audience family`, `/audience student` or `/audience general`.
2. Paste or forward a **non-sensitive text notice**, up to 3,000 characters. The bot shows a numbered source preview and the chosen language/audience. A forwarded command is treated as text, never as approval. No model call has happened.
3. Check the entire preview. Send a direct `/explain` only if it is correct. The bot reserves one local/cumulative explanation attempt, calls the existing provider once, validates the output, and replies with numbered explanations that correspond to the reviewed original. A failed or withheld result is not retried automatically; reread the original and send a new reviewed notice if needed.
4. `/source` shows the pending text; `/cancel` clears it. Undelivered reviews cannot be approved. After 10 minutes or a process restart the pending text is unavailable.

Text only: no PDF/image OCR, uploads, file fetching, voice, arbitrary browsing, group messages, or automatic push messages in this pilot. Telegram itself handles and may retain messages; the bot uses protected messages and disabled link previews, but this is not a guarantee that copies cannot exist. Do not send private information. The local bot only holds the reviewed notice in memory until confirmation, cancellation, expiry or shutdown; it does not save chat logs or personal text. The existing SQLite ledger saves counts only. The bot limits itself to five provider attempts per process in addition to the shared global ledger; failures count and there are no automatic provider retries. Review expiry and duplicate/queued update protection reduce accidental requests. A local administrator must still protect the token and persistent ledger.

No real Telegram credentials or live provider are needed for development/testing: the unit tests use a synthetic chat ID, in-memory fake delivery, fake updates, and mocked model results. `npm test` verifies private-chat filtering, explicit approval, forwarding safety, missing key, ledger refusal, duplicate/expired/stale updates, preview delivery failure, request limits, provider output checks and polling offset handling. The pilot has not been tested with a real Telegram bot or deployed.

For a reviewable, fully local simulated chat transcript, run `npm run bot:demo`. It has a fixed fictional notice, explicit language/audience and review steps, a mocked model reply that goes through the real validator, and mocked message delivery. It takes no credentials or user data and makes no network requests. The transcript is explicitly labelled as a simulation, not a connected Telegram bot.
