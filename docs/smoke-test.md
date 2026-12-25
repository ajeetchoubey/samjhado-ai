# Practice a notice without a key

Build with `npm ci && npm run check` on Node 24, then run `npm start` and open http://127.0.0.1:3000. Keep the demo local. Try a narrow mobile viewport as well as a desktop window.

Use a synthetic, two-page text PDF:
- Page 1: “Notice: arrive at 9:00 AM. The family workshop starts at 10:00 AM.”
- Page 2: “Bring your printed ticket. Leave the original at home.”

1. Use **Open file** and select page 1. **Check understanding** hides the arrival time in the source excerpt: entering `10:00 AM` should show a mismatch, not accept the workshop start time. Entering `९:०० am` matches `9:00 AM`.
2. Choose Hindi. The practice instructions and feedback change to Hindi; the source excerpt stays in its original language. Try the next detail and check that the blank moves to the start time.
3. Select page 2. With no explicit time, numeric date, percentage or rupee amount, the activity asks you to explain the passage in your own words. Compare it with the source; the app does not grade the meaning of your answer.
4. With no server key, **Explain in Hindi** reports that the key is missing. You can still read the document and practice.
5. Create a share with this synthetic document and open the recipient link in a second tab. The recipient sees the source and a new practice session, not your typed answer. Revoke it from the owner tab. Refreshing the recipient tab should report that the link is unavailable.

The practice feature highlights exact values, not all possible facts. It does not translate source text, grade open-ended answers, make API calls, or persist practice responses.

## Voice question (mocked-service smoke test)

Using the same synthetic notice, select Find a passage and Record question. Denial of permission should leave the text input usable. Record with a synthetic microphone and stop; the recording must not upload until Send recording. Discard once and verify no request. Record again, send, and return a synthetic transcript from the local API test double. Verify that the search input contains editable text and that no search request has occurred yet. Edit the query and press Find; the highlighted source should match the edited question. With no configured server key, send another synthetic recording to the actual local endpoint; it should fail without removing the typed query. The mobile viewport must not have horizontal overflow.

The unit/integration tests inject a fake transcription function. Browser tests simulate microphone input and intercept the transcription response, then use the real keyless error path. These checks do not verify live Sarvam recognition quality or spend credits.

## Public demo (static, no backend)

Run `npm run build:demo`, then serve only `apps/web/demo-dist` on localhost. Try the walkthrough at a 375-pixel viewport and a desktop viewport. The banner must visibly describe prewritten explanations and simulated voice transcripts. View the source, show the English explanation, switch the language to Hindi and show the Hindi explanation. Try **Use simulated voice transcript**: the editable field should fill, but the matching passage must not change until you press Find. Find the arrival passage, check your understanding, enter the start time as a wrong answer and the arrival time in Hindi digits as a correct one. Switch to the other synthetic notice and search for an unrelated phrase; the app should return no matching passage.

Check the browser Network panel: loading the production walkthrough should request only the static HTML, CSS and JavaScript, and the interaction should not send any API request. No browser CSP policy violation, JavaScript error, or horizontal overflow should occur. The local development API rejects `HOST=0.0.0.0`; do not expose it through a public reverse proxy. The demo and its regression tests neither need nor check a Sarvam API key.

## Notice chat

With no Sarvam key configured, open **Ask AI** on the example. Ask “When should I arrive?” and check that the missing-key message appears. Select **Use free keyword search** and **Find**. Passage 2 should be highlighted. Check that neither shared recipients nor the public walkthrough see an Ask AI tab.

For a simulated response, intercept POST /api/question in browser tests and return the following JSON for “What should I bring?” on the exam example.

```json
{"answer":"Bring a printed admit card and an original photo ID.","citations":[{"id":3,"quote":"Candidates must carry a printed admit card and an original photo ID."}]}
```

Select the citation and check that passage 3 receives focus. Ask a follow-up and inspect the request. Its history should contain the earlier question and source ID 3. Simulate an unsupported question with `{"answer":"","citations":[]}` and verify the missing-information message. Switch languages and verify that the chat clears. Test **Clear chat** during a delayed response and confirm that the old response never reappears.
