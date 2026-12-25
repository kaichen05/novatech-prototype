const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const rm=v=>'RM'+Number(v).toLocaleString('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2});
let user=JSON.parse(sessionStorage.getItem('nt_user')||'null');
const isPM=()=>user.role==='pm';
const badge=s=>`<span class="badge ${/Completed|Approved|Converted|Active|Paid/.test(s)?'ok':/Reject|Revision|Hold/.test(s)?'red':''}">${esc(s)}</span>`;
const bar=n=>`<div class="bar"><i style="width:${n}%"></i></div>${n}%`;
const card=(h,b)=>`<section class="card"><h2>${h}</h2>${b}</section>`;
const table=(heads,rows)=>rows.length?`<table><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</table>`:'<p>No records yet.</p>';
const link=(href,label)=>`<a href="#/${href}">${esc(label)}</a>`;
const stats=o=>`<div class="stats">${Object.entries(o).map(([k,v])=>`<div class="card">${k}<b>${v}</b></div>`).join('')}</div>`;
const btn=(label,call,cls='')=>`<button type="button" class="${cls}" onclick="${call}">${label}</button>`;
// field: [key,label,value,type or options]
const field=([k,l,v='',t='text'])=>`<label>${l}${Array.isArray(t)?`<select name="${k}">${t.map(o=>{const[a,b]=Array.isArray(o)?o:[o,o];return`<option value="${esc(a)}" ${a==v?'selected':''}>${esc(b)}</option>`}).join('')}</select>`:t==='area'?`<textarea name="${k}" required>${esc(v)}</textarea>`:`<input name="${k}" type="${t}" value="${esc(v)}" ${t==='number'?'step="any" min="0"':''} required>`}</label>`;
let handlers={};
const form=(key,fields,label,fn)=>{handlers[key]=fn;return`<form onsubmit="return submitForm(event,'${key}')">${fields.map(field).join('')}<button>${label}</button></form>`};
function toast(m,err){$('msg')?.remove();const e=document.createElement('div');e.id='msg';e.className=err?'err':'';e.textContent=m;document.body.appendChild(e);setTimeout(()=>e.remove(),4000)}
function run(fn,ok,to){try{load();fn();if(to&&location.hash!=='#/'+to)location.hash='#/'+to;else render();toast(ok)}catch(e){toast(e.message,1)}}
function submitForm(e,key){e.preventDefault();handlers[key](Object.fromEntries(new FormData(e.target)));return false}
function login(id){user=id==='PM'?{role:'pm'}:{role:'client',id};sessionStorage.setItem('nt_user',JSON.stringify(user));location.hash='#/dashboard';render()}
function logout(){user=null;sessionStorage.removeItem('nt_user');location.hash='';render()}

const projectTable=list=>table(['ID','Project','Client','Manager','Status','Progress'],list.map(p=>[p.id,link('project/'+p.id,p.name),esc(get('clients',p.clientId).name),esc(p.manager),badge(p.status),bar(progress(p.id))]));
const requestTable=list=>table(['ID','Project name','Client','Budget','Status'],list.map(r=>[r.id,link('request/'+r.id,r.name),esc(get('clients',r.clientId).name),rm(r.budget),badge(r.status)]));
const taskTable=(list,edit)=>table(['Task','Employee','Due','Status','Progress',...(edit?['Actions']:[])],list.map(t=>[esc(t.name),esc(get('employees',t.emp).name),t.due,badge(t.status),bar(t.progress),...(edit?[link(`task/${t.projectId}/${t.id}`,'Edit')+' '+btn('Delete',`if(confirm('Delete this task?'))run(()=>deleteTask('${t.id}'),'Task deleted')`,'bad')]:[])]));
const changeTable=list=>table(['ID','Project','Date','Change and reason','Status'],list.map(c=>[c.id,c.projectId,c.date,esc(c.desc)+'<br><small>'+esc(c.reason)+'</small>',badge(c.status)+(isPM()&&c.status==='Pending'?'<br>'+['Approved','Rejected'].map(s=>btn(s==='Approved'?'Approve':'Reject',`run(()=>decide('${c.id}','${s}'),'Change request ${s.toLowerCase()}')`,s==='Rejected'?'bad':'')).join(''):'')]));
const finance=list=>table(['Project','Budget','Approved cost','Initial payment','Outstanding','Payment status'],list.map(p=>[link('project/'+p.id,p.name),rm(p.budget),rm(p.cost),rm(p.paid),rm(p.cost-p.paid),badge('Initial Paid')]));

const pages={
dashboard(){
  const R=isPM()?db.requests:mine('requests',user.id),P=isPM()?db.projects:mine('projects',user.id),n=s=>P.filter(p=>p.status===s).length;
  const pending=R.filter(r=>isPM()?['Pending Review','Revision Requested'].includes(r.status):r.status!=='Converted').length;
  return [isPM()?'Management dashboard':'Welcome, '+esc(get('clients',user.id).name),
  stats(isPM()?{'Total projects':P.length,Active:n('Active'),Completed:n('Completed'),'On hold':n('On Hold'),'Pending requests':pending,'Overall progress':(P.length?Math.round(P.reduce((s,p)=>s+progress(p.id),0)/P.length):0)+'%'}:{'Total requests':R.length,'Pending requests':pending,'Confirmed projects':P.length,'Completed projects':n('Completed')})
  +card('Recent requests',requestTable(R.slice(-5).reverse()))+card('Projects and progress',projectTable(P.slice(-5).reverse()))];
},
requests(){return ['Project requests',(isPM()?'':link('reqform','+ Submit new request'))+card(isPM()?'All requests':'My request history',requestTable(isPM()?db.requests:mine('requests',user.id)))]},
reqform(id){
  if(isPM())throw Error('Clients only');const r=id?owned('requests',id,user.id):{};if(id&&r.status!=='Pending Review')throw Error('Locked');
  return [id?'Edit '+id:'Submit new request',card('Request details',form('req',[['name','Project name',r.name],['desc','Description',r.desc,'area'],['budget','Estimated budget (RM)',r.budget,'number'],['due','Expected completion date',r.due,'date'],['features','Required features',r.features,'area']],'Save request',d=>run(()=>saveRequest(user.id,d,id),'Request saved','requests')))];
},
request(id){
  const r=isPM()?get('requests',id):owned('requests',id,user.id),q=r.prop,pj=db.projects.find(p=>p.requestId===id);
  let h=card(esc(r.name),`<p>${badge(r.status)} Client: ${esc(get('clients',r.clientId).name)}</p><p>${esc(r.desc)}</p><p>Features: ${esc(r.features)}<br>Budget: ${rm(r.budget)}. Due: ${r.due}</p>`+(!isPM()&&r.status==='Pending Review'?link('reqform/'+id,'Edit request'):''));
  if(q)h+=card('Proposal',`<p>${badge(q.status)}</p><p>Cost: ${rm(q.cost)}. Duration: ${q.weeks} weeks<br>Deliverables: ${esc(q.items)}</p>${q.note?'<p>Revision note: '+esc(q.note)+'</p>':''}`);
  if(isPM()&&['Pending Review','Proposal Sent','Revision Requested'].includes(r.status))h+=card(q?'Revise proposal':'Prepare proposal',form('prop',[['cost','Proposed cost (RM)',q?.cost??r.budget,'number'],['weeks','Estimated duration (weeks)',q?.weeks,'number'],['items','Deliverables',q?.items,'area']],'Send proposal',d=>run(()=>sendProposal(id,d),'Proposal sent to client')));
  if(!isPM()&&r.status==='Proposal Sent')h+=card('Your decision',btn('Approve proposal',`run(()=>respond(user.id,'${id}',true),'Proposal approved')`)+form('rev',[['note','Revision needed','','area']],'Request revision',d=>run(()=>respond(user.id,id,false,d.note),'Revision requested')));
  if(r.status==='Awaiting Payment')h+=card('Initial payment (simulated)',`<p>Approved cost: ${rm(q.cost)}<br>Initial payment (30%): <b>${rm(Math.round(q.cost*30)/100)}</b><br>Status: ${badge('Unpaid')}</p>`+(isPM()?'':btn('Confirm simulated payment',`run(()=>pay(user.id,'${id}'),'Demo payment confirmed. Project created.')`))+'<p>Demonstration only. No money is transferred.</p>');
  if(pj)h+=card('Confirmed project',`<p>Initial payment ${badge('Paid')} Reference number: ${link('project/'+pj.id,pj.id)}</p>`);
  return [r.id,h];
},
projects(){return ['Project register',card('Projects',projectTable(isPM()?db.projects:mine('projects',user.id)))]},
project(id){
  const p=isPM()?get('projects',id):owned('projects',id,user.id),f=db.feedback.find(x=>x.projectId===id);
  let h=card(esc(p.name),`<p>${badge(p.status)} from ${link('request/'+p.requestId,p.requestId)}. Client: ${esc(get('clients',p.clientId).name)}</p><p>${esc(p.desc)}</p><p>Manager: ${esc(p.manager)}<br>${p.start} to ${p.end}. Budget: ${rm(p.budget)}</p>${bar(progress(id))}`)
  +card('Tasks',(isPM()?link('task/'+id,'+ Create task'):'')+taskTable(db.tasks.filter(t=>t.projectId===id),isPM()));
  if(isPM())h+=card('Edit project',form('proj',[['name','Project name',p.name],['desc','Description',p.desc,'area'],['budget','Budget (RM)',p.budget,'number'],['manager','Project manager',p.manager,db.managers],['start','Start date',p.start,'date'],['end','Expected completion date',p.end,'date'],['status','Status',p.status,['Planning','Active','On Hold','Completed']]],'Save project',d=>run(()=>saveProject(id,d),'Project updated')));
  h+=card('Change requests',changeTable(db.changes.filter(c=>c.projectId===id))+(!isPM()&&p.status!=='Completed'?form('cr',[['desc','Requested change','','area'],['reason','Reason','','area']],'Submit change request',d=>run(()=>addChange(user.id,id,d),'Change request submitted')):''));
  if(p.status==='Completed')h+=card('Client feedback',f?`<p>${f.rating}/5 on ${f.date}: ${esc(f.comment)}</p>`:isPM()?'<p>Waiting for the client.</p>':form('fb',[['rating','Rating (5 is best)',5,[5,4,3,2,1]],['comment','Feedback','','area']],'Submit feedback',d=>run(()=>addFeedback(user.id,id,d),'Thank you for your feedback')));
  return [p.id,h];
},
tasks(){return ['Task management',card('Select a project',table(['Project','Tasks','Actions'],db.projects.map(p=>[link('project/'+p.id,p.id+' '+p.name),db.tasks.filter(t=>t.projectId===p.id).length,link('task/'+p.id,'+ Create task')])))+card('All tasks by project',db.projects.map(p=>`<h2>${esc(p.name)}</h2>`+taskTable(db.tasks.filter(t=>t.projectId===p.id),true)).join(''))]},
task(pid,tid){
  const p=get('projects',pid),t=tid?get('tasks',tid):{progress:0,status:'Not Started'};if(!p||!t||(tid&&t.projectId!==pid))throw Error('Task not found');
  return [(tid?'Edit task in ':'Create task in ')+esc(p.name),card(pid,form('task',[['name','Task name',t.name],['desc','Description',t.desc,'area'],['emp','Assigned employee',t.emp,db.employees.map(e=>[e.id,e.name+', '+e.role])],['due','Due date',t.due,'date'],['status','Status',t.status,['Not Started','In Progress','On Hold','Completed']],['progress','Progress (0 to 100)',t.progress,'number']],'Save task',d=>run(()=>saveTask(pid,d,tid),'Task saved','project/'+pid)))];
},
changes(){return ['Change requests',card('All change requests',changeTable(db.changes))]},
employees(){return ['Employees',card('Employee list',table(['ID','Name','Job role','Department','Tasks'],db.employees.map(e=>[e.id,esc(e.name),e.role,e.dept,db.tasks.filter(t=>t.emp===e.id).length])))]},
clients(){return ['Clients',card('Registered clients',table(['ID','Name','Company'],db.clients.map(c=>[c.id,esc(c.name),esc(c.company)])))+card('Register client',form('cl',[['name','Name'],['company','Company']],'Register client',d=>run(()=>addClient(d),'Client registered')))]},
suppliers(){return ['Suppliers',card('Supplier list',table(['ID','Name','Service','Contact'],db.suppliers.map(s=>[s.id,esc(s.name),esc(s.service),esc(s.contact)])))+card('Add supplier',form('sup',[['name','Name'],['service','Service'],['contact','Contact']],'Add supplier',d=>run(()=>addSupplier(d),'Supplier added')))]},
finance(){return ['Financial records',card('Demonstration figures',finance(db.projects))]},
reports(){
  const P=db.projects,T=db.tasks,sum=k=>P.reduce((s,p)=>s+p[k],0),share=(n,d)=>d?Math.round(n/d*100):0;
  return ['Management reports',stats({'Total projects':P.length,'Total budget':rm(sum('budget')),'Approved cost':rm(sum('cost')),Received:rm(sum('paid')),Outstanding:rm(sum('cost')-sum('paid'))})
  +card('Projects by status',table(['Status','Count','Share'],['Planning','Active','On Hold','Completed'].map(s=>{const n=P.filter(p=>p.status===s).length;return[s,n,bar(share(n,P.length))]})))
  +card('Task completion',`<p>${T.filter(t=>t.status==='Completed').length} of ${T.length} tasks completed</p>`+bar(share(T.filter(t=>t.status==='Completed').length,T.length)))
  +card('Project progress',projectTable(P))];
}};
const menus={client:['dashboard','requests','projects'],pm:['dashboard','clients','requests','projects','tasks','employees','changes','suppliers','finance','reports']};
const icons={dashboard:'▦',clients:'◎',requests:'＋',projects:'◈',tasks:'✓',employees:'♙',changes:'⇄',suppliers:'⬡',finance:'¤',reports:'▥'};
const subtitles={dashboard:'Live view of requests, projects and progress.',requests:'Track each request from submission to confirmed project.',projects:'Schedules, budgets and progress for every confirmed project.',tasks:'Assign work to employees and monitor delivery.',reports:'Portfolio status, task completion and budget summary.'};
const brand='<div class="brand"><div class="logo">N</div><span>NovaTech Solutions</span></div>';
function steps(r){const at={'Pending Review':1,'Revision Requested':1,'Proposal Sent':2,'Awaiting Payment':3,Converted:4}[r.status];return`<div class="steps">${['Request','Proposal','Payment','Project'].map((n,i)=>`<span class="${i<at?'done':''}">${n}</span>`).join('')}</div>`}
const PASS='demo1234';
const accounts=()=>[...db.clients.map(c=>[c.id,c.name,c.id.toLowerCase()+'@novatech.demo']),['PM','Project Manager','pm@novatech.demo']];
function signIn(d){load();const a=accounts().find(x=>x[2]===d.email.trim().toLowerCase());if(!a||d.password!==PASS)return toast('Incorrect email or password',1);login(a[0])}
function fillDemo(email){document.querySelector('[name=email]').value=email;document.querySelector('[name=password]').value=PASS}
function loginPage(){return`<div class="auth"><section class="hero">${brand}<div><h1>IT Project Management System</h1><p>One workspace for requests, proposals, projects and tasks.</p></div><small>Throw-away prototype. Sample data only.</small></section><section class="signin"><div class="card"><h2>Sign in to your workspace</h2>${form('login',[['email','Email address','','email'],['password','Password','','password']],'Sign in',signIn)}<p class="sub">Demo accounts (password ${PASS}). Select one to fill the form.</p>${accounts().map(x=>btn(`${esc(x[1])}<small>${x[2]}</small>`,`fillDemo('${x[2]}')`,'alt demo')).join('')}</div></section></div>`}
function render(){
  load();handlers={};
  if(user&&!isPM()&&!get('clients',user.id)){user=null;sessionStorage.removeItem('nt_user')}
  if(!user){$('app').innerHTML=loginPage();return}
  let [page,a,b]=location.hash.slice(2).split('/');page=page||'dashboard';
  const allowed=[...menus[user.role],'request','project',...(isPM()?['task']:['reqform'])];
  let title,body;
  try{if(!allowed.includes(page))throw Error('You do not have access to this page');[title,body]=pages[page](a,b);if(page==='request')body=steps(get('requests',a))+body}catch(e){title='Page unavailable';body=card('Record or page not found',link('dashboard','Back to dashboard'))}
  $('app').innerHTML=`<header class="top">${brand}<div class="who">${isPM()?'Project Manager':esc(get('clients',user.id).name)}${btn('Sign out','logout()','alt')}</div></header><div class="shell"><nav>${menus[user.role].map(m=>`<a class="${m===({request:'requests',reqform:'requests',project:'projects',task:'tasks'}[page]||page)?'on':''}" href="#/${m}"><span>${icons[m]}</span>${m[0].toUpperCase()+m.slice(1)}</a>`).join('')}${btn('Reset demo data',"if(confirm('Erase all changes and restore sample data?')){resetData();logout()}",'alt')}</nav><main><h1>${title}</h1><p class="sub">${subtitles[page]||'NovaTech IT Project Management System'}</p>${body}<p class="sub">Throw-away prototype. Sample data and simulated payments only.</p></main></div>`;
}
window.onhashchange=()=>{if(user)render()};
render();
