# WOD timer

Workout timer for AMRAP, For Time, EMOM and Tabata, with a 10-second lead-in and voice callouts.
Static site, no build step. Works offline once opened (service worker in `sw.js`).

When changing any file, bump `VERSION` in `sw.js` so phones pick up the update.

## Import a workout

Tap **Import workout** and paste the workout as written (e.g. `EMOM 12: odd 12 cal row, even 10 burpees`).
`parse.js` reads it on the phone, no signal needed.

**Photo of the whiteboard** uses `api/parse.js`, a Vercel function that sends the photo to Claude.
It needs an `ANTHROPIC_API_KEY` environment variable in the Vercel project (Settings → Environment Variables), then a redeploy.
Without the key, typing or pasting still works.
