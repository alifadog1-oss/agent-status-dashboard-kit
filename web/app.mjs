const $=selector=>document.querySelector(selector);
const AGENTS=['coordinator','worker-a','worker-b'];
const TASKS=['maintenance','review','delivery'];
const labels={
  coordinator:'Coordinator', 'worker-a':'Worker A', 'worker-b':'Worker B',
  maintenance:'Maintenance',review:'Review',delivery:'Delivery',
  'not-completed':'Not completed','not-due':'Not due','auth-required':'Authorization required',
  'device-offline':'Device offline','validation-failed':'Validation failed','missing-input':'Missing input',
  online:'Online',offline:'Offline',unknown:'Unknown',active:'Active',idle:'Idle',blocked:'Blocked',
  complete:'Complete',planning:'Planning',working:'Working',verification:'Verification',
  scheduled:'Scheduled',running:'Running',finished:'Finished',failed:'Failed',paused:'Paused',
  verified:'Verified',partial:'Partial',waiting:'Waiting',none:'None',open:'Open',resolved:'Resolved'
};
const nextSteps={
  'auth-required':'Review access in the authorized work tool.',
  'device-offline':'Check the device connection with its owner.',
  'validation-failed':'Inspect the failed verification at the source.',
  'missing-input':'Provide the missing input through the authorized workflow.',
  unknown:'Check the source before taking action.'
};
const word=(value)=>labels[value]??'Unknown';
const time=value=>value ? new Date(value).toLocaleString() : 'Not reported';
function element(tag, className, text) {
  const node=document.createElement(tag);
  if (className) node.className=className;
  if (text!==undefined) node.textContent=text;
  return node;
}
function row(label,value,tone='') {
  const node=element('div','row');
  node.append(element('span','row-label',label),element('strong','value '+tone,value));
  return node;
}
const positive=value=>['online','verified','complete','resolved'].includes(value)?'good':
  ['offline','blocked','failed','open','not-completed'].includes(value)?'alert':
  ['running','active','partial','waiting','paused'].includes(value)?'warn':'neutral';
function character(name,helper=false){
  const button=element('button','character'+(helper?' helper':''));
  button.type='button';
  button.setAttribute('aria-label','Animate '+name+' (decorative only)');
  const robot=element('span','robot');
  robot.setAttribute('aria-hidden','true');
  const head=element('span','robot-head');head.append(element('span','eyes'));
  robot.append(head,element('span','robot-body'),element('span','leg leg-left'),element('span','leg leg-right'));
  button.append(robot);
  button.addEventListener('click',()=>{
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (button.classList.contains('walking')) return;
    button.classList.add('walking');
  });
  button.addEventListener('animationend',event=>{
    if(event.target===button && event.animationName==='walk') button.classList.remove('walking');
  });
  return button;
}
function agentCard(key,record){
  const card=element('article','agent-card');
  card.dataset.key=key;
  const desk=element('div','scene');
  const sceneLabel=element('span','scene-status '+positive(record.activity.status),word(record.activity.status));
  desk.append(sceneLabel,element('span','floor'),element('span','console'),character(word(key)));
  if(record.activity.status==='active'){
    const group=element('div','helpers');
    for(let index=0;index<Math.min(record.activity.helpers,3);index++){
      group.append(character('helper '+(index+1),true));
    }
    desk.append(group);
  }
  const content=element('div','card-body');
  content.append(element('h3','',word(key)),
    row('Device',word(record.device.status),positive(record.device.status)),
    row('Activity',word(record.activity.status),positive(record.activity.status)),
    row('Stage',word(record.activity.stage)),
    row('Task',record.activity.task ? word(record.activity.task) : '—'),
    row('Confirmed helpers',String(record.activity.helpers)),
    element('small','observed','Activity observed '+time(record.activity.observedAt)),
    element('small','observed','Device observed '+time(record.device.observedAt)));
  if(record.activity.stale) content.append(element('p','warning','Activity expired. Last report: '+word(record.activity.lastReportedStatus)+'.'));
  if(record.device.stale) content.append(element('p','warning','Device observation expired.'));
  card.append(desk,content);
  return card;
}
function taskCard(key,record){
  const card=element('article','task-card');
  card.dataset.key=key;
  const title=element('h3','',word(key));
  const body=element('div','task-body');
  body.append(row('Scheduler',word(record.execution),positive(record.execution)),
    row('Output result',word(record.outcome),positive(record.outcome)),
    row('Incident',word(record.incident.resolution),positive(record.incident.resolution)),
    element('small','observed','Result checked '+time(record.checkedAt)));
  if(record.historical) body.append(element('p','warning','Historical result; refresh evidence before acting.'));
  if(record.execution==='finished' && record.outcome==='unknown'){
    body.append(element('p','warning','Run finished, but the output has not been verified.'));
  }
  const details=element('details','details');
  details.append(element('summary','','Evidence and next step'),
    row('Last run',time(record.lastRunAt)),
    row('Cause',word(record.incident.cause)),
    row('Resolution',word(record.incident.resolution)));
  const next=record.incident.resolution==='open' ? nextSteps[record.incident.cause]??nextSteps.unknown :
    record.outcome==='verified' ? 'No action indicated by this report.' :
    'Check the output at its authorized source before marking it complete.';
  details.append(element('p','',next));
  card.append(title,body,details);
  return card;
}

