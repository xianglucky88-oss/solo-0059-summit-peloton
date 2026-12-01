const athletes = [
  ['player','你',1,'#f6c86a'], ['yu','余青',.96,'#76d7b5'],
  ['he','何川',1.02,'#82b9f2'],['lin','林越',.99,'#df96ce'],['ma','马颂',.95,'#e9a894'],
];
export function createRiders() {
  return athletes.map(([id,name,power,color],index) => ({
    id, name, power, color, position:-index * 2, leg:'out', lane:0, energy:100, pace:'race',
    fed:false, points:0, finish:null, draft:0, speed:0,
    overtake:null, // null=未请求；waiting=等空档；pulling=正在借道；passing=已并肩；done=已超完并回
  }));
}
