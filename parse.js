// Turns workout text ("EMOM 12: odd 12 cal row, even 10 burpees") into timer settings.
// Returns {mode, amM, amS, ftM, emI, emR, tbR, tbW, tbX, mv:[...]} with only the fields it found,
// or null when the text holds nothing usable.
(function (root) {
  const UNIT_S = /^(s|sec|secs|second|seconds|")$/;
  const toSec = (n, ss, unit) => {
    if (ss != null) return (+n) * 60 + (+ss);
    if (unit && UNIT_S.test(unit)) return +n;
    return (+n) * 60;
  };

  function header(low) {
    const r = {};
    let m;
    // Work/rest intervals: "40s on 20s off", "40/20", "work 30 rest 15"
    const onOff = low.match(/\b(\d{1,3})\s*(?:s|sec|secs|seconds|")?\s*(?:on|work)\b[\s,\/:–-]*(\d{1,3})\s*(?:s|sec|secs|seconds|")?\s*(?:off|rest)\b/) ||
      low.match(/\bwork\s*:?\s*(\d{1,3})\s*(?:s|sec|secs|seconds)?[\s,\/–-]*rest\s*:?\s*(\d{1,3})/);
    if (/\btabata\b/.test(low) || onOff) {
      r.mode = 'tabata'; r.tbR = 8; r.tbW = 20; r.tbX = 10;
      if (onOff) { r.tbW = +onOff[1]; r.tbX = +onOff[2]; }
      else if ((m = low.match(/\b(\d{1,3})\s*\/\s*(\d{1,3})\b/)) && +m[1] <= 300) { r.tbW = +m[1]; r.tbX = +m[2]; }
      if ((m = low.match(/\b(\d{1,2})\s*(?:rounds?|sets?|x\b|intervals?)/)) || (m = low.match(/\bx\s*(\d{1,2})\b/))) r.tbR = +m[1];
      return r;
    }
    // EnMOM: "E2MOM x 6", "E3MOM 15", "E90SMOM 10"
    if ((m = low.match(/\be(\d+)(s|sec)?mom\b\s*(x\s*)?(\d+)?(?::(\d\d))?/))) {
      const I = m[2] ? +m[1] : +m[1] * 60;
      r.mode = 'emom'; r.emI = I;
      if (m[4]) r.emR = m[3] ? +m[4] : Math.max(1, Math.round(toSec(m[4], m[5]) / I));
      return r;
    }
    // EMOM: "EMOM 12", "EMOM x 10", "12 min EMOM", "12' EMOM", "EMOM for 10 minutes"
    if ((m = low.match(/\bemom\b\s*(?:for\s*|x\s*|in\s*)?(\d{1,3})(?::(\d\d))?/)) ||
        (m = low.match(/\b(\d{1,3})(?::(\d\d))?\s*(?:min(?:ute)?s?|mins|m|')?\s*emom\b/))) {
      r.mode = 'emom'; r.emI = 60; r.emR = Math.max(1, Math.round(toSec(m[1], m[2]) / 60));
      return r;
    }
    if (/\bemom\b|on the minute/.test(low)) { r.mode = 'emom'; r.emI = 60; }
    // "Every 2:00 x 6", "Every 90 seconds for 10 rounds", "Every 3 min for 15 min"
    if ((m = low.match(/\bevery\s+(\d{1,3})(?::(\d\d))?\s*(min(?:ute)?s?|mins|m|sec(?:ond)?s?|secs|s|")?\s*(?:,|\s)*(?:(x|for|×)\s*(\d{1,3})(?::(\d\d))?\s*(rounds?|sets?|min(?:ute)?s?|mins|m|')?)?/))) {
      const I = toSec(m[1], m[2], m[3]);
      if (I >= 10) {
        r.mode = 'emom'; r.emI = I;
        if (m[5]) {
          const unit = m[7] || '';
          r.emR = (m[4] === 'for' && /^m|'/.test(unit)) ? Math.max(1, Math.round(toSec(m[5], m[6]) / I)) : +m[5];
        }
        return r;
      }
    }
    if (r.mode) return r;
    // AMRAP: "AMRAP 15", "AMRAP in 12:30", "15 min AMRAP", "20' AMRAP"
    if ((m = low.match(/\bamrap\b\s*(?:in\s*|of\s*|for\s*)?(\d{1,3})(?::(\d\d))?/)) ||
        (m = low.match(/\b(\d{1,3})(?::(\d\d))?\s*(?:min(?:ute)?s?|mins|m|')?\s*amrap\b/))) {
      r.mode = 'amrap'; r.amM = +m[1]; r.amS = m[2] ? +m[2] : 0;
      return r;
    }
    if (/\bamrap\b/.test(low)) { r.mode = 'amrap'; return r; }
    // For time: "For time", "5 RFT", "3 rounds for time", "Time cap 15"
    if (/\bfor\s+time\b|\brft\b|\bft\b|\bchipper\b|\b(?:time\s*)?cap\b|\btc\b/.test(low)) {
      r.mode = 'fortime'; r.ftM = 0;
      if ((m = low.match(/\b(?:time\s*cap|cap|tc)\b\s*(?:of\s*)?[:=\-]?\s*(\d{1,3})(?::(\d\d))?/)) ||
          (m = low.match(/\b(\d{1,3})(?::(\d\d))?\s*(?:min(?:ute)?s?|mins|m|')?\s*(?:time\s*)?cap\b/))) {
        r.ftM = Math.ceil(toSec(m[1], m[2]) / 60);
      }
      return r;
    }
    return r;
  }

  const HEADER_LINE = /\b(tabata|e\d+s?mom|emom|amrap|for\s+time|rft|every\s+\d|on the minute|(time\s*)?cap|tc|\d+\s*(?:s|sec)?\s*on\b)/i;
  const NOISE = /^(then|and|go|\d{1,3}(?::\d\d)?\s*(?:min(?:ute)?s?|mins|m|')?|.*\b\d+\s*(?:s|sec|secs|seconds)?\s*(?:on|work)\b.*\b(?:off|rest)\b.*|score:?.*|scaled?:?|rx:?|notes?:?|warm[\s-]?up:?|cool[\s-]?down:?|\d+\s*rounds?:?|\d+\s*sets?:?|x\s*\d+)$/i;

  function cleanItem(s) {
    return s
      .replace(/^[\s\-–•*·>]+/, '')
      .replace(/^(?:min(?:ute)?s?\s*\d+(?:\s*[-–&,]\s*\d+)*|m\d+|\d{1,2}\s*[).])\s*[:\-–.)]?\s*/i, '')
      .replace(/^(odd|even)\s*(?:min(?:ute)?s?|mins?)?\s*[:\-–.)]?\s*/i, '')
      .replace(/[\s,;.]+$/, '')
      .trim();
  }

  function movements(lines) {
    const out = [];
    const chunks = [];
    lines.forEach((line, i) => {
      let body = line;
      if (HEADER_LINE.test(line)) {
        const idx = line.search(/:(?!\d\d)/); // first colon that isn't part of a time like 12:30
        if (/^\s*(?:time\s*)?cap\b|^\s*tc\b/i.test(line)) body = '';
        else if (idx >= 0) body = line.slice(idx + 1);
        else body = line
          .replace(/\b(?:\d+\s*rounds?\s*)?(?:for\s+time|rft)\b/ig, '')
          .replace(/\b(?:time\s*cap|cap|tc)\b.*$/ig, '')
          .replace(/\b\d{0,3}(?::\d\d)?\s*(?:min(?:ute)?s?|mins|m|')?\s*(?:amrap|emom)\b\s*(?:x|in|for)?\s*\d{0,3}(?::\d\d)?/ig, '')
          .replace(/\b(?:e\d+s?mom|every\s+\d+\S*(?:\s*(?:min(?:ute)?s?|mins|m|sec(?:ond)?s?|s))?(?:\s*(?:x|for)\s*\d+\s*(?:rounds?|sets?|min(?:ute)?s?|mins|m)?)?|tabata|on the minute)\b/ig, '')
          .replace(/^[\s:,–-]+|[\s:,–-]+$/g, '');
      }
      body = body.trim();
      if (body) chunks.push(body);
    });
    chunks.forEach(ch => {
      // odd / even on one line
      if (/\bodd\b/i.test(ch) && /\beven\b/i.test(ch)) {
        ch.split(/(?=\b(?:odd|even)\b)/i).forEach(p => out.push(cleanItem(p)));
        return;
      }
      // "Min 1: x, Min 2: y" on one line
      if ((ch.match(/\bmin(?:ute)?\s*\d+\s*:/gi) || []).length > 1) {
        ch.split(/(?=\bmin(?:ute)?\s*\d+\s*:)/i).forEach(p => out.push(cleanItem(p)));
        return;
      }
      if (chunks.length === 1 && /,|\s\+\s|\bthen\b/.test(ch)) {
        ch.split(/\s*,\s*|\s+\+\s+|\s+then\s+/i).forEach(p => out.push(cleanItem(p)));
        return;
      }
      // "Minute 1-5: power cleans" repeats the movement for each minute in the range
      const rg = ch.match(/^\s*min(?:ute)?s?\s*(\d+)\s*[-–]\s*(\d+)\s*[:\-–.)]?/i);
      if (rg && +rg[2] >= +rg[1] && +rg[2] - +rg[1] < 60) {
        const item = cleanItem(ch.slice(rg[0].length));
        for (let k = +rg[1]; k <= +rg[2]; k++) out.push(item);
        return;
      }
      out.push(cleanItem(ch));
    });
    return out.filter(s => s && !NOISE.test(s)).map(s => s.slice(0, 60)).slice(0, 60);
  }

  function parseWOD(raw) {
    const text = String(raw || '').replace(/\r/g, '').replace(/[’`]/g, "'").trim();
    if (!text) return null;
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    const r = header(text.toLowerCase().replace(/\n/g, ' | '));
    const mv = movements(lines);
    const keep = r.mode === 'emom' ? mv : mv.filter(x => !/^rest$/i.test(x));
    if (keep.length) r.mv = keep;
    return (r.mode || r.mv) ? r : null;
  }

  root.parseWOD = parseWOD;
  if (typeof module !== 'undefined') module.exports = parseWOD;
})(typeof window !== 'undefined' ? window : globalThis);
