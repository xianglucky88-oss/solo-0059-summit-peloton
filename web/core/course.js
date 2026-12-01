export const course = {
  length: 3200,
  grades: [[0,.012],[540,.061],[1090,-.045],[1630,.027],[2150,.076],[2650,-.038],[3000,.009]],
  summits: [{ at:1090, name:'松径山口' }, { at:2650, name:'北坡峰顶' }],
  feed: { start:1470, end:1680 },
  // Crosswind sectors. `from` is where the wind blows from, so the sheltered
  // side switches at every boundary.
  wind: [
    { start: 0, from: 'left' },
    { start: 1780, from: 'right' },
    { start: 2950, from: 'left' },
  ],
  // Road narrows through the walled section around the feed exit.
  width: 6.4,
  road: [
    { start: 0, width: 6.4 },
    { start: 2470, width: 2.2 },
    { start: 2620, width: 6.4 },
  ],
};
