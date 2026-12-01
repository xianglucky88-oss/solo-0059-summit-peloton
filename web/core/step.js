import { completed } from './state.js';
import { freePlan, updateOvertake } from './overtake.js';
import { enforceLaneSpacing, integrate } from './motion.js';
import { awardSummits } from './sprint.js';
import { classifyFinish } from './finish.js';
import { feed } from './feed.js';
import { logEvent } from './event-log.js';

export function step(state, delta) {
  if (!state.running || completed(state) || delta <= 0) return;
  const active = state.riders.filter(rider => rider.finish === null);

  // 1) 本征运动计划（含尾流、配速、按方向取坡度的速度与体耗）
  const plans = new Map(active.map(rider => [rider, freePlan(rider, state, delta)]));

  // 2) 玩家借道超车状态机：决定本量子留在本车道还是借对向车道
  updateOvertake(state, plans);
  const playerPlan = plans.get(state.player);
  if (playerPlan) playerPlan.lane = state.player.lane;

  // 3) 先按本征速度生成计划位置，再用同车道两米间距与禁止穿车约束减速
  for (const [rider, plan] of plans) {
    plan.position = rider.position + (rider.leg === 'out' ? 1 : -1) * plan.speed * delta;
  }
  enforceLaneSpacing(plans);

  // 4) 积分落地，折返处切换 leg/lane，收集山口与终点穿越事件
  const summitCrossings = [], turns = [], finishers = [];
  for (const rider of active) {
    const plan = plans.get(rider);
    const crossings = integrate(rider, plan, state.course, state.elapsed, delta);
    for (const crossing of crossings) {
      if (crossing.kind === 'summit') summitCrossings.push({ rider, at:crossing.at, time:crossing.time });
      else if (crossing.kind === 'turn') turns.push({ rider, time:crossing.time });
      else if (crossing.kind === 'finish') finishers.push({ rider, time:crossing.time });
    }
    if (rider !== state.player && rider.energy < 72) feed(rider, state.course.feed);
  }

  state.elapsed += delta;
  for (const { rider, time } of turns) {
    logEvent(state, `${rider.name} · 抵达北坡峰顶折返`, time);
  }
  awardSummits(state, summitCrossings);
  classifyFinish(state, finishers);
  if (completed(state)) state.running = false;
}
