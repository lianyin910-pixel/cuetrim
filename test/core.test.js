'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const {readFileSync, mkdtempSync, rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const core = require('../core');
const fixture = join(__dirname, '../examples/demo.srt');
const demo = core.parse(readFileSync(fixture, 'utf8'));
const cue = (start, end, text = '字') => ({start, end, text});

test('UTF-8 BOM, CRLF, optional numbering, both decimal separators', () => {
  const input = '\uFEFF7\r\n00:00:00.010 --> 00:00:01,020\r\n早安\r\nMorning\r\n \r\n00:00:02,000 --> 00:00:03,000\r\n好';
  assert.deepEqual(core.parse(input), [cue(10,1020,'早安\nMorning'), cue(2000,3000,'好')]);
});
test('hours do not roll over', () => {
  for (const time of [0, 1, 59999, 3600000, 360000123])
    assert.equal(core.parseTime(core.format(time)), time);
});
test('rejects bad timestamps and blank cues with block number', () => {
  for (const s of ['00:00:60,000', '00:60:00,000', '0:0:0', '00:00:00,000 zz'])
    assert.throws(() => core.parse(s + ' --> 00:00:01,000\nx'), /#1/);
  assert.throws(() => core.parse('00:00:00,000 --> 00:00:01,000\n'), /#1/);
  assert.throws(() => core.parse(''));
});
test('missing block separator never silently merges timed cues', () => {
  assert.throws(() => core.parse(core.serialize(demo).replace('\n\n', '\n')), /#1/);
});
test('timing and multiline text round trip', () => {
  assert.deepEqual(core.parse(core.serialize(demo)), demo);
});
test('nested overlaps detected even when previous cue has ended', () => {
  const f = core.analyze([cue(0,9000),cue(1000,2000),cue(3000,4000)]);
  assert.deepEqual(f,[[],['overlap'],['overlap']]);
});
test('touching endpoints and threshold duration are valid', () => {
  assert.deepEqual(core.analyze([cue(0,900),cue(900,1800)]),[[],[]]);
});
test('invalid duration and out-of-order start are reported', () => {
  const input = [cue(2000,1999),cue(0,1000)];
  const f = core.analyze(input);
  assert.ok(f[0].includes('duration'));
  assert.ok(f[1].includes('order'));
  assert.deepEqual(core.repair(input),input);
});
test('mixed scripts, composed characters and emoji use grapheme widths', () => {
  assert.equal(core.width('A好！e\u0301👨‍👩‍👧'),8);
});
test('readability, line count and width can be reported together', () => {
  const f = core.analyze([cue(0,1000,'字幕'.repeat(8)+'\nx\ny')]);
  assert.deepEqual(f,[['fast','lines','wide']]);
});
test('demo has three flagged cues, then none after one pass', () => {
  const original = structuredClone(demo);
  assert.deepEqual(core.analyze(demo).flat(),['overlap','wide','short']);
  const fixed = core.repair(demo);
  assert.deepEqual(core.analyze(fixed).flat(),[]);
  assert.deepEqual(core.repair(fixed),fixed);
  assert.deepEqual(demo,original);
  assert.deepEqual(fixed.map(c=>c.start),demo.map(c=>c.start));
});
test('no retiming for equal starts or insufficient room', () => {
  for (const start of [0, 899]) {
    const input = [cue(0,1200),cue(start,2000)];
    assert.deepEqual(core.repair(input),input);
  }
});
test('preserve existing line breaks, tags and unbreakable words', () => {
  for (const text of ['a\n'+'文'.repeat(20), '<i>hello world</i>', 'abcdefghijk']) {
    const input = [cue(0,2000,text)];
    assert.deepEqual(core.repair(input,{columns:8}),input);
  }
});
test('balanced Chinese wrap avoids leading punctuation', () => {
  assert.equal(core.repair([cue(0,2000,'出发吧，去海边')],{columns:8})[0].text, '出发吧，\n去海边');
});
test('CLI exit codes, JSON, fix, refuse overwrites', t => {
  const dir = mkdtempSync(join(tmpdir(),'cuetrim-test-'));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  const output = join(dir,'new.srt');
  const run = (...args) => spawnSync(process.execPath,[join(__dirname,'../cli.js'),...args],{encoding:'utf8'});
  const dirty = run(fixture,'--json');
  assert.equal(dirty.status,1);
  assert.equal(JSON.parse(dirty.stdout).findings.length,3);
  assert.equal(run(fixture,'--fix',output).status,0);
  assert.equal(run(output).status,0);
  const before = readFileSync(output);
  assert.equal(run(fixture,'--fix',output).status,2);
  assert.deepEqual(readFileSync(output),before);
  assert.equal(run(fixture,'--bad').status,2);
});
