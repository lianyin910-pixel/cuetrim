'use strict';

// Shared by the file:// editor and the CLI. Times are integer milliseconds.
const CueTrim = (() => {
  const stamp = /^(\d{2,}):([0-5]\d):([0-5]\d)[,.](\d{3})$/;
  function parseTime(value) {
    const match = stamp.exec(value.trim());
    if (!match) throw Error('Expected HH:MM:SS,mmm');
    const [, h, m, s, ms] = match.map(Number);
    const time = ((h * 60 + m) * 60 + s) * 1000 + ms;
    if (!Number.isSafeInteger(time)) throw Error('Time too large');
    return time;
  }

  function format(time) {
    if (!Number.isSafeInteger(time) || time < 0) throw Error('Invalid time');
    const pad = n => String(n).padStart(2, '0');
    return [Math.floor(time / 3600000), Math.floor(time / 60000) % 60,
      Math.floor(time / 1000) % 60].map(pad).join(':') + ',' + String(time % 1000).padStart(3, '0');
  }

  function parse(source) {
    const body = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
    if (!body) throw Error('Empty SRT');
    return body.split(/\n(?:[ \t]*\n)+/).map((block, i) => {
      const lines = block.split('\n');
      if (/^\s*\d+\s*$/.test(lines[0])) lines.shift();
      const times = lines.shift().split('-->');
      try {
        if (times.length !== 2 || !lines.join('').trim() || lines.some(line =>
          /^\s*\d{2,}:\d\d:\d\d[.,]\d{3}\s*-->/.test(line))) throw Error('Check text and blank lines');
        return { start: parseTime(times[0]), end: parseTime(times[1]), text: lines.join('\n') };
      } catch (error) {
        throw Error('#' + (i + 1) + ' · ' + error.message);
      }
    });
  }

  function serialize(cues) {
    return cues.map(({start, end, text}, i) => {
      if (!text.trim() || /(?:^|\n)[ \t]*(?:\n|$)/.test(text)) throw Error('#' + (i + 1) + ' · Empty line');
      return [i + 1, format(start) + ' --> ' + format(end), text].join('\n');
    }).join('\n\n') + '\n';
  }

  const segmenter = new Intl.Segmenter('zh', {granularity: 'grapheme'});
  const glyphs = text => Array.from(segmenter.segment(text), item => item.segment);
  const wide = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Extended_Pictographic}\u3000-\u303f\uff01-\uff60]/u;
  const width = text => glyphs(text).reduce((n, c) => n + (wide.test(c) ? 2 : 1), 0);
  const defaults = {columns: 28, minMs: 900, perSecond: 18};

  function analyze(cues, options = defaults) {
    const {columns, minMs, perSecond} = {...defaults, ...options};
    let latestEnd = 0;
    return cues.map(({start, end, text}, i) => {
      const issues = [];
      const duration = end - start;
      const lines = text.split('\n');
      if (i && start < cues[i - 1].start) issues.push('order');
      if (start < latestEnd) issues.push('overlap');
      latestEnd = Math.max(latestEnd, end);
      if (duration <= 0) issues.push('duration');
      else {
        if (duration < minMs) issues.push('short');
        if (width(text.replace(/\s/g, '')) * 1000 > duration * perSecond) issues.push('fast');
      }
      if (lines.length > 2) issues.push('lines');
      if (lines.some(line => width(line) > columns)) issues.push('wide');
      return issues;
    });
  }

  // Only break at spaces or beside CJK glyphs. Prefer balanced lines.
  function wrap(line, columns) {
    if (width(line) <= columns) return line;
    const chars = glyphs(line);
    const prefix = [0];
    for (const char of chars) prefix.push(prefix.at(-1) + (wide.test(char) ? 2 : 1));
    if (prefix.at(-1) > columns * 2 + 1) return line;
    let best = line, cost = Infinity;
    for (let i = 1; i < chars.length; i++) {
      const a = chars[i - 1], b = chars[i];
      if (!wide.test(a + b) && !/\s/.test(a + b)) continue;
      const left = chars.slice(0, i).join('').trimEnd();
      const right = chars.slice(i).join('').trimStart();
      if (!left || !right || /^[，。！？、：；）》」,.!?:;)]/.test(right) || /[（《「(]$/.test(left)) continue;
      const x = width(left), y = width(right);
      const score = Math.abs(x - y);
      if (Math.max(x, y) <= columns && score < cost) {
        best = left + '\n' + right;
        cost = score;
      }
    }
    return best;
  }

  function repair(cues, options = defaults) {
    const {columns, minMs} = {...defaults, ...options};
    const sorted = cues.every((cue, i) => !i || cue.start > cues[i - 1].start);
    return cues.map(({start, end, text}, i) => {
      const next = cues[i + 1];
      if (sorted && next && end > start && next.start - start >= minMs) {
        end = Math.min(next.start, Math.max(end, start + minMs));
      }
      if (!text.includes('\n') && !/[<>]/.test(text)) text = wrap(text, columns);
      return {start, end, text};
    });
  }
  return {parseTime, format, parse, serialize, width, analyze, repair, defaults};
})();
if (typeof module !== 'undefined') module.exports = CueTrim;
