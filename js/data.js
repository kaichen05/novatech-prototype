function seedData(){
const C=(id,name,company)=>({id,name,company});
const R=(id,clientId,name,budget,status,prop)=>({id,clientId,name,desc:name+' for the client\'s business operations.',budget,due:'2027-05-31',features:'Secure login, reporting, admin panel',status,prop:prop||null});
const P=(cost,weeks,status)=>({cost,weeks,items:'Design, development, testing, training',status,note:''});
const J=(id,requestId,clientId,name,cost,manager,status)=>({id,requestId,clientId,name,desc:name+' delivery project.',budget:cost,cost,paid:Math.round(cost*30)/100,manager,start:'2026-11-02',end:'2027-04-30',status});
const T=(id,projectId,name,emp,progress)=>({id,projectId,name,desc:name,emp,due:'2027-02-15',progress,status:progress===100?'Completed':progress?'In Progress':'Not Started'});
return {
clients:[C('C001','Alex Morgan','Morgan Retail'),C('C002','Jamie Tan','Tan Logistics'),C('C003','Taylor Lim','Lim Healthcare')],
managers:['Priya Nair (Demo PM)','Daniel Wong','Aisha Rahman'],
employees:[['E001','Farah Aziz','UI/UX Designer','Design'],['E002','Kevin Lee','Full-stack Developer','Development'],['E003','Siti Hassan','QA Engineer','Quality'],['E004','Arun Kumar','Database Administrator','Infrastructure']].map(([id,name,role,dept])=>({id,name,role,dept})),
requests:[R('REQ-001','C001','Website Redesign',25000,'Converted',P(24000,16,'Approved')),R('REQ-002','C002','Fleet Tracking App',40000,'Converted',P(38000,20,'Approved')),R('REQ-003','C001','Database Upgrade',12000,'Pending Review'),R('REQ-004','C003','Patient Booking Portal',30000,'Proposal Sent',P(29000,14,'Sent'))],
projects:[J('PRJ-001','REQ-001','C001','Website Redesign',24000,'Priya Nair (Demo PM)','Active'),J('PRJ-002','REQ-002','C002','Fleet Tracking App',38000,'Daniel Wong','Planning')],
tasks:[T('TSK-001','PRJ-001','Wireframes','E001',100),T('TSK-002','PRJ-001','Front-end build','E002',40),T('TSK-003','PRJ-002','Requirements study','E003',20),T('TSK-004','PRJ-002','Database design','E004',0)],
changes:[{id:'CR-001',projectId:'PRJ-001',date:'2026-12-10',desc:'Add a product search filter',reason:'Customer feedback',status:'Pending'}],
feedback:[],suppliers:[{id:'SUP-001',name:'CloudHost Sdn Bhd',service:'Web hosting',contact:'sales@cloudhost.example'}],
seq:{C:3,REQ:4,PRJ:2,TSK:4,CR:1,SUP:1}};
}
