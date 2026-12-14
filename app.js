'use strict';
const $ = id => document.getElementById(id);
const video = document.querySelector('video');
const demo = "1\n00:00:00,000 --> 00:00:03,200\n去海边的最后一班车\nThe last bus to the coast\n\n2\n00:00:02,800 --> 00:00:04,900\n穿过隧道，海就出现了。\n\n3\n00:00:05,000 --> 00:00:07,800\nWe took the long way home along the coast.\n\n4\n00:00:08,000 --> 00:00:08,600\n等一下！\n\n5\n00:00:09,500 --> 00:00:12,400\n风里有盐的味道。\nI can taste the salt.\n\n6\n00:00:12,500 --> 00:00:16,000\n明天，我们还坐这班车吧。";
const labels = {order:'顺序异常', overlap:'时间重叠', duration:'时长无效',
  short:'停留过短', fast:'语速过快', lines:'超过两行', wide:'单行过长'};
const options = () => ({columns: Number($('columns').value)});
let cues = CueTrim.parse(demo), undo = [], onlyIssues = false, editing;
let movieURL, position = 0, playing = false, previousTick, timer, active = [];
const shortTime = ms => CueTrim.format(ms).replace(/^00:/, '').replace(',', '.');

function notify(message) {
  clearTimeout(timer);
  $('status').textContent = message;
  $('status').hidden = false;
  timer = setTimeout(() => { $('status').hidden = true; }, 4500);
}

function paint() {
  $('seek').value = position;
  $('time').textContent = shortTime(position).slice(0,-4) + ' / ' + shortTime(+$('seek').max).slice(0,-4);
  const current = [];
  cues.forEach((c, i) => { if (c.start <= position && position < c.end) current.push(i); });
  if (current.join() === active.join()) return;
  for (const i of active) $('row' + i)?.classList.remove('active');
  for (const i of current) $('row' + i)?.classList.add('active');
  $('sub').textContent = current.map(i => cues[i].text).join('\n');
  active = current;
}

function seek(ms) {
  position = Math.min(ms, +$('seek').max);
  if (!video.hidden) video.currentTime = position / 1000;
  paint();
}

function pause() {
  playing = false;
  video.pause();
  $('play').textContent = '▶';
  $('play').setAttribute('aria-label', '播放');
  cancelAnimationFrame(timerFrame);
}

let timerFrame;
function tick(now) {
  if (!playing) return;
  position = Math.min(+$('seek').max, video.hidden
    ? position + Math.max(0, Math.round(now - previousTick)) : Math.round(video.currentTime * 1000));
  previousTick = now;
  paint();
  if (position >= +$('seek').max) pause();
  else timerFrame = requestAnimationFrame(tick);
}

$('play').onclick = async () => {
  if (playing) return pause();
  if (position >= +$('seek').max) seek(0);
  playing = true;
  $('play').textContent = 'Ⅱ';
  $('play').setAttribute('aria-label', '暂停');
  if (!video.hidden) {
    try { await video.play(); }
    catch { pause(); return notify('播放失败，请换用浏览器支持的视频。'); }
  }
  previousTick = performance.now();
  timerFrame = requestAnimationFrame(tick);
};
video.onended = () => { pause(); position = +$('seek').max; paint(); };
$('seek').oninput = () => seek(+$('seek').value);

function element(tag, cls, text) {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  return el;
}

function render() {
  const findings = CueTrim.analyze(cues, options());
  $('undo').disabled = !undo.length;
  $('all').textContent = '全部字幕 ' + cues.length;
  $('issues').textContent = '待检查 ' + findings.filter(f => f.length).length;
  $('all').setAttribute('aria-pressed', !onlyIssues);
  $('issues').setAttribute('aria-pressed', onlyIssues);
  const list = document.createDocumentFragment();
  cues.forEach((c, i) => {
    if (onlyIssues && !findings[i].length) return;
    const row = element('div','row','');
    row.id = 'row' + i;
    const jump = element('button','jump','');
    const meta = element('span','meta','');
    meta.append(element('b','', '#' + String(i+1).padStart(2, '0')),
      element('span','', shortTime(c.start) + ' → ' + shortTime(c.end)));
    findings[i].forEach(code => meta.append(element('span','tag',labels[code])));
    jump.append(meta, element('span','copy',c.text));
    jump.onclick = () => { pause(); seek(c.start); };
    const edit = element('button','edit','编辑');
    edit.setAttribute('aria-label','编辑第 ' + (i+1) + ' 条');
    edit.onclick = jump.ondblclick = () => openEditor(i);
    row.append(jump, edit);
    list.append(row);
  });
  if (!list.childNodes.length) list.append(element('p','','没有待检查的字幕。'));
  $('list').replaceChildren(list);
  $('seek').max = video.hidden ? cues.reduce((n,c) => Math.max(n,c.end,c.start),1) : Math.round(video.duration * 1000);
  active = [];
  $('sub').textContent = '';
  seek(position);
}

