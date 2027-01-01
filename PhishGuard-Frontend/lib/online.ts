export type OnlineRow = {
  state:string; cached?:boolean; seconds?:number; analyzed?:number;
  malicious?:number; suspicious?:number; total?:number;
};
export type Reports = {google?: OnlineRow; vt?: OnlineRow};
export function combinedRisk(base:number, reports:Reports) {
  const states = [reports.google?.state, reports.vt?.state];
  return states.includes("hit") ? 3 : states.includes("review") ? Math.max(2,base) : base;
}
