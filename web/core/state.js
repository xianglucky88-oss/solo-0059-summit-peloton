import { course } from './course.js';
import { createRiders } from './rider.js';
import { buildCourse } from './profile.js';

/**
 * Create a fresh race.  `transition` is the total length (metres) of each
 * smoothing ramp; it is clamped so every ramp stays centred on its own grade
 * change and ramps never overlap.  An options object with `transitionLength`
 * is also accepted.
 */
export function createState(transition = course.transitionLength ?? 0) {
  const requested = typeof transition === 'number' ? transition : transition?.transitionLength;
  const surface = buildCourse(course, requested);
  const riders = createRiders();
  return { course: surface, requestedTransition: requested ?? 0, riders, player:riders[0],
    elapsed:0, running:false, events:[], time:0, slices:0, pacePlan:null,
    summits:new Map(course.summits.map(marker => [marker.at, []])),
  };
}

/** Swap in a new transition length while keeping the riders and race state. */
export function setTransitionLength(state, transition) {
  state.course = buildCourse(course, transition);
  state.requestedTransition = transition;
  return state;
}

export function completed(state) {
  return state.riders.every(rider => rider.finish !== null);
}
