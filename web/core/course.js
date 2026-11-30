export const course = {
  length: 3200,
  grades: [[0,.012],[540,.061],[1090,-.045],[1630,.027],[2150,.076],[2650,-.038],[3000,.009]],
  summits: [{ at:1090, name:'松径山口' }, { at:2650, name:'北坡峰顶' }],
  feed: { start:1470, end:1680 },
  // 松径山口后的下坡弯道：入弯点 1260m，弯长 85m，位于 -4.5% 的下坡段内
  corners: [{ at:1260, length:85, entrySpeed:10.6, name:'松径弯' }],
};
