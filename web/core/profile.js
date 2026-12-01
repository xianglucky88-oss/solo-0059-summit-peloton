const EPSILON = 1e-9;
const variantsCache = new WeakMap();

/** Grade of the untouched course, before any transition is laid over it. */
export function baseGradeAt(course, position) {
  let grade = course.grades[0][1];
  for (const [start, value] of course.grades) {
    if (position < start) break;
    grade = value;
  }
  return grade;
}

/** Elevation of the untouched course, before any transition is laid over it. */
export function baseElevationAt(course, position) {
  const limit = Math.max(0, Math.min(course.length, position));
  let elevation = 0;
  for (const [index, [start, grade]] of course.grades.entries()) {
    const end = course.grades[index + 1]?.[0] ?? course.length;
    const span = Math.min(end, limit) - start;
    if (span > 0) elevation += span * grade;
    if (limit <= end) break;
  }
  return elevation;
}

/** Mileages where the original grade changes. */
export function changePoints(course) {
  const points = [];
  for (let index = 1; index < course.grades.length; index++) {
    const at = course.grades[index][0];
    if (at > 0 && at < course.length && course.grades[index][1] !== course.grades[index - 1][1]) points.push(at);
  }
  return points;
}

/** Longest transition that keeps every ramp centred on its own change point without overlaps. */
export function maxTransitionLength(course) {
  const points = changePoints(course);
  let limit = Infinity;
  for (const [index, point] of points.entries()) {
    limit = Math.min(limit, 2 * point, 2 * (course.length - point));
    if (index > 0) limit = Math.min(limit, point - points[index - 1]);
  }
  return Number.isFinite(limit) ? Math.max(0, limit) : 0;
}

/** The value a requested transition length is clamped to. */
export function resolveTransitionLength(course, requested = 0) {
  const numeric = Number(requested);
  return Number.isFinite(numeric) ? Math.max(0, Math.min(maxTransitionLength(course), numeric)) : 0;
}

function linePiece(start, end, elevation0, elevation1, grade) {
  return { kind: 'line', start, end, span: end - start, e0: elevation0, e1: elevation1, grade };
}

/** Exact end elevations and grades; grade eases with zero slope at both ends. */
function blendPiece(start, end, elevation0, elevation1, grade0, grade1) {
  return { kind: 'blend', start, end, span: end - start, e0: elevation0, e1: elevation1, grade0, grade1 };
}

/** Cubic Hermite elevation piece: exact end elevations and exact end grades. */
function hermitePiece(start, end, elevation0, elevation1, grade0, grade1) {
  return { kind: 'hermite', start, end, span: end - start, e0: elevation0, e1: elevation1, grade0, grade1 };
}

function transitionsFor(course, length) {
  const half = length / 2;
  if (half <= EPSILON) return [];
  return changePoints(course).map(center => {
    const incoming = baseGradeAt(course, center - 1e-6);
    const outgoing = baseGradeAt(course, center + 1e-6);
    return { center, half, start: center - half, end: center + half, incoming, outgoing,
      summit: incoming > 0 && outgoing < 0,
      leftElevation: baseElevationAt(course, center - half),
      peakElevation: baseElevationAt(course, center),
      rightElevation: baseElevationAt(course, center + half) };
  });
}

