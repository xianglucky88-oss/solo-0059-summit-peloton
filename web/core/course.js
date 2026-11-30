const summitEntry = at => at - 70;
export const course = {
  length: 3200,
  grades: [[0,.012],[540,.061],[1090,-.045],[1630,.027],[2150,.076],[2650,-.038],[3000,.009]],
  summits: [
    { at:1090, entry:summitEntry(1090), name:'松径山口' },
    { at:2650, entry:summitEntry(2650), name:'北坡峰顶' },
  ],
  feed: { start:1470, end:1680 },
};
