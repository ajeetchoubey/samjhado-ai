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

## Explanation reliability (mocked provider)

Import a one-page synthetic PDF containing “Report by 9:00 AM. The exam starts at 10:00 AM.” Select Hindi. Inject the local explanation route's generator test double with the reply “परीक्षा ९:०० AM पर शुरू होगी। १०:०० AM तक पहुँचें।” This has the same numerical tokens in the same order but the labels are reversed. The app should return 422 identifying passage 1 and the label check, keep the original source visible/readable, and make no automatic retry. For a second explicit attempt, return “सुबह ९:०० AM तक पहुँचें। परीक्षा १०:०० AM पर शुरू होगी।” The explanation should display and the original source should remain highlighted. Check that the guidance says successful automated checks are not proof of accuracy.

The automated explanation suite also exercises reordered times, swapped dates/fees/deposits, decimal and Hindi numerals, omitted or introduced negatives, lost limits and conditional markers, and ensures a failed generation is not returned or automatically retried. These are synthetic examples and do not verify a live provider's output.

## Durable cost guard (zero-provider-cost tests)

`npm test` uses temporary SQLite files and mocked provider functions. It verifies separate product counters, daily UTC rollover while preserving cumulative caps, rejection on malformed storage/configuration, six concurrent independent Node processes sharing one file, and all three actual route adapters. Failed provider calls count, cached responses do not, and corrupt ledgers block new calls before the provider function executes.

For the production browser smoke test, inject a synthetic explanation generator and a temporary ledger with daily and total explanation caps of 1; do not use a real provider key. Import the synthetic exam PDF above, explain successfully, return to source, stop/restart the local mock server using the same ledger, and try explaining again. Expect a 429 explaining that restarting does not reset the limit. The first mock provider call is the only one, original text remains readable, and Check understanding still works. No personal material, audio, API key or provider response is written to the ledger. It contains only product/day/count rows.

## Marathi and Bengali output (mocked provider; no OCR expansion)

Select मराठी or বাংলা in the local app language dropdown. With the synthetic two-page notice (“Bring the printed admit card.” and “Report by 9:00 AM. The exam starts at 10:00 AM.”), substitute valid prewritten Marathi/Bengali explanations in the local model test double. Check that the correct script is displayed and reversed time labels or missing explicit negation are rejected. Record with a synthetic microphone, stop and press the localized Send button. The API receives the selected language code; the synthetic text transcript must be editable before Find. The actual LangGraph passage matching should select the arrival passage. Test the speech endpoint with a mock response (silent audio, not live voice synthesis); inspect the selected language and supported speaker parameters. Check understanding with ९:०० AM or ৯:০০ AM as appropriate. Practice feedback is localized and the original notice remains visible.

Run the static walkthrough in both new languages too: show sample explanation, load the explicitly simulated transcript, find the matching passage, practice and verify no API requests. Main navigation is intentionally English, and OCR still uses only local Hindi/English packs. Browser tests verify the flows, not live model translation quality or TTS pronunciation.

## Localized recipient and keyboard navigation

On the local no-key build at mobile width, select Marathi as narration language; the app follows it by default. Tab to the localized open-file button, press Enter, and load a synthetic notice PDF. It should retain Marathi, display the localized review button and distinguish the original source from the intended explanation. Trying to explain without a configured key should display a Marathi error and keep source reading available. Share the synthetic notice, confirm the warning, and check keyboard focus starts inside the dialog, Shift+Tab wraps, Escape closes, and the focus returns to Manage link. Open the recipient link: the interface starts in Marathi and the reading language is locked. Select Bengali from the separate interface-language menu; the displayed actual reading and voice question language remain Marathi, while controls and practice feedback are Bengali. A no-match query and failed action remain understandable. Select Hindi, revoke the original link, refresh the recipient and select Hindi again to see the localized unavailable state. Check overflow at narrow widths.

On the static public build, select each Indian language, show the prewritten explanation, insert the simulated voice question, find the corresponding passage and answer a practice card. Verify translated controls, zero API requests and no horizontal scrolling. No live Sarvam service is needed.

## Telegram pilot (synthetic integration tests only)

Run `node --test apps/api/src/telegram.test.ts`. Fake private-chat updates simulate language and audience selection, forwarded notice text, delivered source review, explicit direct /explain, and numbered results from the real explanation validator with a mocked generator. No provider call or outbound Telegram message occurs in these tests. Verify mock unauthorized/group chats are ignored, forwarded slash-command text never approves a notice, expired/undelivered/cancelled previews cannot execute, missing key/ledger limits are fail-closed, stale/duplicate updates do not trigger generation, and fake Telegram transport requests use the fixed official API and offset rules without link previews or paid broadcasts. Only a separately configured and explicitly enabled dedicated private bot can use the actual runner.
