// phase:
//   anchor    racing -> retired（交棒后退出车列）/ failed（接力失败）
//   receiver  waiting（1700m 待命）-> riding（预骑，无尾流）-> racing（交棒后入列车）-> done / failed
const athletes = [
  ['you','你',1,'#f6c86a','player','anchor',0],
  ['lin','林越',.99,'#df96ce','player','receiver',1700],
  ['he','何川',1.02,'#82b9f2','cpu','anchor',-2],
  ['yu','余青',.96,'#76d7b5','cpu','receiver',1700],
];
export function createRiders() {
  return athletes.map(([id,name,power,color,team,role,position]) => ({
    id, name, power, color, team, role, position,
    energy:100, pace:'race', fed:false, points:0, finish:null, draft:0, speed:0,
    phase: role === 'receiver' ? 'waiting' : 'racing',
  }));
}
