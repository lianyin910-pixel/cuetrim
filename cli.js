#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const core = require('./core');
const args = process.argv.slice(2);
const usage = 'node cli.js <input.srt> [--json] [--fix <new.srt>]';
function main() {
  if (args[0] === '--help') return console.log(usage);
  const input = args.shift();
  let json = false, output;
  if (!input || input.startsWith('--')) throw Error(usage);
  while (args.length) {
    const arg = args.shift();
    if (arg === '--json') json = true;
    else if (arg === '--fix' && !output && args.length && !args[0].startsWith('--')) output = args.shift();
    else throw Error(usage);
  }
  const source = new TextDecoder('utf-8', {fatal:true}).decode(fs.readFileSync(input));
  let cues = core.parse(source);
  if (output) {
    cues = core.repair(cues);
    fs.writeFileSync(output, core.serialize(cues), {flag:'wx'});
  }
  const findings = core.analyze(cues).flatMap((codes, i) =>
    codes.map(code => ({cue:i + 1, at:core.format(cues[i].start), code})));
  if (json) console.log(JSON.stringify({cues:cues.length, findings}, null, 2));
  else {
    for (const f of findings) console.log('#' + f.cue, f.at, f.code);
    console.log(cues.length + ' cues, ' + findings.length + ' findings');
  }
  process.exitCode = findings.length ? 1 : 0;
}
try { main(); } catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
