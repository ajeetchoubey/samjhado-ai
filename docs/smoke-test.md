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
