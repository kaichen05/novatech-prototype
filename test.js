// Run: node tests/test.js   (business rules + page rendering; not a browser click test)
const fs=require('fs'),vm=require('vm'),assert=require('assert'),dir=__dirname+'/../js/';
const store=()=>{const m={};return{getItem:k=>m[k]??null,setItem:(k,v)=>m[k]=String(v),removeItem:k=>delete m[k]}};
const app={innerHTML:''};
const ctx={console,localStorage:store(),sessionStorage:store(),location:{hash:''},window:{},document:{getElementById:i=>i==='app'?app:null}};
vm.createContext(ctx);
vm.runInContext(['data.js','storage.js','app.js'].map(f=>fs.readFileSync(dir+f,'utf8')).join('\n')+`
;globalThis.T=function(assert){
const d={name:'A',desc:'d',features:'f',due:'2099-01-01',budget:1000},ok=(n)=>console.log('PASS',n),proj=id=>JSON.stringify(get('projects',id));
const a=saveRequest('C001',d).id,b=saveRequest('C001',{...d,name:'B'}).id;saveRequest('C001',{...d,name:'A2'},a);
assert(a!==b&&get('requests',b).name==='B');ok('1 multiple requests');
sendProposal(a,{cost:10000,weeks:4,items:'x'});assert.throws(()=>pay('C001',a));respond('C001',a,false,'cheaper');sendProposal(a,{cost:9000,weeks:4,items:'x'});respond('C001',a,true);
assert(!db.projects.some(p=>p.requestId===a));assert.throws(()=>saveRequest('C001',d,a));ok('2 proposal workflow');
const p=pay('C001',a);assert(pay('C001',a).id===p.id&&db.projects.length===3&&p.paid===2700);ok('3 payment, no duplicate');
const one=proj('PRJ-001');saveProject('PRJ-002',{...get('projects','PRJ-002'),manager:'Aisha Rahman'});assert(proj('PRJ-001')===one);ok('4 multiple projects');
const t={name:'n',emp:'E001',due:'2099-01-01',status:'Not Started',progress:0};const id=saveTask(p.id,t).id;assert(get('tasks',id).projectId===p.id);ok('5 assignment');
const other=progress('PRJ-001');saveTask(p.id,{...t,progress:60},id);assert(progress(p.id)===60&&progress('PRJ-001')===other);assert.throws(()=>saveTask(p.id,{...t,progress:101},id));ok('6 progress');
saveTask(p.id,{...t,status:'On Hold',progress:60},id);assert(get('tasks',id).status==='On Hold');saveTask(p.id,{...t,status:'Completed',progress:60},id);assert(get('tasks',id).progress===100);ok('7 status');
load();assert(get('tasks',id).progress===100);ok('8 persistence (reload from storage)');
assert(mine('requests','C002').every(r=>r.clientId==='C002'));assert.throws(()=>saveRequest('C002',d,b));assert.throws(()=>respond('C002',a,true));ok('9 client separation');
addChange('C001',p.id,{desc:'x',reason:'y'});const c=db.changes.at(-1);decide(c.id,'Approved');assert(c.status==='Approved');assert.throws(()=>decide(c.id,'Rejected'));ok('10 change request');
saveProject(p.id,{...p,status:'Completed'});addFeedback('C001',p.id,{rating:5,comment:'ok'});ok('completion and feedback');
const bad=(f)=>assert.throws(f);resetData();
assert(saveTask('PRJ-002',{...t,status:'In Progress',progress:100},'TSK-004').progress===100);bad(()=>saveRequest('C001',{...d,budget:0.001}));bad(()=>saveRequest('C001',{...d,due:'zzz'}));bad(()=>sendProposal('REQ-003',{cost:1,weeks:1e9,items:'x'}));
db.tasks.forEach(x=>x.progress=100);bad(()=>saveProject('PRJ-001',{...get('projects','PRJ-001'),status:'Completed'}));ok('regression checks');
for(const u of ['C001','PM']){login(u);for(const h of [...menus[user.role],'request/REQ-001','project/PRJ-001',u==='PM'?'task/PRJ-001/TSK-001':'reqform/REQ-003']){location.hash='#/'+h;render();assert(!document.getElementById('app').innerHTML.includes('Page unavailable'),h)}}
location.hash='#/project/PRJ-002';login('C001');location.hash='#/project/PRJ-002';render();assert(document.getElementById('app').innerHTML.includes('Page unavailable'));ok('all pages render; foreign URL blocked');
}`,ctx);
ctx.T(assert);
