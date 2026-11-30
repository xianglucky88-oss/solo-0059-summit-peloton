const athletes = [
  ['player','你',1,'#f6c86a','home'], ['yu','余青',.96,'#76d7b5','home'],
  ['he','何川',1.02,'#82b9f2','away'],['lin','林越',.94,'#df96ce','away'],
];
export function createRiders() {
  // 发车顺位按索引先后错开：每队都是强手在前、弱手在后
  const grid = [athletes[0], athletes[2], athletes[1], athletes[3]];
  return grid.map(([id,name,power,color,team],index) => ({
    id, name, power, color, team, position:-index * 2, energy:100, pace:'race',
    fed:false, points:0, finish:null, draft:0, speed:0, order:null, leadCap:null,
  }));
}
