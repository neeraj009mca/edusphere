
import {tenantPath,toMinor,SCHOOL_THEMES,type Row} from './api';
export type MobileField={key:string;label?:string;choices?:string[];source?:string;local?:string;valueKey?:string;optional?:boolean;type?:'number'|'money'|'boolean'|'multi';prefill?:string};
export type MobileAction={name:string;method:string;path:string;fields:MobileField[];roles?:string[];uuid?:boolean;confirm?:string;omit?:string[];fixed?:Row;preview?:{commit:string;uuid?:boolean;confirmed:boolean|string;label:string}};
export type MobileModule={key:string;label:string;group:string;roles:string[];read?:string;query?:MobileField[];actions:MobileAction[];description?:string};
const forms:Record<string,{method:string;fields:string[]}>= {
 schools:{method:'POST',fields:['name','code']},classes:{method:'POST',fields:['schoolId','name','academicYear']},students:{method:'POST',fields:['schoolId','classId','admissionNo','name']},staff:{method:'POST',fields:['schoolId','name','employeeNo']},attendance:{method:'PUT',fields:['studentId','day','status']},invoices:{method:'POST',fields:['studentId','reference','amount','dueDate']},payments:{method:'POST',fields:['invoiceId','reference','amount']},exams:{method:'POST',fields:['classId','name','maxMarks']},marks:{method:'PUT',fields:['examId','studentId','earned']},homework:{method:'POST',fields:['classId','title','body','dueDate']},announcements:{method:'POST',fields:['title','body']},memberships:{method:'PUT',fields:['subject','role','active']},'student-access':{method:'POST',fields:['subject','studentId']},'teacher-classes':{method:'POST',fields:['subject','classId']},publish:{method:'POST',fields:['examId']},'edit-student':{method:'PUT',fields:['studentId','name']},'platform-create':{method:'POST',fields:['name','slug','adminSubject']},'platform-status':{method:'PATCH',fields:['tenantId','status']}};
