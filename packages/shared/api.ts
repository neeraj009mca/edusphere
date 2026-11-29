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
export async function request<T>(base:string,token:string,path:string,method='GET',body?:Row,signal?:AbortSignal):Promise<T>{
 const response=await fetch(base.replace(/\/$/,'')+'/api/v1'+path,{method,headers:{Authorization:`Bearer ${token}`,Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal,cache:'no-store'});
 if(!response.ok){let message=`Request failed (${response.status})`;try{const error=await response.json();if(typeof error.error==='string')message=error.error;}catch{}throw new Error(message);}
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
