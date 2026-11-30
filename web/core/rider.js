const athletes = [
  ['player','你',1,'#f6c86a'], ['yu','余青',.96,'#76d7b5'],
  ['he','何川',1.02,'#82b9f2'],['lin','林越',.99,'#df96ce'],['ma','马颂',.95,'#e9a894'],
];
export function createRiders() {
  return athletes.map(([id,name,power,color],index) => ({
    id, name, power, color, position:-index * 2, energy:100, pace:'race',
    fed:false, points:0, finish:null, draft:0, speed:0,
    startOffset:0, started:true, startedAt:0, crossing:null,
    inField:true, stage1Rank:null, stage1Seconds:null, stage1Points:null,
  }));
}