let current=null, etag=null, timer=null, busy=false, filter='all', failure=false;
const rendered=new Map();
// Preserve DOM, focus and expanded detail where unchanged; defer changing focused cards.
function patch(group,keys,records,build){
  let deferred=false;
  for(const key of keys){
    const record=records[key];
    const signature=JSON.stringify(record);
    const saved=rendered.get(key);
    if(saved?.signature===signature) continue;
    if(saved?.node.contains(document.activeElement)){deferred=true;continue;}
    const node=build(key,record);
    if(saved?.node.querySelector('details')?.open){
      const details=node.querySelector('details'); if(details)details.open=true;
    }
    if(saved) saved.node.replaceWith(node); else group.append(node);
    rendered.set(key,{signature,node});
  }
  return deferred;
}
function applyFilter(){
  if(!current) return;
  let count=0;
  for(const key of TASKS){
    const record=current.tasks[key];
    const show=filter==='all'||(filter==='incident'&&record.incident.resolution==='open')||
      (filter==='unverified'&&(record.outcome!=='verified'||record.historical));
    const card=rendered.get(key)?.node;
    if(card)card.hidden=!show;
    if(show)count++;
  }
  $('#empty').hidden=count!==0;
}
function render(model){
  current=model;
  const deferAgents=patch($('#agents'),AGENTS,model.agents,agentCard);
  const deferTasks=patch($('#tasks'),TASKS,model.tasks,taskCard);
  const deferred=deferAgents||deferTasks;
  const active=Object.values(model.agents).filter(a=>a.activity.status==='active').length;
  const verified=Object.values(model.tasks).filter(t=>t.outcome==='verified'&&!t.historical).length;
  const incidents=Object.values(model.tasks).filter(t=>t.incident.resolution==='open').length;
  $('#active-count').textContent=String(active);
  $('#verified-count').textContent=String(verified);
  $('#incident-count').textContent=String(incidents);
  $('#mode').textContent=model.mode==='demo'?'Demo • synthetic data':'Local file • producer-reported';
  $('#banner').textContent=(model.mode==='demo'
    ? 'Demo fixtures are synthetic and expire like real observations. No work is running.'
    : 'Local file reports are supplied by your producer; the dashboard validates structure and freshness, not the work itself.')
    +(deferred?' Focused cards will refresh after leaving them.':'');
  $('#updated').textContent='Snapshot '+time(model.checkedAt);
  applyFilter();
  return deferred;
}
function statusError(){
  failure=true;
  $('#banner').textContent='Snapshot unavailable. Retained cards show previous observations, not current activity.';
  $('#updated').textContent='Refresh failed';
  $('#active-count').textContent='—'; $('#verified-count').textContent='—'; $('#incident-count').textContent='—';
  document.body.classList.add('snapshot-unavailable');
}
let deferred=false;
async function refresh(){
  if(busy||document.hidden)return;
  busy=true;
  clearTimeout(timer);
  $('#refresh').disabled=true;
  try{
    const response=await fetch('/api/snapshot',{
      method:'GET', credentials:'same-origin',cache:'no-store',
      headers:etag?{'If-None-Match':etag}:{},
      signal:AbortSignal.timeout(5000)
    });
    if(response.status===304 && current){
      if(deferred||failure)deferred=render(current);
    } else {
      if(!response.ok)throw Error('unavailable');
      const model=await response.json();
      if(model.schemaVersion!==1||!['demo','local-file'].includes(model.mode)||!model.agents||!model.tasks)throw Error('unsupported');
      deferred=render(model);
      etag=response.headers.get('ETag');
    }
    failure=false;
    document.body.classList.remove('snapshot-unavailable');
  }catch {statusError();}
  finally{
    busy=false;$('#refresh').disabled=false;
    if(!document.hidden)timer=setTimeout(refresh,failure?30000:15000);
  }
}
for(const button of document.querySelectorAll('[data-filter]')){
  button.addEventListener('click',()=>{
    filter=button.dataset.filter;
    for(const other of document.querySelectorAll('[data-filter]'))other.setAttribute('aria-pressed',String(other===button));
    applyFilter();
  });
}
$('#refresh').addEventListener('click',refresh);
document.addEventListener('visibilitychange',()=>{
  clearTimeout(timer);
  if(!document.hidden)refresh();
});
document.addEventListener('focusout',()=>{
  if(deferred&&current&&!failure)setTimeout(()=>{deferred=render(current);},0);
});
refresh();
