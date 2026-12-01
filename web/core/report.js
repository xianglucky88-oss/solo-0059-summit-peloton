import { finishOrder, mountainOrder } from './standings.js';

export function raceReport(state) {
  return { courseMeters:state.course.length,
    mode:state.mode,
    finish:finishOrder(state.riders).map(({ id,name,finish,out }) => ({
      id, name, status:finish !== null ? 'finished' : out ? 'eliminated' : 'racing',
      seconds:finish,
      eliminatedAt:out ? out.summit : null,
      eliminatedAtTime:out ? out.time : null,
    })),
    mountains:mountainOrder(state.riders).map(({ id,points }) => ({ id,points })),
    checkpoints:state.course.summits.map(({ at,name }) => {
      const gate = state.gates.get(at);
      return { name,
        arrivals:state.summits.get(at),
        gateOpen:gate.open,
        gateClose:gate.close,
        qualified:gate.passed,
      };
    }),
  };
}
