# SamjhaDo AI

Turn a short notice into a bilingual reading experience with source-linked explanations. This is a local development prototype for the Sarvam Year-End Hackathon.

## Run on Node 24

From the repository root, use `npm ci`, then `npm run dev`. Open the local Vite URL. Run `npm run check` for tests, type checks and the production build. After a build, `npm start` serves the app on http://127.0.0.1:3000.

For live explanations, set SARVAM_API_KEY in the ignored root .env file and restart the API. Never put this key in a Vite variable or Git. No Sarvam call happens on startup, file import, source editing or sample playback. The independent sarvam.mjs script makes one live call if run manually.

## Try a notice

1. Open a PDF (up to five pages), PNG or JPEG, up to 5 MB. PDF.js reads embedded text. Tesseract.js handles images and pages without text in the browser using local English and Hindi data. Mixed pages with embedded text may omit text inside images. Use Review text to check each passage, especially dates and amounts. Scans should be upright and clear.
2. Choose Family, Student or General reader and English or Hindi. Press Explain to send reviewed text to Sarvam. Up to 16 passages, 1,000 characters each and 6,000 characters total. Try a shorter document if necessary.
3. Compare each returned explanation with its source. Press Listen to use device speech synthesis. Voice availability and processing depend on the browser and OS. Passage search uses LangGraph.js keyword matching. The built-in example has prewritten bilingual narration and an exam notice to practice on. **Check understanding** works for imported or shared notices too: recall a date, time, percentage or rupee amount from the selected source passage, or explain a passage without a recognized numeric detail in your own words. Feedback checks the exact detail (Hindi and Latin digits supported); free-text reflection is self-assessed. Practice responses never leave the tab.
4. Share opens a link and QR code for the reviewed text. Localhost links work only on the host computer. Use a second tab to test. Revoke before refreshing the owner tab.

## Cost and safety

The local API uses sarvam-105b-conversations with a server-only key, a 45-second timeout, no automatic retries, 20 generation attempts per process and a ten-minute in-memory cache. A restart resets that limit. This is not a persistent monetary cap. Use the Indus dashboard to monitor your actual credits.

The model supplies only numbered explanations. Zod checks alignment and the application compares digit-based numeric tokens. This cannot verify every fact, negation, or the meaning of dates. A failed check discards the generated text. Recheck the source before sharing.

Use non-sensitive examples only. Search and sharing send extracted text to the local API. Each share grants access to all extracted text, filename and current narration. Shares expire after 24 hours or restart. Revocation blocks new opens but cannot recall existing copies. Temporary share and cache storage is in RAM. Do not expose this development service publicly.

## Next

Extend guided practice beyond exact detail recall and self-assessment, then add authenticated private storage. Add a durable credit ledger before opening the service to other users. A Telegram interface can then reuse the same explanation workflow.

## Sarvam playback

For imported notices, tap **Sarvam voice · current passage** to send the displayed narration (up to 900 characters) to Bulbul v3 in Hindi or Indian English. Stop halts playback. A request already sent can still incur charges. Use Listen for device speech if mobile playback is blocked.

The local API shares simultaneous requests and caches MP3s by language and trimmed text in memory until restart. It allows ten synthesis attempts per process including failures, without automatic retries. Cached playback remains available after the limit. Restarting clears audio and resets the counter. This limit is independent of explanation attempts. Neither limit tracks your actual account balance.

## Ask by voice

In **Find a passage**, record a question in the selected English/Hindi language, then stop or wait for the 15-second recording limit. It is still local until **Send recording** is pressed. Review the editable transcript and press Find to run the existing source-passage search. The notice isn't sent to the transcription service. This is keyword-based passage retrieval, not an unrestricted conversational answer engine.

Use a compatible browser on localhost (or a secure context) and grant microphone permission. If access, recording or transcription fails, type the question instead. The browser converts short recordings into canonical 16 kHz mono PCM WAV. The server checks the byte format, exact payload size and duration (0.25–15 seconds), accepts only local requests, and sends audio to Sarvam [Saaras v4's transcription endpoint](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) with the server key. The SDK uses a 30-second request timeout and zero retries. The local server allows one active transcription and eight attempts per process, including failures; restarting resets this cap. This is a development safety limit, not a persistent credit ledger.

The app does not store recordings or transcripts on the server or attach them to shared links. Sarvam processes the audio when you send it, so speak only non-sensitive information. No voice service request is made during recording, import, playback, or practice.

## Public walkthrough (safe, zero-credit static demo)

For a reviewable public prototype without a server or credential, run `npm ci` and `npm run build:demo`. Serve **only** `apps/web/demo-dist/` on a static host, at a root or subpath. For a local preview:

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory apps/web/demo-dist
```

Open http://127.0.0.1:4173/. The public walkthrough is a separate bundle with fictional school and library notices, bilingual prewritten explanations, a clearly marked simulated voice transcript, genuine local passage matching, and the same exact-detail/self-reflection practice component used by the app. A compatible installed **local** device voice can read the text; if no local voice is available, the text stays visible. No microphone access, file upload, backend, storage, paid service, secrets or credit consumption is needed. Its HTML uses a restrictive Content Security Policy that disallows outbound connections.

This is an honest walkthrough of the UI, not a live Sarvam demo. The local development application remains the real integration for file import, Sarvam explanations, speech and transcription; it now refuses to bind its API to non-loopback addresses. Do not reverse-proxy or tunnel that API publicly. Before real public service deployment, add authentication, privacy protections and durable per-user/global credit limits.

## Ask AI about a notice

In the local app, choose English or Hindi, open **Ask AI** and type a question. On the sample, try “What documents do I need?” and then “Can I bring a phone too?” Select a quoted sentence to jump to its source. If the model reports no evidence, the app shows a missing-information message. Always verify the result. Matching quotes and checking digit-based numbers cannot prove that the model understood a condition or a negation.

Pressing **Ask** sends the original extracted passages, language, question and up to two previous answered questions with their passage IDs to Sarvam. Review OCR first. Use only non-sensitive examples. The limits are 350 characters per question, 16 passages of up to 1,000 characters each and 6,000 source characters in total. The server allows one question at a time, ten attempts per process including failures, a 45-second timeout and no automatic retries. This separate limit resets on restart and does not track your credit balance.

Chat is kept in the current tab and excluded from shared readings. **Clear chat**, changing language, editing the source or opening another file discards the conversation. Clearing cannot undo a request already sent to Sarvam. Shared readers and the public walkthrough do not have an Ask AI tab. Without a server key, choose **Use free keyword search** to copy your question into **Find a passage**, then press **Find**.
