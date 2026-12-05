const assert=require('node:assert/strict');const {test}=require('node:test');const {tenantPath,toMinor,rupees,display,request}=require(process.env.EDU_CLIENT_JS);
const id='00000000-0000-4000-8000-000000000001';
test('tenant path',()=>assert.equal(tenantPath(id,'students'),`/t/${id}/students`));
test('nested path',()=>assert.equal(tenantPath(id,`exams/${id}/publish`),`/t/${id}/exams/${id}/publish`));
test('reject traversal',()=>assert.throws(()=>tenantPath(id,'../students')));
test('reject invalid tenant',()=>assert.throws(()=>tenantPath('bad','students')));
test('reject query injection',()=>assert.throws(()=>tenantPath(id,'students?x=1')));
test('exact decimal',()=>assert.equal(toMinor('12.34'),'1234'));
test('decimal padding',()=>assert.equal(toMinor('1.2'),'120'));
test('whole rupees',()=>assert.equal(toMinor('2'),'200'));
for(const value of ['0','-1','1.123','1e3',' ','1000000000','1,000'])test(`reject amount ${JSON.stringify(value)}`,()=>assert.throws(()=>toMinor(value)));
test('rupees format',()=>assert.equal(rupees(1234),'₹12.34'));
test('reject unsafe amount',()=>assert.throws(()=>rupees(Number.MAX_SAFE_INTEGER+1)));
test('display currency',()=>assert.equal(display('paid',0),'₹0.00'));
test('display null',()=>assert.equal(display('name',null),'—'));
test('client sends bearer and JSON',async()=>{const original=global.fetch;try{global.fetch=async(url,options)=>{assert.equal(url,'https://example.invalid/api/v1/me/memberships');assert.equal(options.headers.Authorization,'Bearer fake');assert.equal(options.body,'{"name":"Demo"}');return new Response('{"id":"ok"}',{status:200})};assert.deepEqual(await request('https://example.invalid/','fake','/me/memberships','POST',{name:'Demo'}),{id:'ok'})}finally{global.fetch=original}});
test('client propagates safe API errors',async()=>{const original=global.fetch;try{global.fetch=async()=>new Response('{"error":"Access denied"}',{status:403});await assert.rejects(request('https://example.invalid','fake','/me/memberships'),/Access denied/)}finally{global.fetch=original}});

const {filterRows,pageRows,attendancePercent,csvRows}=require(require('node:path').join(require('node:path').dirname(process.env.EDU_CLIENT_JS),'view.js'));
const records=[{id:1,name:'Asha',score:20},{id:2,name:'Bina',score:3},{id:3,name:'Amit',score:10}];
test('case insensitive filter',()=>assert.deepEqual(filterRows(records,'  ASHA ','',false),[records[0]]));
test('numeric ascending sort',()=>assert.deepEqual(filterRows(records,'','score',false).map(r=>r.id),[2,3,1]));
test('descending sort',()=>assert.deepEqual(filterRows(records,'','score',true).map(r=>r.id),[1,3,2]));
test('sort does not mutate source',()=>assert.deepEqual(records.map(r=>r.id),[1,2,3]));
test('no matching filter',()=>assert.deepEqual(filterRows(records,'unknown','',false),[]));
test('page clamps high',()=>assert.deepEqual(pageRows(records,99,2),{rows:[records[2]],page:1,pages:2}));
test('page clamps low',()=>assert.equal(pageRows(records,-5,2).page,0));
test('empty page',()=>assert.deepEqual(pageRows([],0,10),{rows:[],page:0,pages:1}));
test('reject invalid page size',()=>assert.throws(()=>pageRows(records,0,0)));
test('attendance calculation',()=>assert.equal(attendancePercent(9,10),90));
test('attendance no data',()=>assert.equal(attendancePercent(0,0),null));
test('attendance impossible values',()=>assert.equal(attendancePercent(11,10),null));
test('attendance invalid integer',()=>assert.equal(attendancePercent(1.5,2),null));
test('collected currency',()=>assert.equal(display('collected_minor',100),'₹1.00'));