Object.assign(forms,{
 branches:{method:'POST',fields:['schoolId','name','code']},subjects:{method:'POST',fields:['schoolId','name','code']},timetable:{method:'POST',fields:['classId','subjectId','teacherSubject','weekday','startsAt','endsAt']},'library-copies':{method:'POST',fields:['schoolId','title','accessionNo']},'library-loans':{method:'POST',fields:['copyId','studentId','issuedOn','dueOn']},'return-loan':{method:'PUT',fields:['loanId','returnedOn']},inventory:{method:'POST',fields:['schoolId','name','sku']},'stock-movements':{method:'POST',fields:['itemId','delta','reason']},'fee-structures':{method:'POST',fields:['classId','name','amount']},'privacy-requests':{method:'POST',fields:['kind','details']},'privacy-status':{method:'PUT',fields:['requestId','status']}
});
Object.assign(forms,{
 'transport-routes':{method:'POST',fields:['schoolId','name','routeCode']},'transport-vehicles':{method:'POST',fields:['schoolId','routeId','registration','capacity']},'transport-allocations':{method:'POST',fields:['vehicleId','studentId','startedOn']},'transport-close':{method:'PUT',fields:['transportAllocationId','endedOn']},'hostel-rooms':{method:'POST',fields:['schoolId','building','roomNo','capacity']},'hostel-allocations':{method:'POST',fields:['roomId','studentId','startedOn']},'hostel-close':{method:'PUT',fields:['hostelAllocationId','endedOn']},'payroll-records':{method:'POST',fields:['staffId','periodStart','grossMinor','deductionsMinor']},'payroll-approve':{method:'PUT',fields:['payrollId']},'payroll-paid':{method:'PUT',fields:['payrollId','paymentReference']},'attendance-corrections':{method:'POST',fields:['studentId','day','status','reason']}
});
Object.assign(forms,{
 'platform-plans':{method:'POST',fields:['code','version','name','monthlyMinor','studentLimit']},'platform-assign-plan':{method:'POST',fields:['tenantId','planId','reference']},'notification-read':{method:'PUT',fields:['notificationId']},
 'import-preview':{method:'POST',fields:['importKind','schoolId','classId','reference','rows']},'import-commit':{method:'POST',fields:['importKind','schoolId','classId','reference','rows','digest']},
 'student-transitions':{method:'POST',fields:['studentId','classId','reason']},
 'school-branding':{method:'POST',fields:['schoolId','displayName','accent']},'academic-years':{method:'POST',fields:['schoolId','label','startsOn','endsOn']},'period-attendance':{method:'POST',fields:['studentId','day','period','status']},'offline-refunds':{method:'POST',fields:['paymentId','reference','amount','reason']},'homework-submit':{method:'POST',fields:['studentId','homeworkId','body']},'homework-feedback':{method:'PUT',fields:['submissionId','feedback']},'processing-records':{method:'POST',fields:['studentId','noticeVersion','purpose','basis','evidenceReference','guardianVerified']},'consent-withdraw':{method:'PUT',fields:['processingId']},'transport-stops':{method:'POST',fields:['routeId','name','sequenceNo']}
});
const extendedPages=new Set(['student-transitions','school-branding','academic-years','period-attendance','offline-refunds','homework-submissions','processing-records','transport-stops']);
const operationsPages=new Set(['transport-routes','transport-vehicles','transport-allocations','hostel-rooms','hostel-allocations','payroll-records','attendance-corrections']);
const resourcePath=(name:string)=>name==='subscription-history'?'subscription/assignments':extendedPages.has(name)?'extended/'+name:operationsPages.has(name)?'operations/'+name:name;
const actionPath=(page:string,b:Row)=>page==='notification-read'?`notifications/${String(b.notificationId)}/read`:page==='import-preview'?'imports/preview':page==='import-commit'?'imports/commit':page==='homework-submit'?'extended/homework-submissions':page==='homework-feedback'?`extended/homework-submissions/${String(b.submissionId)}/feedback`:page==='consent-withdraw'?`extended/processing-records/${String(b.processingId)}/withdraw`:page==='transport-close'?`operations/transport-allocations/${String(b.transportAllocationId)}/close`:page==='hostel-close'?`operations/hostel-allocations/${String(b.hostelAllocationId)}/close`:['payroll-approve','payroll-paid'].includes(page)?`operations/payroll-records/${String(b.payrollId)}/status`:resourcePath(page);
const noList=new Set(['platform-assign-plan','notification-read','import-preview','import-commit','homework-submit','homework-feedback','consent-withdraw','student-access','teacher-classes','publish','edit-student','platform-create','platform-status','return-loan','privacy-status','transport-close','hostel-close','payroll-approve','payroll-paid']);
const referenceResources:Record<string,string>={notificationId:'notifications',paymentId:'payments',homeworkId:'homework',submissionId:'homework-submissions',processingId:'processing-records',schoolId:'schools',classId:'classes',studentId:'students',invoiceId:'invoices',examId:'exams',subjectId:'subjects',teacherSubject:'memberships',copyId:'library-copies',loanId:'library-loans',itemId:'inventory',requestId:'privacy-requests',routeId:'transport-routes',vehicleId:'transport-vehicles',roomId:'hostel-rooms',staffId:'staff',transportAllocationId:'transport-allocations',hostelAllocationId:'hostel-allocations',payrollId:'payroll-records'};

