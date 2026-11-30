import { logEvent, raceMessage } from './event-log.js';

function record(rider, index, patch) {
  const current = rider.cornerLog.get(index) || { brakeAt:null, coastAt:null, entrySpeed:null, entryTime:null, exitTime:null, runoff:null };
  rider.cornerLog.set(index, { ...current, ...patch });
}

// 汇总每个时间步里车手在弯道前后的动作与抓地结果
export function processCornerEvent(rider, state, next) {
  const { flags } = next;
  for (const [index, corner] of state.course.corners.entries()) {
    if (next.mode === 'brake' && rider.position < corner.at + corner.length && rider.position >= corner.at - 220) {
      const seen = rider.cornerLog.get(index);
      if (!seen || seen.brakeAt === null) record(rider, index, { brakeAt:rider.position });
    }
    if (next.mode === 'coast' && rider.position < corner.at + corner.length && rider.position >= corner.at - 260) {
      const seen = rider.cornerLog.get(index);
      if (!seen || seen.coastAt === null) record(rider, index, { coastAt:rider.position });
    }
  }
  if (flags.entry) record(rider, flags.entry.index, { entrySpeed:flags.entry.speed, entryTime:flags.entry.time });
  if (flags.exit) record(rider, flags.exit.index, { exitTime:flags.exit.time, exitSpeed:flags.exit.speed });
  if (flags.runoff) {
    record(rider, flags.offIndex, { runoff:flags.runoff, runoffAt:rider.position });
    const corner = state.course.corners[flags.offIndex];
    const why = flags.runoff === 'turn-brake' ? '弯中重刹抓地不足，冲出骑行线' : '入弯过快，冲出骑行线';
    logEvent(state, raceMessage(rider, `${corner.name} · ${why}`));
  }
  if (flags.rejoin) {
    const index = rider.off.cornerIndex;
    record(rider, index, { rejoinTime:state.elapsed });
    logEvent(state, raceMessage(rider, '失速后回到正常骑行线'));
  }
}