test('CSV quotes and commas',()=>assert.equal(csvRows([{name:'A,"B"'}]),'"name"\r\n"A,""B"""'));
test('CSV neutralizes formula',()=>assert.equal(csvRows([{name:'  =1+2'}]),'"name"\r\n"\'  =1+2"'));
test('CSV neutralizes tab and plus',()=>assert.ok(csvRows([{name:'\t+42'}]).includes("'\t+42")));
test('CSV includes later columns',()=>assert.ok(csvRows([{a:'x'},{b:'y'}]).startsWith('"a","b"')));
test('payroll currency',()=>assert.equal(display('net_minor',8000),'₹80.00'));

const {cognitoLogoutUrl}=require(require('node:path').join(require('node:path').dirname(process.env.EDU_CLIENT_JS),'logout.js'));
const endpoint='https://example.auth.ap-south-1.amazoncognito.com/logout';
test('managed mobile logout uses exact registered callback',()=>{const u=new URL(cognitoLogoutUrl(endpoint,'client123','edusphere://oauthredirect'));assert.equal(u.searchParams.get('client_id'),'client123');assert.equal(u.searchParams.get('logout_uri'),'edusphere://oauthredirect')});
test('managed web logout retains HTTPS return',()=>assert.equal(new URL(cognitoLogoutUrl(endpoint,'client123','https://school.example/')).searchParams.get('logout_uri'),'https://school.example/'));
for(const bad of ['http://example.com/logout','https://example.com/login','https://u:p@example.com/logout','https://example.com/logout?client_id=x','https://example.com/logout#bad'])test('reject logout endpoint '+bad,()=>assert.throws(()=>cognitoLogoutUrl(bad,'client123','edusphere://oauthredirect')));
for(const bad of ['http://school.example/','edusphere://other','javascript:alert(1)','https://school.example/?next=bad'])test('reject logout callback '+bad,()=>assert.throws(()=>cognitoLogoutUrl(endpoint,'client123',bad)));
test('reject empty logout client',()=>assert.throws(()=>cognitoLogoutUrl(endpoint,'','edusphere://oauthredirect')));

const {formFieldRequired}=require(require('node:path').join(require('node:path').dirname(process.env.EDU_CLIENT_JS),'view.js'));
test('staff import class is optional for preview and commit',()=>{assert.equal(formFieldRequired('classId','import-preview','STAFF'),false);assert.equal(formFieldRequired('classId','import-commit','STAFF'),false)});
test('student and unselected imports require class',()=>{assert.equal(formFieldRequired('classId','import-preview','STUDENT'),true);assert.equal(formFieldRequired('classId','import-commit',undefined),true)});
test('other fields and ordinary forms remain required',()=>{for(const field of ['importKind','weekday','status','basis','role','schoolId'])assert.equal(formFieldRequired(field,'import-preview','STAFF'),true);assert.equal(formFieldRequired('classId','students','STAFF'),true)});