const admin=['ADMIN'],staff=['ADMIN','TEACHER'],family=['PARENT','STUDENT'],all=['ADMIN','TEACHER','PARENT','STUDENT'];
const label=(s:string)=>s.replace(/[-_]/g,' ').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());
const field=(key:string,extra:Partial<MobileField>={}):MobileField=>({key,...extra});
const fields=(...keys:string[])=>keys.map(k=>field(k));
const select=(key:string,choices:string[])=>field(key,{choices});
const ref=(key:string,source:string,valueKey='id')=>field(key,{source,valueKey});
const local=(key:string,source:string,valueKey='id')=>field(key,{local:source,valueKey});
const number=(key:string)=>field(key,{type:'number'});
const action=(name:string,path:string,fields:MobileField[],extra:Partial<MobileAction>={}):MobileAction=>({name,path,fields,method:'POST',...extra});
const m=(key:string,group:string,roles:string[],read:string|undefined,actions:MobileAction[],extra:Partial<MobileModule>={}):MobileModule=>({key,label:label(key),group,roles,read,actions,...extra});
const groups:Record<string,string[]>={'Organization':['schools','branches','academic-years','classes','subjects','staff','memberships','student-access','teacher-classes'],'Students & learning':['students','edit-student','student-transitions','attendance','attendance-corrections','period-attendance','timetable','exams','marks','publish','homework','homework-submissions','homework-feedback','announcements'],'Finance':['fee-structures','invoices','payments','offline-refunds','subscription-history'],'Resources':['library-copies','library-loans','return-loan','inventory','stock-movements'],'Transport & hostel':['transport-routes','transport-stops','transport-vehicles','transport-allocations','transport-close','hostel-rooms','hostel-allocations','hostel-close'],'Payroll':['payroll-records','payroll-approve','payroll-paid'],'Governance':['privacy-requests','privacy-status','processing-records','consent-withdraw']};
const actionTemplates:Record<string,string>={'edit-student':'students/{studentId}',publish:'exams/{examId}/publish','return-loan':'library-loans/{loanId}/return','privacy-status':'privacy-requests/{requestId}/status','homework-feedback':'extended/homework-submissions/{submissionId}/feedback','consent-withdraw':'extended/processing-records/{processingId}/withdraw','transport-close':'operations/transport-allocations/{transportAllocationId}/close','hostel-close':'operations/hostel-allocations/{hostelAllocationId}/close','payroll-approve':'operations/payroll-records/{payrollId}/status','payroll-paid':'operations/payroll-records/{payrollId}/status'};
function genericField(k:string,page:string):MobileField{
 if(k==='status')return select(k,page==='privacy-status'?['IN_REVIEW','RESOLVED']:['PRESENT','ABSENT','LATE','EXCUSED']);
 if(k==='role')return select(k,['TEACHER','PARENT','STUDENT']);
 if(k==='kind')return select(k,['ACCESS','CORRECTION','ERASURE','GRIEVANCE']);
 if(k==='basis')return select(k,['CONSENT','OTHER_DOCUMENTED_BASIS']);
 if(['active','guardianVerified'].includes(k))return select(k,['true','false']);
 if(k==='weekday')return select(k,['1','2','3','4','5','6','7']);
 if(referenceResources[k])return ref(k,resourcePath(referenceResources[k]),k==='teacherSubject'?'subject':'id');
 if(k==='amount')return field(k,{type:'money',label:'Amount (₹)'});
 return field(k);
}
const generic=Object.entries(groups).flatMap(([group,keys])=>keys.map(key=>{
 const spec=forms[key];return m(key,group,admin,noList.has(key)?undefined:resourcePath(key),spec?[action('Save '+label(key).toLowerCase(),actionTemplates[key]??resourcePath(key),spec.fields.map(k=>genericField(k,key)),{method:spec.method,fixed:key==='payroll-approve'?{status:'APPROVED'}:key==='payroll-paid'?{status:'PAID'}:undefined,confirm:'Review the record before saving. Check existing records before retrying a failed request.'})]:[]);
}));
export const MOBILE_MODULES:MobileModule[]=[
 m('dashboard','Workspace',admin,'dashboard',[]),
 ...generic,
 m('appearance','Organization',admin,'appearance',[action('Save appearance','appearance/{schoolId}',[local('schoolId','$rows','school_id'),field('displayName'),field('accent',{choices:SCHOOL_THEMES.map(t=>t.accent)}),field('motto'),field('initials'),select('defaultTheme',['LIGHT','DARK']),select('density',['COMFORTABLE','COMPACT'])],{method:'PUT',omit:['schoolId']})],{label:'School appearance'}),
 m('front-office','Workspace',admin,'front-office',[
 action('Check in visitor','front-office/visits',[local('schoolId','schools'),...fields('visitorName','purpose','hostName')]),
 action('Check out visitor','front-office/visits/{visitId}/checkout',[local('visitId','visits')],{omit:['visitId'],confirm:'Confirm visitor checkout'}),
 action('Record inquiry','front-office/inquiries',[local('schoolId','schools'),...fields('applicantName','contact','requestedGrade')]),
 action('View follow-ups','front-office/inquiries/{inquiryId}/followups',[local('inquiryId','inquiries')],{method:'GET'}),
 action('Save follow-up','front-office/inquiries/{inquiryId}/followups',[local('inquiryId','inquiries'),field('note'),field('nextContactOn',{optional:true})],{omit:['inquiryId']}),
 action('Convert inquiry','front-office/inquiries/{inquiryId}/convert',[local('inquiryId','inquiries'),field('reference')],{omit:['inquiryId'],confirm:'Create a pending application, not an enrollment.'}),
 action('Close inquiry','front-office/inquiries/{inquiryId}/close',[local('inquiryId','inquiries'),field('reason')],{omit:['inquiryId'],confirm:'Close this inquiry?'})
 ]),
 m('family-services','Workspace',all,'engagement',[
 action('Publish event','engagement/calendar',[local('schoolId','schools'),field('title'),select('kind',['EVENT','HOLIDAY','EXAM','MEETING','OTHER']),...fields('startsOn','endsOn','details')],{roles:admin}),
 action('Cancel event','engagement/calendar/{eventId}/cancel',[local('eventId','calendar')],{roles:admin,omit:['eventId'],confirm:'Cancel this event?'}),
 action('Request student leave','engagement/leaves',[local('studentId','students'),...fields('startsOn','endsOn','reason')],{roles:family}),
 action('Decide leave','engagement/leaves/{leaveId}/decision',[local('leaveId','leaves'),select('status',['APPROVED','REJECTED','CANCELLED']),field('reason')],{roles:admin,method:'PUT',omit:['leaveId']}),
 action('Withdraw leave','engagement/leaves/{leaveId}/cancel',[local('leaveId','leaves')],{roles:family,omit:['leaveId'],confirm:'Withdraw leave?'}),
 action('Offer meeting slot','engagement/slots',[local('classId','classes'),field('startsAt',{label:'Starts at (ISO date/time with +05:30)'}),field('endsAt',{label:'Ends at (ISO date/time with +05:30)'}),field('location')],{roles:['TEACHER']}),
 action('Book meeting','engagement/bookings',[local('studentId','students'),local('slotId','slots')],{roles:['PARENT']}),
 action('Cancel meeting slot','engagement/slots/{slotId}/cancel',[local('slotId','slots')],{roles:staff,omit:['slotId'],confirm:'Cancel this meeting slot?'}),
 action('Cancel booking','engagement/bookings/{bookingId}/cancel',[local('bookingId','bookings')],{roles:['PARENT'],omit:['bookingId'],confirm:'Cancel booking?'}),
 action('Student profile','engagement/students/{studentId}/profile',[local('studentId','students')],{method:'GET',roles:['ADMIN',...family]})
 ]),
 m('fee-billing','Finance',admin,'fee-billing',[action('Preview invoices','fee-billing/preview',[ref('feeStructureId','fee-structures'),field('periodStart',{label:'Billing month start (YYYY-MM-01)'}),field('dueDate')],{preview:{commit:'fee-billing/commit',confirmed:'true',label:'I reviewed the full roster and confirmed no duplicate manual fees.'}})],{label:'Monthly fee billing'}),
 m('student-lifecycle','Students & learning',admin,'student-lifecycle',[
 action('Preview promotion','student-lifecycle/promotions/preview',[local('sourceClassId','classes'),local('targetClassId','classes')],{preview:{commit:'student-lifecycle/promotions/commit',uuid:true,confirmed:true,label:'I reviewed the full roster and approve promotion.'}}),
 action('Document review history','student-lifecycle/documents/{documentId}/reviews',[local('documentId','documents')],{method:'GET'}),
 action('Review document','student-lifecycle/documents/{documentId}/reviews',[local('documentId','documents'),select('decision',['VERIFIED','REJECTED']),...fields('evidenceReference','reason')],{uuid:true,omit:['documentId']})
 ]),
 m('student-credentials','Students & learning',['ADMIN',...family],'student-credentials',[
 action('Issue credential','student-credentials',[local('studentId','students'),select('kind',['BONAFIDE','STUDENT_ID']),...fields('expiresOn','purpose')],{roles:admin,uuid:true}),
 action('Verify credential','student-credentials/{credentialId}',[local('credentialId','credentials')],{method:'GET'}),
 action('View accessible credential','student-credentials/{credentialId}/download?format=json',[local('credentialId','credentials')],{method:'GET'}),
 action('Revoke credential','student-credentials/{credentialId}/revoke',[local('credentialId','credentials'),field('reason')],{roles:admin,omit:['credentialId'],confirm:'Revoke this credential permanently?'})
 ]),
 m('question-bank','Students & learning',staff,'question-bank',[
 action('Create question','question-bank',[local('classId','classes'),local('subjectId','subjects'),select('kind',['DESCRIPTIVE','OBJECTIVE']),select('difficulty',['EASY','MEDIUM','HARD']),...fields('topic','prompt','answer'),number('marks')],{uuid:true}),
 action('Revise question','question-bank',[local('previousVersionId','rows'),local('classId','classes'),local('subjectId','subjects'),select('kind',['DESCRIPTIVE','OBJECTIVE']),select('difficulty',['EASY','MEDIUM','HARD']),...fields('topic','prompt','answer'),number('marks')],{uuid:true}),
 action('Review version','question-bank/{versionId}/review',[local('versionId','rows'),select('decision',['APPROVED','REJECTED']),field('reason')],{roles:admin,omit:['versionId']})
 ],{query:[field('classId',{local:'classes',optional:true}),field('subjectId',{local:'subjects',optional:true})]}),
 m('question-papers','Students & learning',staff,'question-papers',[
 action('Create question paper','question-papers',[local('classId','classes'),local('subjectId','subjects'),...fields('title','instructions'),number('durationMinutes'),field('questionIds',{local:'questions',type:'multi'})],{uuid:true,fixed:{confirmed:true},confirm:'Confirm selected approved questions and their marks.'}),
 action('View paper','question-papers/{paperId}/download?format=json',[local('paperId','papers')],{method:'GET'}),
 action('View confidential marking guide','question-papers/{paperId}/download?format=json&answerKey=true',[local('paperId','papers')],{method:'GET'})
 ],{query:[field('classId',{local:'classes',optional:true}),field('subjectId',{local:'subjects',optional:true})],description:'Choose class and subject in filters to load approved questions.'}),
 m('accounting','Finance',admin,'accounting',[
 action('Create account','accounting/accounts',[local('schoolId','schools'),...fields('code','name'),select('kind',['ASSET','LIABILITY','EQUITY','INCOME','EXPENSE'])],{uuid:true}),
 action('Post journal','accounting/journals',[local('schoolId','schools'),field('postedOn'),local('debitAccount','accounts'),local('creditAccount','accounts'),field('amountMinor',{type:'money',label:'Amount (₹)'}),...fields('reference','memo')],{uuid:true,fixed:{confirmed:true},confirm:'Review both accounts and confirm no duplicate posting.'}),
 action('Reverse journal','accounting/journals/{journalId}/reverse',[local('journalId','journals'),...fields('postedOn','reason')],{uuid:true,omit:['journalId'],fixed:{confirmed:true},confirm:'Confirm reversing entry.'}),
 action('Close period','accounting/close',[local('schoolId','schools'),...fields('through','reason')],{uuid:true,fixed:{confirmed:true},confirm:'Permanently close this accounting period?'})
 ],{query:[field('schoolId',{local:'schools',optional:true}),field('asOf',{optional:true})],description:'Select a school in filters before posting. Manual ledger; no automatic fee posting.'}),
 m('audit','Governance',admin,'audit-search',[],{query:['actor','action','target','from','to'].map(k=>field(k,{optional:true})),description:'Latest matching audit page; use exact filters.'}),
 m('family-privacy','Governance',family.concat('TEACHER'),undefined,[action('Submit privacy request','privacy-requests',[select('kind',['ACCESS','CORRECTION','ERASURE','GRIEVANCE']),field('details')])],{label:'Privacy requests'})
];
export function mobileModules(role:string){return MOBILE_MODULES.filter(m=>m.roles.includes(role))}
export function mobileActions(module:MobileModule,role:string){return module.roles.includes(role)?module.actions.filter(a=>!a.roles||a.roles.includes(role)):[]}
export function mobileActionRequest(tenant:string,role:string,module:MobileModule,a:MobileAction,values:Record<string,string|string[]>,uuid?:string){
 if(!mobileActions(module,role).includes(a))throw new Error('Action not allowed');
 let body:Row={};for(const f of a.fields){const raw=values[f.key]??'';if(!f.optional&&(!raw||Array.isArray(raw)&&!raw.length||typeof raw==='string'&&!raw.trim()))throw new Error('Complete '+(f.label??label(f.key)));
 if(f.choices&&!f.choices.includes(String(raw)))throw new Error('Select a valid '+f.key);
 if(f.type==='multi'){if(!Array.isArray(raw)||raw.length>50)throw new Error('Select 1–50 records');body[f.key]=raw;}
 else if(f.type==='money'){const amount=toMinor(String(raw));body[f.key]=f.key==='amountMinor'?Number(amount):amount;}
 else if(f.type==='number'){if(!/^\d+$/.test(String(raw))||!Number.isSafeInteger(Number(raw)))throw new Error('Enter a whole number');body[f.key]=Number(raw);}
 else body[f.key]=String(raw).trim();
 }
 const path=a.path.replace(/\{([A-Za-z]+)\}/g,(_,k)=>{const id=String(body[k]);if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))throw new Error('Select a valid record');return id;});
 const [resource,query]=path.split('?');for(const k of a.omit??[])delete body[k];
 body={...body,...a.fixed};if(a.uuid){if(!uuid)throw new Error('Request identifier missing');body.requestId=uuid}
 return {path:tenantPath(tenant,resource)+(query?'?'+query:''),method:a.method,body:a.method==='GET'?undefined:body};
}
