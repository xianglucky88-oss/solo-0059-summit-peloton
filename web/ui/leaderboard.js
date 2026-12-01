import { finishOrder } from '../core/standings.js';
import { formatClock } from '../core/clock.js';
import { lastSighting, isVisible } from '../core/sight.js';

function riderLine(rider, positionText, badge, extraClass = '') {
  const item = document.createElement('li');
  item.className = extraClass;
  item.textContent = `${rider.name} · ${positionText}${rider.finish !== null ? ` · ${rider.points} 分` : ''}`;
  if (badge) {
    const tag = document.createElement('span');
    tag.className = `sight-tag ${badge.class}`;
    tag.textContent = badge.text;
    item.append(tag);
  }
  return item;
}

function normalBoard(target, state) {
  target.replaceChildren(...finishOrder(state.riders).map(rider => {
    const position = rider.finish === null ? `${Math.max(0, Math.round(rider.position))} m` : formatClock(rider.finish);
    return riderLine(rider, position, null, rider === state.player ? 'me' : '');
  }));
}

// 目视赛列表：分组顺序固定，隐藏车手只给最后目击信息，排序不反映其当前真实位置。
function visualBoard(target, state) {
  const done = state.riders.every(rider => rider.finish !== null);
  if (done) return normalBoard(target, state);
  const opponents = state.riders.filter(rider => rider !== state.player);
  const visible = [], lost = [], unknown = [];
  for (const rider of opponents) {
    if (isVisible(state, state.player.id, rider.id)) visible.push(rider);
    else if (lastSighting(state.sight, state.player.id, rider.id)) lost.push(rider);
    else unknown.push(rider);
  }
  visible.sort((a, b) => b.position - a.position); // 当前看得见，先后是合法观察
  lost.sort((a, b) => {
    const ta = lastSighting(state.sight, state.player.id, a.id).time;
    const tb = lastSighting(state.sight, state.player.id, b.id).time;
    return tb - ta || a.id.localeCompare(b.id); // 仅按目击时间，不透露隐藏后的真实先后
  });
  unknown.sort((a, b) => a.id.localeCompare(b.id)); // 名册固定序，不含位置信息

  const nodes = [];
  const player = state.player;
  nodes.push(riderLine(player, `${Math.max(0, Math.round(player.position))} m`, { class:'tag-me', text:'你' }, 'me'));

  const header = text => {
    const item = document.createElement('li');
    item.className = 'group-head';
    item.textContent = text;
    return item;
  };
  nodes.push(header(`当前看见（${visible.length}）`));
  for (const rider of visible) nodes.push(riderLine(rider, `${Math.max(0, Math.round(rider.position))} m`, { class:'tag-visible', text:'看见' }, 'sight-visible'));
  nodes.push(header(`曾经看见（${lost.length}）`));
  for (const rider of lost) {
    const seen = lastSighting(state.sight, state.player.id, rider.id);
    const item = riderLine(rider, `最后目击 ${Math.max(0, Math.round(seen.at))} m · ${formatClock(seen.time)}`, { class:'tag-lost', text:'失联' }, 'sight-lost');
    nodes.push(item);
  }
  nodes.push(header(`还没见过（${unknown.length}）`));
  for (const rider of unknown) nodes.push(riderLine(rider, '位置未知', { class:'tag-unknown', text:'未见' }, 'sight-unknown'));
  target.replaceChildren(...nodes);
}

export function leaderboard(target, state) {
  if (state.mode === 'visual') visualBoard(target, state);
  else normalBoard(target, state);
}