const {teacherHomeworkPayload,publishTeacherHomework,recordTeacherFeedback}=require(process.env.EDU_CLIENT_JS);
test('teacher homework payload trims text and retains class/date',()=>assert.deepEqual(teacherHomeworkPayload(id,' Practice ',' Answer questions ','2028-02-29'),{classId:id,title:'Practice',body:'Answer questions',dueDate:'2028-02-29'}));
for(const invalid of ['2026-02-29','2026-04-31','2026-13-01','2026-1-01',''])test('reject invalid homework date '+invalid,()=>assert.throws(()=>teacherHomeworkPayload(id,'Title','Body',invalid)));
test('reject malformed homework IDs and empty or oversize text',()=>{for(const args of [['../class','Title','Body'],[id,' ','Body'],[id,'x'.repeat(151),'Body'],[id,'Title','x'.repeat(4001)]])assert.throws(()=>teacherHomeworkPayload(...args,'2026-12-03'))});
test('mobile teacher publishes via existing authenticated endpoint',async()=>{const original=global.fetch;try{const c=new AbortController();let calls=0;global.fetch=async(url,options)=>{calls++;assert.equal(url,`https://example.invalid/api/v1/t/${id}/homework`);assert.equal(options.method,'POST');assert.equal(options.headers.Authorization,'Bearer fake');assert.equal(options.signal,c.signal);assert.deepEqual(JSON.parse(options.body),{classId:id,title:'Title',body:'Body',dueDate:'2026-12-03'});return new Response('{"id":"ok"}',{status:200})};assert.deepEqual(await publishTeacherHomework('https://example.invalid','fake',id,id,'Title','Body','2026-12-03',c.signal),{id:'ok'});assert.equal(calls,1)}finally{global.fetch=original}});
test('mobile feedback uses existing PUT endpoint and preserves conflict',async()=>{const original=global.fetch;try{let calls=0;global.fetch=async(url,options)=>{calls++;assert.equal(url,`https://example.invalid/api/v1/t/${id}/extended/homework-submissions/${id}/feedback`);assert.equal(options.method,'PUT');assert.deepEqual(JSON.parse(options.body),{feedback:'Good work'});return new Response('{"error":"Feedback already recorded"}',{status:409})};await assert.rejects(recordTeacherFeedback('https://example.invalid','fake',id,id,' Good work '),/Feedback already recorded/);await assert.rejects(recordTeacherFeedback('https://example.invalid','fake',id,'../bad','Good work'));await assert.rejects(recordTeacherFeedback('https://example.invalid','fake',id,id,' '));assert.equal(calls,1)}finally{global.fetch=original}});
test('uncertain publish is not automatically replayed',async()=>{const original=global.fetch;try{let calls=0;global.fetch=async()=>{calls++;throw new Error('Network interrupted')};await assert.rejects(publishTeacherHomework('https://example.invalid','fake',id,id,'Title','Body','2026-12-03'),/Network interrupted/);assert.equal(calls,1)}finally{global.fetch=original}});

const {tenantQueryPath,studentReportPath}=require(process.env.EDU_CLIENT_JS);
test('encode report year without relaxing resource validation',()=>{assert.equal(studentReportPath(id,id,'2026-27 & test','json'),`/t/${id}/reports/students/${id}/report-card?academicYear=2026-27+%26+test&format=json`);assert.throws(()=>tenantPath(id,'reports?format=json'));assert.throws(()=>studentReportPath(id,'../bad','2026-27'));assert.throws(()=>studentReportPath(id,id,' '))});
test('query encoding does not create a second parameter',()=>assert.equal(tenantQueryPath(id,'grading/schemes',{offset:'1&limit=99'}),`/t/${id}/grading/schemes?offset=1%26limit%3D99`));

