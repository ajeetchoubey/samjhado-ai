# SamjhaDo AI

Share a spoken explanation of a short document and let the listener check a detail against the source. Built for the Sarvam Year-End Hackathon.

## First milestone · local prototype

Run with Node 24 and npm from the repository root.

```sh
npm ci
npm test
npm run build
npm start
```

Open http://127.0.0.1:3000. For hot reload, use `npm run dev` instead of the build and start commands. Open the URL Vite prints. No API keys or paid services are required.

## Try it

1. Open the included entrance exam notice. Choose English or Hindi. Select a passage and press Listen. The browser uses device speech synthesis. Available voices depend on your browser and OS.
2. Search for “When should I arrive?” and compare the highlighted reporting time with the exam start. Try both answers under Check understanding.
3. Choose Share and open the recipient view in a second tab. Revoke the link in the original tab, then reload the recipient view. A localhost link or QR only works on the host computer.
4. Import a short text PDF (maximum five pages and 5 MB). PDF.js extracts text in the browser. Uploaded content plays as written. Changing the voice language does not translate the text.

## What runs today

- React and Vite render extracted passages, playback controls, a source highlight and QR codes.
- Express validates input using Zod. A LangGraph.js flow matches keywords to passages, quotes the matching text and handles absent keywords. This is a lookup, not semantic question answering.
- Only the sample contains manually prepared bilingual explanations and a comprehension question. No Sarvam requests are made.

## Local demo boundaries

Use non-sensitive examples. The original PDF stays in the browser. Searching sends extracted passages and the query to the local API. Sharing stores the filename and all extracted text in RAM for up to 24 hours, until revocation or until restart. Anyone with the link can read it. Revocation cannot recall a copy already loaded. The owner token is held in the original tab, so revoke before refreshing it. There is no account system. Keep the server local.

## Next milestones

1. Add a server-side Sarvam provider behind explicit opt-in, with an atomic credit budget, mocked tests and source-linked generation. Check dates and amounts before narrating.
2. Add voice questions, teach-back feedback, spoken Hindi for custom documents and OCR for scanned pages.
3. Add Supabase authentication, private storage, access policies and abuse prevention before public hosting. Introduce BullMQ for long jobs with durable PostgreSQL recovery when asynchronous processing is needed.
