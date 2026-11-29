export type Row = Record<string, unknown>;
export type Membership = {id:string;name:string;role:string;status:string};
export function tenantPath(tenant:string,resource:string):string {
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenant))throw new Error('Invalid tenant');
 if(!/^[a-z][a-z0-9-]*(?:\/[a-z0-9-]+)*$/.test(resource))throw new Error('Invalid resource');
 return `/t/${tenant}/${resource}`;
}
export function rupees(minor:number):string {if(!Number.isSafeInteger(minor))throw new Error('Invalid amount');return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(minor/100);}
export function toMinor(input:string):string {
 if(!/^\d{1,9}(?:\.\d{1,2})?$/.test(input))throw new Error('Enter a positive rupee amount (up to 2 decimals)');
 const [whole,fraction='']=input.split('.');const result=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 if(result<=0||result>100_000_000_000)throw new Error('Amount out of range');return String(result);
}
export class ApiHttpError extends Error {constructor(public readonly status:number,message:string){super(message);}}
export async function request<T>(base:string,token:string,path:string,method='GET',body?:Row,signal?:AbortSignal):Promise<T>{
 const response=await fetch(base.replace(/\/$/,'')+'/api/v1'+path,{method,headers:{Authorization:`Bearer ${token}`,Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal,cache:'no-store'});
 if(!response.ok){let message=`Request failed (${response.status})`;try{const error=await response.json();if(typeof error.error==='string')message=error.error;}catch{}throw new ApiHttpError(response.status,message);}
 return await response.json() as T;
}
export function display(key:string,value:unknown):string{if(value==null)return '—';if(typeof value==='number'&&['amount','paid','outstanding_minor','collected_minor','gross_minor','deductions_minor','net_minor','monthly_minor'].includes(key))return rupees(value);return typeof value==='object'?JSON.stringify(value):String(value);}

// Existing teacher endpoints; no automatic retry of a non-idempotent publish.
function homeworkText(value:string,max:number):string {
 const text=value.trim();
 if(!text||text.length>max)throw new Error('Enter text (maximum '+max+' characters)');
 return text;
}
function homeworkId(value:string):string {
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))throw new Error('Select a valid record');
 return value.toLowerCase();
}
export function teacherHomeworkPayload(classId:string,title:string,body:string,dueDate:string):Row {
 if(!/^\d{4}-\d{2}-\d{2}$/.test(dueDate))throw new Error('Enter a valid due date (YYYY-MM-DD)');
 const date=new Date(dueDate+'T00:00:00Z');
 if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==dueDate)throw new Error('Enter a valid due date (YYYY-MM-DD)');
 return {classId:homeworkId(classId),title:homeworkText(title,150),body:homeworkText(body,4000),dueDate};
}
export async function publishTeacherHomework(base:string,token:string,tenant:string,classId:string,title:string,body:string,dueDate:string,signal?:AbortSignal):Promise<Row>{
 return request<Row>(base,token,tenantPath(tenant,'homework'),'POST',teacherHomeworkPayload(classId,title,body,dueDate),signal);
}
export async function recordTeacherFeedback(base:string,token:string,tenant:string,submissionId:string,feedback:string,signal?:AbortSignal):Promise<Row>{
 return request<Row>(base,token,tenantPath(tenant,`extended/homework-submissions/${homeworkId(submissionId)}/feedback`),'PUT',{feedback:homeworkText(feedback,4000)},signal);
}

// Validate the path before appending encoded query parameters; do not relax tenantPath.
export function tenantQueryPath(tenant:string,resource:string,query:Record<string,string>):string{
 const path=tenantPath(tenant,resource),params=new URLSearchParams(query).toString();
 return params?path+'?'+params:path;
}
export type AccessibleReport={title:string;lines:string[]};
export function studentReportPath(tenant:string,student:string,academicYear:string,format:'pdf'|'json'|'text'='pdf'):string{
 const year=academicYear.trim();if(!year||year.length>30)throw new Error('Enter an academic year label');
 return tenantQueryPath(tenant,'reports/students/'+homeworkId(student)+'/report-card',{academicYear:year,format});
}