const {readableAccent,activeAppearance}=require(process.env.EDU_CLIENT_JS);
test('school accents are CSS-safe and readable on white-text controls',()=>{
 assert.equal(readableAccent('url(evil)'),'#3155a6');
 const l=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
 for(const input of ['#ffffff','#ffff00','#00ff00','#ff0000','#001122','#3155a6']){const color=readableAccent(input);assert.match(color,/^#[0-9a-f]{6}$/);assert.ok(1.05/(l(color)+.05)>=4.5)}
 assert.equal(readableAccent('#001122'),'#001122');
});
test('appearance defaults to sole school; multi-school selection must be explicit',()=>{const a={school_id:'a'},b={school_id:'b'};assert.equal(activeAppearance([a],''),a);assert.equal(activeAppearance([a,b],''),undefined);assert.equal(activeAppearance([a,b],'b'),b);assert.equal(activeAppearance([],'b'),undefined)});

const {SCHOOL_THEMES,workspaceTheme}=require(process.env.EDU_CLIENT_JS);
test('all twelve school themes have unique keys and safe coordinated colors',()=>{
 assert.equal(SCHOOL_THEMES.length,12);
 assert.equal(new Set(SCHOOL_THEMES.map(p=>p.accent)).size,12);
 const l=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
 for(const p of SCHOOL_THEMES){const t=workspaceTheme(p.accent);assert.equal(t.name,p.name);for(const key of ['accent','sidebar','secondary','canvas','soft','border','darkCanvas','darkPaper'])assert.match(t[key],/^#[0-9a-f]{6}$/);for(const key of ['accent','sidebar','secondary'])assert.ok(1.05/(l(t[key])+.05)>=4.5,p.name+' '+key);}
});
test('custom school color produces deterministic safe palette without changing persisted color',()=>{
 const a=workspaceTheme('#fffFFF');assert.equal(a.name,'Custom palette');assert.deepEqual(a,workspaceTheme('#ffffff'));assert.notEqual(a.accent,'#ffffff');assert.deepEqual(workspaceTheme('url(x)'),workspaceTheme('#3155a6'));assert.equal(workspaceTheme('#0b766e').name,'Emerald Green');
});

const {loadSchoolAppearance,ApiHttpError}=require(process.env.EDU_CLIENT_JS);
test('admin old API fallback uses only existing school records and saved accent',async()=>{const original=global.fetch;try{let urls=[];global.fetch=async(url)=>{urls.push(url);if(url.endsWith('/appearance'))return new Response('{}',{status:404});if(url.endsWith('/schools'))return new Response(JSON.stringify([{id,name:'School'}]));return new Response(JSON.stringify([{school_id:id,display_name:'Academy',accent:'#0b766e'},{school_id:'foreign',display_name:'Foreign',accent:'#ffffff'}]));};const result=await loadSchoolAppearance('https://example.invalid','fake',id,true);assert.equal(result.legacy,true);assert.equal(result.rows.length,1);assert.equal(result.rows[0].display_name,'Academy');assert.equal(result.rows[0].accent,'#0b766e');assert.equal(urls.length,3)}finally{global.fetch=original}});
test('appearance fallback never bypasses forbidden, unauthorized or transient failures',async()=>{const original=global.fetch;try{for(const [status,admin] of [[401,true],[403,true],[503,true],[500,true],[404,false]]){let calls=0;global.fetch=async()=>{calls++;return new Response('{}',{status})};await assert.rejects(loadSchoolAppearance('https://example.invalid','fake',id,admin),e=>e instanceof ApiHttpError&&e.status===status);assert.equal(calls,1)}}finally{global.fetch=original}});

const {mobileModules,mobileActions,mobileActionRequest}=require(require('node:path').join(require('node:path').dirname(process.env.EDU_CLIENT_JS),'mobileModules.js'));
test('native catalog exposes administrative workflows without granting family roles admin actions',()=>{const admin=mobileModules('ADMIN');assert.ok(admin.length>=45);assert.equal(mobileModules('PARENT').some(m=>m.key==='accounting'),false);assert.equal(mobileModules('TEACHER').some(m=>m.key==='question-bank'),true);const fam=mobileModules('PARENT').find(m=>m.key==='family-services');assert.equal(mobileActions(fam,'PARENT').some(a=>a.name==='Publish event'),false);assert.equal(mobileActions(fam,'PARENT').some(a=>a.name==='Book meeting'),true);});
test('native actions retain exact tenant paths and typed amount payloads',()=>{const m=mobileModules('ADMIN').find(m=>m.key==='accounting'),a=m.actions.find(a=>a.name==='Post journal');const v={schoolId:id,postedOn:'2026-01-01',debitAccount:id,creditAccount:'00000000-0000-4000-8000-000000000002',amountMinor:'12.34',reference:'R',memo:'Test'};const req=mobileActionRequest(id,'ADMIN',m,a,v,id);assert.equal(req.path,tenantPath(id,'accounting/journals'));assert.equal(req.body.amountMinor,1234);assert.equal(req.body.confirmed,true);assert.throws(()=>mobileActionRequest(id,'PARENT',m,a,v,id));const appearance=mobileModules('ADMIN').find(m=>m.key==='appearance');const p=mobileActionRequest(id,'ADMIN',appearance,appearance.actions[0],{schoolId:id,displayName:'School',accent:'#3155a6',motto:'Learn',initials:'S',defaultTheme:'LIGHT',density:'COMFORTABLE'});assert.equal(p.path,tenantPath(id,'appearance/'+id));assert.equal('schoolId' in p.body,false);});
