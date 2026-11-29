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
