// Data access and business rules (no DOM code here, so it can be tested in Node).
const KEY='novatech_v1';
let db;
function load(){try{db=JSON.parse(localStorage.getItem(KEY))}catch(e){db=null}if(!db){db=seedData();save()}}
function save(){localStorage.setItem(KEY,JSON.stringify(db))}
function resetData(){db=seedData();save()}
const uid=(p,sep='-')=>p+sep+String(++db.seq[p]).padStart(3,'0');
const get=(list,id)=>db[list].find(x=>x.id===id);
const mine=(list,cid)=>db[list].filter(x=>x.clientId===cid);
const must=(ok,msg)=>{if(!ok)throw new Error(msg)};
const text=(d,...keys)=>keys.forEach(k=>must(String(d[k]??'').trim(),'Please fill in: '+k));
const money=v=>{v=Math.round(Number(v)*100)/100;must(Number.isFinite(v)&&v>=1&&v<=1e9,'Amount must be between RM1 and RM1 billion');return v};
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const isDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v));
function owned(list,id,cid){const x=get(list,id);must(x&&x.clientId===cid,'Record not found');return x}
const progress=pid=>{const t=db.tasks.filter(x=>x.projectId===pid);return t.length?Math.round(t.reduce((s,x)=>s+x.progress,0)/t.length):0};

function saveRequest(cid,d,id){
  text(d,'name','desc','features','due');d={name:d.name,desc:d.desc,features:d.features,due:d.due,budget:money(d.budget)};
  must(isDate(d.due),'Enter a valid date');must(d.due>=today(),'Expected completion date cannot be in the past');
  let r;
  if(id){r=owned('requests',id,cid);must(r.status==='Pending Review','This request is locked');Object.assign(r,d)}
  else db.requests.push(r={id:uid('REQ'),clientId:cid,...d,status:'Pending Review',prop:null});
  save();return r;
}
function sendProposal(rid,d){
  const r=get('requests',rid);must(r&&['Pending Review','Proposal Sent','Revision Requested'].includes(r.status),'Proposal is locked');
  text(d,'items');const weeks=Number(d.weeks);must(Number.isInteger(weeks)&&weeks>0&&weeks<=520,'Duration must be 1 to 520 whole weeks');
  r.prop={cost:money(d.cost),weeks,items:d.items,status:'Sent',note:''};r.status='Proposal Sent';save();
}
function respond(cid,rid,approve,note){
  const r=owned('requests',rid,cid);must(r.status==='Proposal Sent','No proposal is waiting for your response');
  if(!approve){must(note&&note.trim(),'Please describe the revision you need');r.prop.note=note}
  r.prop.status=approve?'Approved':'Revision Requested';r.status=approve?'Awaiting Payment':'Revision Requested';save();
}
function pay(cid,rid){
  const r=owned('requests',rid,cid),old=db.projects.find(p=>p.requestId===rid);
  if(old)return old;
  must(r.status==='Awaiting Payment','Approve the proposal before paying');
  const end=new Date(Date.parse(today())+r.prop.weeks*7*864e5).toISOString().slice(0,10);
  const p={id:uid('PRJ'),requestId:rid,clientId:cid,name:r.name,desc:r.desc,budget:r.prop.cost,cost:r.prop.cost,paid:Math.round(r.prop.cost*30)/100,manager:db.managers[0],start:today(),end,status:'Planning'};
  db.projects.push(p);r.status='Converted';save();return p;
}
function saveProject(id,d){
  const p=get('projects',id);must(p,'Project not found');text(d,'name','desc','manager','start','end','status');
  must(isDate(d.start)&&isDate(d.end),'Enter valid dates');must(db.managers.includes(d.manager),'Select a manager');must(['Planning','Active','On Hold','Completed'].includes(d.status),'Select a status');
  must(d.end>=d.start,'Completion date must be on or after the start date');
  if(d.status==='Completed'){const t=db.tasks.filter(x=>x.projectId===id);must(t.length&&t.every(x=>x.progress===100),'All tasks must be completed first');must(!db.changes.some(c=>c.projectId===id&&c.status==='Pending'),'Review all pending change requests first')}
  Object.assign(p,{name:d.name,desc:d.desc,budget:money(d.budget),manager:d.manager,start:d.start,end:d.end,status:d.status});save();
}
function saveTask(pid,d,id){
  const p=get('projects',pid);must(p,'Select a project first');must(p.status!=='Completed','Reopen the completed project before changing tasks');
  text(d,'name','emp','due');must(get('employees',d.emp),'Select an employee');
  must(isDate(d.due),'Enter a valid due date');must(['Not Started','In Progress','On Hold','Completed'].includes(d.status),'Select a status');
  let n=Number(d.progress);must(String(d.progress).trim()!==''&&n>=0&&n<=100,'Progress must be from 0 to 100');
  let t=id&&get('tasks',id);must(!id||(t&&t.projectId===pid),'Task does not belong to this project');
  let s=d.status;const old=t?t.status:'Not Started';
  if(s!==old){if(s==='Completed')n=100;else if(s==='Not Started')n=0;else if(n===100&&old==='Completed')n=99}
  if(n===100)s='Completed';else if(s!=='On Hold')s=n>0?'In Progress':'Not Started';
  if(!t)db.tasks.push(t={id:uid('TSK'),projectId:pid});
  Object.assign(t,{name:d.name,desc:d.desc||'',emp:d.emp,due:d.due,progress:n,status:s});save();return t;
}
function deleteTask(id){const t=get('tasks',id);must(t,'Task not found');must(get('projects',t.projectId).status!=='Completed','Project is completed');db.tasks=db.tasks.filter(x=>x!==t);save()}
function addChange(cid,pid,d){
  const p=owned('projects',pid,cid);must(p.status!=='Completed','Project is already completed');text(d,'desc','reason');
  db.changes.push({id:uid('CR'),projectId:pid,date:today(),desc:d.desc,reason:d.reason,status:'Pending'});save();
}
function decide(id,status){const c=get('changes',id);must(c&&c.status==='Pending','Already reviewed');c.status=status;save()}
function addFeedback(cid,pid,d){
  const p=owned('projects',pid,cid);must(p.status==='Completed','Feedback opens when the project is completed');
  must(!db.feedback.some(f=>f.projectId===pid),'Feedback already submitted');text(d,'comment');
  const rating=Number(d.rating);must(Number.isInteger(rating)&&rating>=1&&rating<=5,'Rating must be 1 to 5');
  db.feedback.push({projectId:pid,rating,comment:d.comment,date:today()});save();
}
function addClient(d){text(d,'name','company');db.clients.push({id:uid('C',''),name:d.name,company:d.company});save()}
function addSupplier(d){text(d,'name','service','contact');db.suppliers.push({id:uid('SUP'),name:d.name,service:d.service,contact:d.contact});save()}
