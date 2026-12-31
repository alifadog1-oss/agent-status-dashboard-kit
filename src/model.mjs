/**
 * Original generic status data contract. No arbitrary task descriptions or identity strings.
 */
export const AGENTS = Object.freeze(['coordinator', 'worker-a', 'worker-b']);
export const TASKS = Object.freeze(['maintenance', 'review', 'delivery']);
export const MAX_SNAPSHOT_BYTES = 65_536;
const LIVE_TTL = 15 * 60_000;
const DEVICE_TTL = 30 * 60_000;
const OUTCOME_TTL = 30 * 60_000;
const FUTURE_TOLERANCE = 30_000;
const STAGES = Object.freeze({
  active: ['planning','working','verification'],
  idle: ['idle'],
  blocked: ['blocked'],
  complete: ['complete'],
  unknown: ['unknown']
});
const invalid = () => { throw new Error('Invalid snapshot'); };

function exact(record, keys) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) invalid();
  if (Object.getPrototypeOf(record) !== Object.prototype && Object.getPrototypeOf(record) !== null) invalid();
  if (Object.keys(record).length !== keys.length || keys.some(key => !Object.hasOwn(record,key))) invalid();
}
function choice(value, choices) {
  if (!choices.includes(value)) invalid();
  return value;
}
function timestamp(value, now) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) invalid();
  const epoch=Date.parse(value);
  if (!Number.isFinite(epoch) || epoch>now+FUTURE_TOLERANCE || new Date(epoch).toISOString()!==value) invalid();
  return value;
}
function nullableTime(value, now) {
  return value===null ? null : timestamp(value, now);
}

function validateAgent(agent, now) {
  exact(agent,['device','activity']);
  exact(agent.device,['status','observedAt']);
  exact(agent.activity,['status','stage','task','helpers','observedAt']);
  const device = {
    status:choice(agent.device.status,['online','offline','unknown']),
    observedAt:timestamp(agent.device.observedAt,now)
  };
  const status = choice(agent.activity.status,Object.keys(STAGES));
  const stage = choice(agent.activity.stage,STAGES[status]);
  const task = choice(agent.activity.task,[null,...TASKS]);
  if (['active','blocked','complete'].includes(status) && task===null) invalid();
  if (['unknown','idle'].includes(status) && task!==null) invalid();
  const helpers=agent.activity.helpers;
  if (!Number.isInteger(helpers) || helpers<0 || helpers>12 || (status!=='active' && helpers!==0)) invalid();
  return {device,activity:{status,stage,task,helpers,observedAt:timestamp(agent.activity.observedAt,now)}};
}

function validateTask(task,now) {
  exact(task,['execution','outcome','checkedAt','incident','lastRunAt']);
  exact(task.incident,['cause','resolution']);
  const cause=choice(task.incident.cause,['none','auth-required','device-offline','validation-failed','missing-input','unknown']);
  const resolution=choice(task.incident.resolution,['none','open','resolved','unknown']);
  if (cause==='none' && resolution!=='none') invalid();
  if (cause!=='none' && resolution==='none') invalid();
  return {
    execution:choice(task.execution,['scheduled','running','finished','failed','paused','unknown']),
    outcome:choice(task.outcome,['verified','partial','not-completed','waiting','not-due','unknown']),
    checkedAt:timestamp(task.checkedAt,now),
    incident:{cause,resolution},
    lastRunAt:nullableTime(task.lastRunAt,now)
  };
}

export function validateSnapshot(input, now=Date.now()) {
  exact(input,['schemaVersion','checkedAt','agents','tasks']);
  if (input.schemaVersion!==1 || !Number.isFinite(now)) invalid();
  exact(input.agents,AGENTS);
  exact(input.tasks,TASKS);
  return {
    schemaVersion:1,
    checkedAt:timestamp(input.checkedAt,now),
    agents:Object.fromEntries(AGENTS.map(key=>[key,validateAgent(input.agents[key],now)])),
    tasks:Object.fromEntries(TASKS.map(key=>[key,validateTask(input.tasks[key],now)]))
  };
}

export function parseSnapshot(bytes, now=Date.now()) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength>MAX_SNAPSHOT_BYTES) invalid();
  let data;
  try { data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)); }
  catch { invalid(); }
  return validateSnapshot(data,now);
}

export function createDemoSnapshot(now=Date.now()) {
  const checkedAt=new Date(now).toISOString();
  const agent=(device, status, stage, task, helpers=0)=>({
    device:{status:device,observedAt:checkedAt},
    activity:{status,stage,task,helpers,observedAt:checkedAt}
  });
  const record=(execution,outcome,cause,resolution,lastRunAt=checkedAt)=>({
    execution,outcome,checkedAt,incident:{cause,resolution},lastRunAt
  });
  return {
    schemaVersion:1,checkedAt,
    agents:{
      coordinator:agent('online','active','verification','maintenance',2),
      'worker-a':agent('online','idle','idle',null),
      'worker-b':agent('offline','blocked','blocked','delivery')
    },
    tasks:{
      maintenance:record('running','partial','none','none'),
      review:record('finished','unknown','none','none'),
      delivery:record('paused','waiting','missing-input','open',null)
    }
  };
}

export function projectSnapshot(input, mode='demo', now=Date.now()) {
  const snapshot=validateSnapshot(input,now);
  choice(mode,['demo','local-file']);
  const expired=(value,ttl)=>now-Date.parse(value)>=ttl;
  const agents=Object.fromEntries(AGENTS.map(key=>{
    const {device,activity}=snapshot.agents[key];
    const deviceStale=expired(device.observedAt,DEVICE_TTL);
    const activityStale=expired(activity.observedAt,LIVE_TTL);
    return [key,{
      device:{...device,status:deviceStale?'unknown':device.status,stale:deviceStale,lastReportedStatus:device.status},
      activity:activityStale
        ? {...activity,status:'unknown',stage:'unknown',task:null,helpers:0,stale:true,lastReportedStatus:activity.status}
        : {...activity,stale:false,lastReportedStatus:activity.status}
    }];
  }));
  const tasks=Object.fromEntries(TASKS.map(key=>{
    const task=snapshot.tasks[key];
    return [key,{...task,historical:expired(task.checkedAt,OUTCOME_TTL)}];
  }));
  return {schemaVersion:1,mode,checkedAt:snapshot.checkedAt,agents,tasks};
}
