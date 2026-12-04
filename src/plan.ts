export type Task = { id: string; title: string; description: string; start: string; end: string; group: string; kind: 'milestone' | 'database' };
export const START = '2026-12-04T18:00:00+08:00';
export const END = '2026-12-05T15:00:00+08:00';
const d4 = (time: string) => `2026-12-04T${time}:00+08:00`;
const d5 = (time: string) => `2026-12-05T${time}:00+08:00`;
const milestone = (id: string, title: string, description: string, start: string, end: string, group: string): Task => ({id,title,description,start,end,group,kind:'milestone'});
export const milestones: Task[] = [
  milestone('stop-original','停止原生产环境服务','确认相关业务服务停止，保留停服记录。',d4('18:00'),d4('19:00'),'停服'),
  milestone('stop-target','停止信创环境服务','确认目标环境停止写入。',d4('18:00'),d4('19:00'),'停服'),
  milestone('cleanup','目标数据库清理','只清空本次迁移范围内的数据，保留结构和索引。',d4('19:00'),d4('19:30'),'数据库'),
  milestone('sync','全量数据库同步','按库同步，逐库记录迁移及验收情况。',d4('22:00'),d5('08:00'),'数据库'),
  milestone('compare','数据对比脚本校验','核对表结构、索引、精确行数并留存差异报告。',d5('08:30'),d5('09:30'),'数据库'),
  milestone('start-original','原生产环境启动','核对启动状态；按计划停止部分发送邮件服务。',d5('09:30'),d5('11:00'),'启动'),
  milestone('start-target','信创环境启动','核对启动状态及邮件任务。',d5('09:30'),d5('11:00'),'启动'),
  milestone('mail','邮件发送验证','执行邮件发送检查并留存结果。',d5('09:30'),d5('10:00'),'启动'),
  milestone('switch','执行域名跳转','记录切换时点及访问验证。',d5('11:00'),d5('11:00'),'切换'),
  milestone('regression','任务验证 · 信创全回归','执行任务及关键业务回归，整理最终验收记录。',d5('11:00'),d5('15:00'),'切换'),
];
export type DatabasePlan={name:string;group:string;migration:Task;verification:Task;command:string};
export const databases: DatabasePlan[] = ['am_imc','am_sso','irms','jda','jt2_workflow','jtzxresearch','pas','peas','sdic_pro','udsapi','udsapi2','workflow_new','report_center'].map((name,index)=>{
  const group=index===12?'源实例 B':'源实例 A';
  return {name,group,migration:{id:`db-migrate-${name}`,title:`${name} 迁移验收`,description:'确认源库全量同步完成。',start:d4('22:00'),end:d5('08:00'),group,kind:'database'},verification:{id:`db-${name}`,title:`${name} 数据一致性验收`,description:'执行核对脚本，确认结构及精确行数一致。',start:d5('08:30'),end:d5('09:30'),group,kind:'database'},command:`python3 db_check.py check --database ${name} --out-dir result-${name}`};
});
export const tasks = [...milestones,...databases.flatMap(db=>[db.migration,db.verification])];
export const clock = (value: string | number) => new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value));
export const dateClock = (value:string) => new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value));
