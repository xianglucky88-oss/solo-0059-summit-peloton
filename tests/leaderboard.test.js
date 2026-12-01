// 最小 DOM 桩，用于在 Node 下验证 leaderboard 渲染分组逻辑，不引入第三方依赖。
class El {
  constructor(tag = 'li') { this.tag = tag; this.className = ''; this.textContent = ''; this.children = []; }
  append(child) { this.children.push(child); }
  replaceChildren(...nodes) { this.children = nodes; }
  get text() { return this.textContent + this.children.map(c => c.text).join(' '); }
}

globalThis.document = {
  createElement: tag => new El(tag),
};

const test = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { createState } = await import('../web/core/state.js');
const { leaderboard } = await import('../web/ui/leaderboard.js');
const { computeVisibility } = await import('../web/core/sight.js');

test.default('目视赛发车前：所有对手都在“当前看见”组', () => {
  const state = createState('visual');
  const target = new El('ol');
  leaderboard(target, state);
  const text = target.children.map(c => c.text).join('\n');
  assert.ok(text.includes('当前看见（4）'));
  assert.ok(text.includes('曾经看见（0）'));
  assert.ok(text.includes('还没见过（0）'));
});

test.default('隔峰失联后进入“曾经看见”，只显示最后目击里程与赛时', () => {
  const state = createState('visual');
  const me = state.player, hidden = state.riders[1];
  me.position = 2600; hidden.position = 2700;
  // 其余车手保持在玩家身边且无遮挡，确保只有 hidden 一人失联
  for (const other of state.riders) {
    if (other !== me && other !== hidden) other.position = 2605;
  }
  state.elapsed = 50;
  state.visible = computeVisibility(state);
  // 手动冻结一份目击档案：40 秒时在 2550 m 见过
  state.sight.get(me.id).set(hidden.id, { at: 2550, elevation: 0, time: 40 });
  const target = new El('ol');
  leaderboard(target, state);
  const lines = target.children.map(c => c.text);
  const entry = lines.find(line => line.includes(hidden.name));
  assert.ok(entry.includes('最后目击 2550 m'));
  assert.ok(entry.includes('0:40.0'));
  assert.ok(entry.includes('失联'));
  // 不允许出现真实当前里程 2700
  assert.ok(!entry.includes('2700'));
  assert.ok(lines.some(line => line.includes('曾经看见（1）')));
  assert.ok(lines.some(line => line.includes('当前看见（3）')));
});

test.default('从未见过的车手只显示“位置未知”，按名册固定序', () => {
  const state = createState('visual');
  const stranger = state.riders[2];
  state.sight.get(state.player.id).delete(stranger.id);
  state.visible = computeVisibility(state);
  state.visible.get(state.player.id).delete(stranger.id);
  const target = new El('ol');
  leaderboard(target, state);
  const entry = target.children.map(c => c.text).find(line => line.includes(stranger.name));
  assert.ok(entry.includes('位置未知'));
  assert.ok(entry.includes('未见'));
});

test.default('全员完赛后恢复真实排名并显示积分', () => {
  const state = createState('visual');
  for (const [i, rider] of state.riders.entries()) {
    rider.finish = 100 + i * 10;
    rider.position = state.course.length;
    rider.points = i;
  }
  const target = new El('ol');
  leaderboard(target, state);
  const lines = target.children.map(c => c.text);
  assert.equal(lines.length, state.riders.length); // 无分组标题
  assert.ok(lines[0].includes(state.riders[0].name));
  assert.ok(lines.every(line => /\d+ 分/.test(line)));
});

test.default('普通赛保持原有单一名单展示', () => {
  const state = createState('normal');
  const target = new El('ol');
  leaderboard(target, state);
  const lines = target.children.map(c => c.text);
  assert.equal(lines.length, state.riders.length);
  assert.ok(!lines.some(line => line.includes('当前看见')));
});
