import { computeOverall } from './stage.js';

export function raceReport(state) {
  const overall = state.overall ?? computeOverall(state);
  return {
    courseMeters: state.course.length,
    scoring: '累计用时 = 第一站用时 + 第二站净用时；第二站净用时 = 越线时刻 - 发车时刻。累计用时相同按第一站名次排序。',
    stage1: state.stage1 ? {
      results: state.stage1.results,
      qualifiers: state.stage1.qualifiers,
      mountains: state.stage1.mountains,
    } : null,
    stage2: state.stage2 ? {
      intervalSeconds: state.stage2.intervalSeconds,
      starts: state.stage2.starts,
      results: state.stage2.results,
      mountains: state.stage2.mountains,
    } : null,
    overall: overall.map(row => ({
      rank: row.rank, id: row.id, name: row.name,
      stage1Rank: row.stage1Rank, stage1Seconds: row.stage1Seconds,
      stage2Start: row.stage2Start, stage2Crossing: row.stage2Crossing,
      stage2Seconds: row.stage2Seconds, totalSeconds: row.totalSeconds,
    })),
  };
}