function apply(next) {
  pause();
  undo.push(cues);
  if (undo.length > 30) undo.shift();
  cues = next;
  render();
}
$('undo').onclick = () => { pause(); cues = undo.pop(); render(); };
$('all').onclick = () => { onlyIssues = false; render(); };
$('issues').onclick = () => { onlyIssues = true; render(); };
$('columns').onchange = render;
$('fix').onclick = () => {
  const next = CueTrim.repair(cues, options());
  const changed = next.filter((c,i) => c.end !== cues[i].end || c.text !== cues[i].text).length;
  if (!changed) return notify('没有可自动修复的字幕，剩余提示请手动复核。');
  apply(next);
  notify('已调整 ' + changed + ' 条字幕，可撤销。');
};

function openEditor(i) {
  pause();
  editing = i;
  $('editTitle').textContent = '编辑第 ' + (i + 1) + ' 条字幕';
  $('start').value = CueTrim.format(cues[i].start);
  $('end').value = CueTrim.format(cues[i].end);
  $('caption').value = cues[i].text;
  $('error').textContent = '';
  $('editor').showModal();
}
$('cancel').onclick = () => $('editor').close();
$('editForm').onsubmit = event => {
  event.preventDefault();
  try {
    const start = CueTrim.parseTime($('start').value), end = CueTrim.parseTime($('end').value);
    const text = $('caption').value.trim();
    if (end <= start) throw Error('结束时间须晚于开始时间。');
    if (!text || /\n[ \t]*\n/.test(text)) throw Error('请填写字幕，行间不能留空。');
    const cue = {start,end,text};
    CueTrim.parse(CueTrim.serialize([cue]));
    apply(cues.with(editing, cue));
    seek(start);
    $('editor').close();
  } catch (e) { $('error').textContent = '时间格式为 00:00:01,000。' + e.message; }
};

function load(source, name) {
  const parsed = CueTrim.parse(source);
  if (undo.length && !confirm('切换文件会清空当前修改，是否继续？')) return;
  pause();
  cues = parsed;
  $('filename').textContent = name;
  undo = [];
  onlyIssues = false;
  position = 0;
  render();
}
$('demo').onclick = () => load(demo, '海岸末班车.srt');
$('load').onclick = () => $('srt').click();
$('srt').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';
  try {
    const source = new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    load(source, file.name);
  } catch (e) { notify('请检查 UTF-8 SRT 格式。' + e.message); }
};
$('download').onclick = () => {
  const blob = new Blob([CueTrim.serialize(cues)], {type:'text/plain;charset=utf-8'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = $('filename').textContent.replace(/\.srt$/i,'') + '.checked.srt';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
};

function detach() {
  pause();
  video.removeAttribute('src');
  video.load();
  video.hidden = true;
  URL.revokeObjectURL(movieURL);
  movieURL = null;
  $('attach').textContent = '＋ 本地视频';
  $('mode').hidden = false;
  render();
}
$('attach').onclick = () => movieURL ? detach() : $('movie').click();
$('movie').onchange = event => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';
  pause();
  movieURL = URL.createObjectURL(file);
  video.src = movieURL;
};
video.onloadedmetadata = () => {
  if (!movieURL || !Number.isFinite(video.duration)) return;
  video.hidden = false;
  $('mode').hidden = true;
  $('attach').textContent = '移除视频';
  render();
  if (cues.some(c => c.end > video.duration * 1000)) notify('部分字幕超出视频时长。');
};
video.onerror = () => {
  if (!movieURL) return;
  detach();
  notify('无法解码本地视频，请尝试其他格式。');
};
render();
