import { formatClock } from '../core/clock.js';
import { computeOverall, pendingStage2, stageField } from '../core/stage.js';

function item(text, className) {
  const li = document.createElement('li');
  li.textContent = text;
  if (className) li.className = className;
  return li;
}

export function formatOffset(offset) {
  return Number.isInteger(offset) ? String(offset) : String(Math.round(offset * 100) / 100);
}

function startText(entry, state) {
  const first = state.stage1?.results.find(row => row.id === entry.id);
  const stage1 = first?.seconds != null ? `第一站 ${formatClock(first.seconds)}` : '';
  return `${entry.rank}. ${entry.name} · T+${formatOffset(entry.offset)} 秒发车${stage1 ? ` · ${stage1}` : ''}`;
}

function stage1Results(state) {
  return state.stage1.results.map(row =>
    `${row.rank}. ${row.name} · ${formatClock(row.seconds)} · 山顶 ${row.points} 分`);
}

function overallRows(state) {
  const rows = state.overall ?? computeOverall(state);
  return rows.map(row => {
    const parts = [];
    if (row.stage1Seconds != null) parts.push(`第一站 ${formatClock(row.stage1Seconds)}`);
    if (row.stage2Seconds != null) parts.push(`第二站净 ${formatClock(row.stage2Seconds)}`);
    if (row.totalSeconds != null) parts.push(`累计 ${formatClock(row.totalSeconds)}`);
    else parts.push('未完赛');
    return `${row.rank}. ${row.name} · ${parts.join(' · ')}`;
  });
}

function stage2Status(state) {
  return stageField(state).slice()
    .sort((a, b) => (a.startOffset ?? 0) - (b.startOffset ?? 0))
    .map(rider => {
      if (rider.finish !== null) return `${rider.name} · 越线 ${formatClock(rider.crossing)} · 净 ${formatClock(rider.finish)}`;
      if (rider.started) return `${rider.name} · 在赛 ${Math.max(0, rider.position).toFixed(0)} m`;
      return `${rider.name} · T+${formatOffset(rider.startOffset ?? 0)} 秒待发`;
    });
}

export function stagePanel(elements, state) {
  const title = elements.panelTitle, note = elements.panelNote, list = elements.panelList;
  let titleText = '第一站';
  let noteText = '';
  let rows = [];

  if (state.phase === 'stage1') {
    noteText = '五名车手同时出发，山顶按到达顺序计分。';
  } else if (state.phase === 'stage1-results') {
    titleText = '第一站成绩';
    const names = state.stage1.qualifiers
      .map(id => state.stage1.results.find(row => row.id === id)?.name ?? id).join('、');
    noteText = `前四名进入第二站：${names}。`;
    rows = stage1Results(state);
  } else if (state.phase === 'prep' || state.phase === 'stage2-ready') {
    const pending = pendingStage2(state);
    titleText = pending.confirmed ? '第二站发车安排（已确认）' : '第二站发车安排（预览）';
    noteText = pending.confirmed
      ? `首末发车间隔 ${pending.interval} 秒，已连同第一站成绩保留。`
      : `首末发车间隔 ${pending.interval} 秒；第一站第一名先发，其余依次晚发。`;
    rows = pending.starts.map(entry => startText({ ...entry,
      stage1Seconds: state.stage1?.results.find(row => row.id === entry.id)?.seconds }, state));
  } else if (state.phase === 'stage2') {
    titleText = '第二站';
    noteText = `首末发车间隔 ${state.stage2Setup?.interval ?? '—'} 秒，按各自发车时刻计时。`;
    if (state.player.inField === false) noteText += '你未入围，正在观赛。';
    rows = stage2Status(state);
  } else if (state.phase === 'finished') {
    titleText = '总成绩';
    noteText = '累计用时 = 第一站用时 + 第二站净用时；相同则按第一站名次排序。';
    rows = overallRows(state);
  }

  if (title.textContent !== titleText) title.textContent = titleText;
  if (note.textContent !== noteText) note.textContent = noteText;
  list.replaceChildren(...rows.map(text => item(text)));
}