function piecesFor(course, transitions) {
  const pieces = [];
  const points = changePoints(course);
  let at = 0, transitionIndex = 0, pointIndex = 0;
  while (at < course.length - EPSILON) {
    const transition = transitions[transitionIndex];
    if (transition && at >= transition.start - EPSILON && at < transition.end - EPSILON) {
      const start = Math.max(at, transition.start);
      if (transition.summit) {
        // Split at the summit: it keeps its original mileage and elevation, and the
        // grade passes smoothly through zero there instead of forming a step.
        if (start < transition.center - EPSILON) {
          pieces.push(hermitePiece(start, transition.center, baseElevationAt(course, start),
            transition.peakElevation, transition.incoming, 0));
        }
        pieces.push(hermitePiece(transition.center, transition.end, transition.peakElevation,
          baseElevationAt(course, transition.end), 0, transition.outgoing));
      } else {
        pieces.push(blendPiece(start, transition.end, baseElevationAt(course, start),
          baseElevationAt(course, transition.end), transition.incoming, transition.outgoing));
      }
      at = transition.end;
      transitionIndex += 1;
      continue;
    }
    while (pointIndex < points.length && points[pointIndex] <= at + EPSILON) pointIndex += 1;
    let next = course.length;
    if (transition && transition.start > at + EPSILON) next = Math.min(next, transition.start);
    if (pointIndex < points.length) next = Math.min(next, points[pointIndex]);
    if (next <= at + EPSILON) next = course.length;
    pieces.push(linePiece(at, next, baseElevationAt(course, at), baseElevationAt(course, next),
      baseGradeAt(course, (at + next) / 2)));
    at = next;
  }
  return pieces;
}

/** A course whose `pieces` describe the surface actually ridden. */
export function buildCourse(course, requestedLength) {
  const requested = requestedLength === undefined ? (course.transitionLength ?? 0) : requestedLength;
  const length = resolveTransitionLength(course, requested);
  const transitions = transitionsFor(course, length);
  return { ...course, transitions, pieces: piecesFor(course, transitions),
    transitionLength: length, maxTransitionLength: maxTransitionLength(course) };
}

/** Coerce a raw course (or an already built one) to a course with profile pieces. */
export function profileFor(course) {
  if (course.pieces) return course;
  const requested = course.transitionLength ?? 0;
  let variants = variantsCache.get(course);
  if (!variants) { variants = new Map(); variantsCache.set(course, variants); }
  if (!variants.has(requested)) variants.set(requested, buildCourse(course, requested));
  return variants.get(requested);
}

export function pieceAt(course, position) {
  const pieces = course.pieces;
  const x = Math.max(0, Math.min(course.length, position));
  let low = 0, high = pieces.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (x < pieces[middle].end) high = middle; else low = middle + 1;
  }
  return pieces[low];
}

function unitAt(piece, position) {
  return Math.max(0, Math.min(1, (position - piece.start) / piece.span));
}

export function evaluateElevation(piece, position) {
  if (piece.kind === 'line') return piece.e0 + piece.grade * (position - piece.start);
  const u = unitAt(piece, position);
  if (piece.kind === 'blend') {
    // Derivative is grade0 + (grade1 - grade0) * smoothstep(u); exact at both ends.
    const u2 = u * u, u3 = u2 * u;
    return piece.e0 + piece.span * (piece.grade0 * u + (piece.grade1 - piece.grade0) * (u3 - u2 * u2 / 2));
  }
  const u2 = u * u, u3 = u2 * u;
  return piece.e0 * (2 * u3 - 3 * u2 + 1) + piece.e1 * (3 * u2 - 2 * u3)
    + piece.span * (piece.grade0 * (u3 - 2 * u2 + u) + piece.grade1 * (u3 - u2));
}

export function evaluateGrade(piece, position) {
  if (piece.kind === 'line') return piece.grade;
  const u = unitAt(piece, position);
  if (piece.kind === 'blend') return piece.grade0 + (piece.grade1 - piece.grade0) * (3 * u * u - 2 * u * u * u);
  const u2 = u * u;
  return (piece.e1 - piece.e0) * (6 * u - 6 * u2) / piece.span
    + piece.grade0 * (3 * u2 - 4 * u + 1) + piece.grade1 * (3 * u2 - 2 * u);
}

/** Positions/elevations along the ridden surface, sampled densely inside curves. */
export function surfaceSamples(course, step = 2) {
  const profile = profileFor(course);
  const samples = [];
  for (const piece of profile.pieces) {
    const count = Math.max(1, Math.ceil(piece.span / step));
    if (!samples.length) samples.push([piece.start, evaluateElevation(piece, piece.start)]);
    for (let index = 1; index <= count; index++) {
      const position = piece.start + piece.span * index / count;
      samples.push([position, evaluateElevation(piece, position)]);
    }
  }
  return samples;
}
