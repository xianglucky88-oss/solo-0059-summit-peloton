import { completed } from './state.js';
import { planMotion } from './step-motion.js';
import { crossingTime } from './crossing.js';
import { awardSummits } from './sprint.js';
import { classifyFinish } from './finish.js';
import { feed } from './feed.js';
import { computeVisibility, recordSightings } from './sight.js';
import { flushPendingEvents } from './event-log.js';
export function step(state, delta) {
  if (!state.running || completed(state) || delta <= 0) return;
  // 先用本步开始时的相互视线规划：追击只能基于当前目击，读不到隐藏车手的真实位置。
  if (state.mode === 'visual') state.visible = computeVisibility(state);
  const plans = state.riders.filter(rider => rider.finish === null).map(rider => ({ rider, next:planMotion(rider, state, delta) }));
  const summits = [], finishers = [];
  for (const { rider, next } of plans) {
    const crossing = at => crossingTime(rider.position, next.position - rider.position, state.elapsed, delta, at);
    for (const marker of state.course.summits) {
      const time = crossing(marker.at);
      if (time !== null) summits.push({ rider, marker, time });
    }
    const time = crossing(state.course.length);
    if (time !== null) finishers.push({ rider, time });
    Object.assign(rider, next);
    if (rider !== state.player && rider.energy < 72) feed(rider, state.course.feed);
  }
  state.elapsed += delta;
  awardSummits(state, summits);
  classifyFinish(state, finishers);
  // 移动后按新位置更新每个车手自己视角的目击档案，供下一步追击与界面显示使用。
  if (state.mode === 'visual') {
    state.visible = computeVisibility(state);
    recordSightings(state);
  }
  if (completed(state)) {
    state.running = false;
    flushPendingEvents(state); // 其他车手的山口得分与终点消息此时一并公开
  }
}
