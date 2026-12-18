// Vercel serverless function: reads a photo (or messy text) of a workout and returns timer settings.
// Needs the ANTHROPIC_API_KEY environment variable set in the Vercel project.
const PROMPT = `You read CrossFit / functional fitness workouts from a whiteboard photo or text and return timer settings as JSON only, no prose.
Schema (include only fields you can determine):
{"mode":"amrap"|"fortime"|"emom"|"tabata",
 "amM":minutes,"amS":seconds,            // AMRAP duration
 "ftM":minutes,                          // For time cap in minutes, 0 if none
 "emI":seconds,"emR":rounds,             // EMOM / every X: interval length in seconds and number of intervals
 "tbR":rounds,"tbW":seconds,"tbX":seconds, // Tabata / work-rest intervals
 "mv":["movement", ...]}                 // movements, short, in order
Rules: For EMOMs, "mv" lists one entry per interval in the repeating cycle (odd/even = 2 entries; "minute 1-5: X" means X repeated 5 times). Include "rest" as an entry when a minute is rest.
For AMRAP / for time, "mv" is the movement list in order, with rep scheme lines like "21-15-9" kept as their own entry.
If the image holds several workouts, use the main conditioning piece (the one with a time domain). Keep each movement under 40 characters.`;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(503).json({ error: 'Photo reading is not set up yet.' });
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const content = [];
    if (body.image) {
      const m = String(body.image).match(/^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/);
      if (!m) return res.status(400).json({ error: 'Unsupported image.' });
      if (m[2].length > 6_000_000) return res.status(413).json({ error: 'Image too large.' });
      content.push({ type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } });
    }
    if (body.text) content.push({ type: 'text', text: 'Workout text:\n' + String(body.text).slice(0, 4000) });
    if (!content.length) return res.status(400).json({ error: 'Nothing to read.' });
    content.push({ type: 'text', text: 'Return the JSON now.' });

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 800, system: PROMPT, messages: [{ role: 'user', content }] }),
    });
    if (!r.ok) return res.status(502).json({ error: 'Could not read that workout. Try again or type it.' });
    const data = await r.json();
    const txt = (data.content || []).map(c => c.text || '').join('');
    const json = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
    return res.status(200).json(json);
  } catch (e) {
    return res.status(500).json({ error: 'Could not read that workout. Try again or type it.' });
  }
};