export type SchoolAppearance={school_id:string;display_name:string;accent:string;motto:string;initials:string;default_theme:'LIGHT'|'DARK';density:'COMFORTABLE'|'COMPACT'};
export const DEFAULT_ACCENT='#3155a6';
// Preserve the school hue while guaranteeing >=4.5:1 white text on solid controls.
export function readableAccent(input:unknown):string{
 const hex=typeof input==='string'&&/^#[0-9a-f]{6}$/i.test(input)?input.toLowerCase():DEFAULT_ACCENT;
 let rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 const luminance=(c:number[])=>c.map(v=>{const x=v/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((v,x,i)=>v+x*[.2126,.7152,.0722][i],0);
 while((1.05)/(luminance(rgb)+.05)<4.5)rgb=rgb.map(v=>Math.floor(v*.94));
 return '#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('');
}
export function activeAppearance(rows:SchoolAppearance[],selected:string):SchoolAppearance|undefined{
 return rows.find(row=>row.school_id===selected)??(rows.length===1?rows[0]:undefined);
}

/** Full coordinated theme palettes, keyed by the existing persisted school accent.
 * No schema or API change: existing colors continue to work as custom palettes.
 */
export const SCHOOL_THEMES=[
 {name:'Royal Blue',accent:'#3155a6',sidebar:'#13274a',secondary:'#5340a0',description:'Classic academic'},
 {name:'Emerald Green',accent:'#0b766e',sidebar:'#103b37',secondary:'#17664c',description:'Fresh and focused'},
 {name:'Royal Purple',accent:'#6d439c',sidebar:'#32204b',secondary:'#9a366e',description:'Creative and refined'},
 {name:'Crimson Rose',accent:'#a13d4e',sidebar:'#492333',secondary:'#a04f2e',description:'Warm and distinctive'},
 {name:'Amber Gold',accent:'#9a5519',sidebar:'#48301a',secondary:'#84551c',description:'Heritage inspired'},
 {name:'Graphite',accent:'#34465b',sidebar:'#202936',secondary:'#416478',description:'Quiet and modern'},
 {name:'Ocean Blue',accent:'#146c94',sidebar:'#14354f',secondary:'#155a9c',description:'Clean and confident'},
 {name:'Forest Green',accent:'#35633e',sidebar:'#1e3c2b',secondary:'#6b6230',description:'Grounded and natural'},
 {name:'Midnight Indigo',accent:'#4338a8',sidebar:'#25234c',secondary:'#6544a5',description:'Bold and contemporary'},
 {name:'Ruby Red',accent:'#a3263d',sidebar:'#4c1d2a',secondary:'#8b365f',description:'Strong and elegant'},
 {name:'Terracotta',accent:'#a14a32',sidebar:'#492c29',secondary:'#9a5524',description:'Earthy and welcoming'},
 {name:'Deep Plum',accent:'#743b72',sidebar:'#3c263e',secondary:'#4c4d91',description:'Sophisticated and calm'}
] as const;
function mixHex(a:string,b:string,t:number):string{
 return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
}
export function workspaceTheme(input:unknown){
 const raw=typeof input==='string'&&/^#[0-9a-f]{6}$/i.test(input)?input.toLowerCase():DEFAULT_ACCENT;
 const preset=SCHOOL_THEMES.find(p=>p.accent===raw);
 const accent=readableAccent(raw);
 // Sidebar is deliberately very dark; all hero endpoints are safe with white text.
 const sidebar=preset?.sidebar??mixHex(accent,'#101827',.72);
 const secondary=readableAccent(preset?.secondary??mixHex(accent,'#56419b',.42));
 return {name:preset?.name??'Custom palette',accent,sidebar,secondary,canvas:mixHex(accent,'#f9fafc',.95),soft:mixHex(accent,'#ffffff',.90),border:mixHex(accent,'#e5eaf0',.94),darkCanvas:mixHex(sidebar,'#101827',.75),darkPaper:mixHex(sidebar,'#192538',.62)};
}

/** Only administrators can use the pre-V21 endpoints; no fallback on authentication,
 * authorization, transient server failures or malformed responses. */
export async function loadSchoolAppearance(base:string,token:string,tenant:string,admin:boolean,signal?:AbortSignal):Promise<{rows:SchoolAppearance[];legacy:boolean}>{
 try{
  const rows=await request<SchoolAppearance[]>(base,token,tenantPath(tenant,'appearance'),'GET',undefined,signal);
  if(!Array.isArray(rows))throw new Error('Unexpected appearance response');
  return {rows,legacy:false};
 }catch(e){
  if(signal?.aborted||!admin||!(e instanceof ApiHttpError)||![404,405].includes(e.status))throw e;
  const [schools,branding]=await Promise.all([request<Row[]>(base,token,tenantPath(tenant,'schools'),'GET',undefined,signal),request<Row[]>(base,token,tenantPath(tenant,'extended/school-branding'),'GET',undefined,signal)]);
  if(!Array.isArray(schools)||!Array.isArray(branding))throw new Error('Unexpected basic branding response');
  const rows:SchoolAppearance[]=schools.map(s=>{
   const b=branding.find(x=>x.school_id===s.id);
   return {school_id:String(s.id),display_name:String(b?.display_name??s.name),accent:typeof b?.accent==='string'&&/^#[0-9a-f]{6}$/i.test(b.accent)?b.accent:DEFAULT_ACCENT,motto:'School workspace',initials:'E',default_theme:'LIGHT',density:'COMFORTABLE'};
  });
  return {rows,legacy:true};
 }
}
