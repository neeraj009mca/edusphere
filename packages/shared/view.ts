import {display,type Row} from './api';
export function filterRows(rows:Row[],query:string,sort:string,descending:boolean):Row[]{
 const q=query.trim().toLowerCase();const result=rows.filter(r=>!q||Object.entries(r).some(([k,v])=>display(k,v).toLowerCase().includes(q)));
 if(sort)result.sort((a,b)=>{const x=a[sort],y=b[sort];const comparison=typeof x==='number'&&typeof y==='number'?x-y:display(sort,x).localeCompare(display(sort,y),undefined,{numeric:true,sensitivity:'base'});return descending?-comparison:comparison});
 return result;
}
export function pageRows<T>(rows:T[],requested:number,size:number){if(!Number.isInteger(size)||size<1)throw new Error('Invalid page size');const pages=Math.max(1,Math.ceil(rows.length/size));const page=Math.max(0,Math.min(pages-1,Number.isFinite(requested)?Math.floor(requested):0));return {rows:rows.slice(page*size,(page+1)*size),page,pages};}
export function attendancePercent(present:number,marked:number):number|null{if(!Number.isSafeInteger(present)||!Number.isSafeInteger(marked)||marked<=0||present<0||present>marked)return null;return Math.round(100*present/marked);}
// Export only rows already authorized and loaded by the current screen.
// Quote every cell; neutralize spreadsheet formulas, including leading whitespace.
export function csvRows(rows:Row[]):string{
 const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))];
 const cell=(value:string)=>'"'+(/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value)?"'"+value:value).replace(/"/g,'""')+'"';
 return [keys.map(cell).join(','),...rows.map(r=>keys.map(k=>cell(display(k,r[k]))).join(','))].join('\r\n');
}

/** Staff imports do not require a class; every other form field remains required. */
export function formFieldRequired(field:string,formKind:string,importKind:string|undefined):boolean {
 return !(field==='classId'&&formKind.startsWith('import-')&&importKind==='STAFF');
}
