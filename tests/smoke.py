"""Live HTTP integration suite. Use only against the disposable Compose stack."""
import json, urllib.request, urllib.parse, urllib.error, time, uuid, base64, subprocess, os
from datetime import datetime, timedelta, timezone
API='http://localhost:8080'; OIDC='http://localhost:8081/realms/edusphere/protocol/openid-connect/token'; passed=0
def check(ok,desc):
 global passed
 if not ok:raise AssertionError(desc)
 passed+=1;print(f'PASS {passed}: {desc}',flush=True)
def http(path, token=None, method='GET',body=None,expected=200):
 headers={'Accept':'application/json'}
 if token:headers['Authorization']='Bearer '+token
 if body is not None:headers['Content-Type']='application/json'
 req=urllib.request.Request(API+path, data=None if body is None else json.dumps(body).encode(),headers=headers,method=method)
 try:
  with urllib.request.urlopen(req,timeout=15) as r: code=r.status; data=r.read()
 except urllib.error.HTTPError as e:code=e.code;data=e.read()
 check(code==expected,f'{method} {path}: expected {expected}, got {code}')
 return json.loads(data) if data and data.startswith((b'{',b'[')) else None
def pdf(path, token):
 req=urllib.request.Request(API+path,headers={'Authorization':'Bearer '+token,'Accept':'application/pdf'})
 with urllib.request.urlopen(req,timeout=30) as r:
  data=r.read();check(r.status==200 and r.headers.get_content_type()=='application/pdf' and data.startswith(b'%PDF-') and r.headers.get('Cache-Control')=='no-store','Authorized confidential PDF')
def token(name):
 data=urllib.parse.urlencode({'grant_type':'password','client_id':'edusphere-smoke','username':name,'password':'Demo-only-2026!'}).encode()
 with urllib.request.urlopen(OIDC,data,timeout=10) as r:return json.load(r)['access_token']
def subject(t):
 p=t.split('.')[1];return json.loads(base64.urlsafe_b64decode(p+'='*((4-len(p)%4)%4)))['sub']
for i in range(90):
 try:
  with urllib.request.urlopen(API+'/actuator/health',timeout=3) as r:assert json.load(r)['status']=='UP'
  op=token('operator');break
 except Exception:time.sleep(2)
else:raise RuntimeError('Local API/identity did not become ready')
a,b,t,p,st=(token(x) for x in ['admin-a','admin-b','teacher','parent','student'])
root='/api/v1'; suffix=uuid.uuid4().hex[:10]
http(root+'/me/memberships',expected=401)
http(root+'/me/memberships','invalid',expected=401)
# Browser-origin CORS is an actual runtime contract, not a source-only assertion.
def preflight(origin):
 req=urllib.request.Request(API+root+'/me/memberships',method='OPTIONS',headers={'Origin':origin,'Access-Control-Request-Method':'GET','Access-Control-Request-Headers':'authorization,content-type'})
 try:
  with urllib.request.urlopen(req,timeout=10) as r:return r.status,r.headers
 except urllib.error.HTTPError as e:return e.code,e.headers
status,headers=preflight('http://localhost:5173')
check(status==200 and headers.get('Access-Control-Allow-Origin')=='http://localhost:5173' and 'GET' in headers.get('Access-Control-Allow-Methods','') and 'authorization' in headers.get('Access-Control-Allow-Headers','').lower(),'Browser preflight accepts configured web origin and bearer header')
status,headers=preflight('https://untrusted.example.invalid')
check(status==403 and headers.get('Access-Control-Allow-Origin') is None,'Untrusted browser origin rejected')
req=urllib.request.Request(API+root+'/me/memberships',headers={'Origin':'http://localhost:5173','Authorization':'Bearer '+a})
with urllib.request.urlopen(req,timeout=10) as r:check(r.status==200 and r.headers.get('Access-Control-Allow-Origin')=='http://localhost:5173','Authenticated cross-origin API request allowed')

http(root+'/platform/tenants',a,'POST',{'name':'No','slug':'no-'+suffix,'adminSubject':subject(a)},403)
def tenant(name,token_):return http(root+'/platform/tenants',op,'POST',{'name':name,'slug':name.lower().replace(' ','-')+'-'+suffix,'adminSubject':subject(token_)})['id']
ta,tb=tenant('Test Alpha',a),tenant('Test Beta',b)
def path(tenant,resource):return root+'/t/'+tenant+'/'+resource
def add(tenant,who,resource,body):return http(path(tenant,resource),who,'POST',body)['id']
sa=add(ta,a,'schools',{'name':'Alpha school','code':'A'});sb=add(tb,b,'schools',{'name':'Beta school','code':'B'})
ca=add(ta,a,'classes',{'schoolId':sa,'name':'Grade 5','academicYear':'2026-27'});cb=add(tb,b,'classes',{'schoolId':sb,'name':'Grade 5','academicYear':'2026-27'})
ca2=add(ta,a,'classes',{'schoolId':sa,'name':'Grade 6','academicYear':'2026-27'})
student=lambda s,c,n:{'schoolId':s,'classId':c,'admissionNo':n,'name':'Synthetic '+n}
x=add(ta,a,'students',student(sa,ca,'A01'));y=add(ta,a,'students',student(sa,ca2,'A02'));z=add(tb,b,'students',student(sb,cb,'B01'))
http(path(ta,'students'),b,expected=403);http(path(tb,'students'),a,expected=403)
http(path(str(uuid.uuid4()),'students'),a,expected=403)
http(path(ta,'students'),a,'POST',student(sa,cb,'bad'),409)
http(path(ta,'students'),a,'POST',student(sa,ca,'A01'),409)
check({r['id'] for r in http(path(ta,'students'),a)}=={x,y},'Tenant A only sees its own students')
http(path(ta,'students/'+z),a,'PUT',{'name':'forbidden'},404)
# Bounded server-side directory search; no foreign tenant rows or wildcard expansion.
directory=path(ta,'directory/students')
page1=http(directory+'?limit=1',a)
check(len(page1['rows'])==1 and page1['nextOffset']==1,'Server-side first page')
page2=http(directory+'?limit=1&offset=1',a)
check(len(page2['rows'])==1 and page2['nextOffset'] is None and page1['rows'][0]['id']!=page2['rows'][0]['id'],'Stable non-overlapping directory pages')
check({r['id'] for r in page1['rows']+page2['rows']}=={x,y},'Directory returns all and only tenant students')
check([r['id'] for r in http(directory+'?q=a01',a)['rows']]==[x],'Case-insensitive admission number search')
check(not http(directory+'?q=%25',a)['rows'],'Search treats percent literally')
check(not http(directory+'?q=B01',a)['rows'],'Foreign student is not searchable')
http(directory,b,expected=403)
http(directory+'?limit=101',a,expected=400)
http(directory+'?offset=-1',a,expected=400)
http(path(ta,'directory/staff'),a)

for who,role in [(t,'TEACHER'),(p,'PARENT'),(st,'STUDENT')]:http(path(ta,'memberships'),a,'PUT',{'subject':subject(who),'role':role,'active':'true'})
http(path(ta,'teacher-classes'),a,'POST',{'subject':subject(t),'classId':ca})
for who in [p,st]:http(path(ta,'student-access'),a,'POST',{'subject':subject(who),'studentId':x})
http(path(ta,'student-access'),a,'POST',{'subject':subject(st),'studentId':y},409)
http(path(ta,'students'),p,expected=403)
check([r['id'] for r in http(path(ta,'portal'),p)['children']]==[x],'Parent only sees linked child')
check([r['id'] for r in http(path(ta,'portal'),t)['students']]==[x],'Teacher sees assigned class only')
# School engagement: tenant and role scoped calendar, leave, meeting and profile.
eng=path(ta,'engagement')
edate=datetime.now(timezone(timedelta(hours=5,minutes=30))).date()+timedelta(days=2)
event={'schoolId':sa,'title':'School cultural day','kind':'EVENT','startsOn':str(edate),'endsOn':str(edate),'details':'School assembly'}
http(eng,b,expected=403)
http(eng+'/calendar',p,'POST',event,403)
http(eng+'/calendar',a,'POST',{**event,'schoolId':sb},404)
eid=http(eng+'/calendar',a,'POST',event)['id']
for who in [p,st,t]:check(eid in {r['id'] for r in http(eng,who)['calendar']},'Calendar visible to authorized school users')
check(not http(path(tb,'engagement'),b)['calendar'],'Foreign tenant calendar excluded')
http(eng+'/calendar/'+eid+'/cancel',a,'POST',{})
check(not http(eng,p)['calendar'],'Cancelled calendar event hidden from parent')
http(eng+'/calendar/'+eid+'/cancel',a,'POST',{},409)
leave={'studentId':x,'startsOn':str(edate),'endsOn':str(edate),'reason':'Family event'}
http(eng+'/leaves',t,'POST',leave,403)
http(eng+'/leaves',p,'POST',{**leave,'studentId':y},403)
lid=http(eng+'/leaves',p,'POST',leave)['id']
http(eng+'/leaves',st,'POST',leave,409)
check(not http(eng,st)['leaves'],'Other linked user cannot read private leave request')
http(eng+'/leaves/'+lid+'/decision',p,'PUT',{'status':'APPROVED','reason':'Forbidden'},403)
http(eng+'/leaves/'+lid+'/decision',a,'PUT',{'status':'APPROVED','reason':'Approved by office'})
check(http(eng,p)['leaves'][0]['status']=='APPROVED','Parent sees approved leave')
http(eng+'/leaves/'+lid+'/cancel',p,'POST',{},409)
http(eng+'/leaves/'+lid+'/decision',a,'PUT',{'status':'REJECTED','reason':'Invalid transition'},409)
slot={'classId':ca,'startsAt':str(edate)+'T10:00:00+05:30','endsAt':str(edate)+'T10:20:00+05:30','location':'Room 1'}
http(eng+'/slots',p,'POST',slot,403)
http(eng+'/slots',t,'POST',{**slot,'classId':ca2},403)
sid=http(eng+'/slots',t,'POST',slot)['id']
http(eng+'/slots',t,'POST',slot,409)
http(eng+'/bookings',st,'POST',{'slotId':sid,'studentId':x},403)
http(eng+'/bookings',p,'POST',{'slotId':sid,'studentId':y},403)
bid=http(eng+'/bookings',p,'POST',{'slotId':sid,'studentId':x})['id']
http(eng+'/bookings',p,'POST',{'slotId':sid,'studentId':x},409)
check(http(eng,t)['bookings'][0]['id']==bid,'Teacher sees own meeting booking')
http(eng+'/bookings/'+bid+'/cancel',p,'POST',{})
bid2=http(eng+'/bookings',p,'POST',{'slotId':sid,'studentId':x})['id']
http(eng+'/slots/'+sid+'/cancel',t,'POST',{})
check(all(r['cancelled_at'] for r in http(eng,p)['bookings']),'Slot cancellation cancels booking')
http(eng+'/students/'+y+'/profile',p,expected=403)
http(eng+'/students/'+x+'/profile',t,expected=403)
http(eng+'/students/'+z+'/profile',a,expected=404)
check(http(eng+'/students/'+x+'/profile',p)['student']['id']==x,'Linked student profile')

att={'studentId':x,'day':'2026-11-28','status':'PRESENT'}
http(path(ta,'attendance'),t,'PUT',att);http(path(ta,'attendance'),t,'PUT',att)
http(path(ta,'attendance'),t,'PUT',{**att,'status':'ABSENT'},409)
http(path(ta,'attendance'),t,'PUT',{**att,'studentId':y},403)
http(path(ta,'attendance'),p,'PUT',att,403)
check(len(http(path(ta,'attendance'),a))==1,'Attendance retry does not duplicate')
invoice=add(ta,a,'invoices',{'studentId':x,'reference':'fee-1','amount':'10000','dueDate':'2026-12-01'})
payment={'invoiceId':invoice,'reference':'receipt-1','amount':'4000'}
first=http(path(ta,'payments'),a,'POST',payment);second=http(path(ta,'payments'),a,'POST',payment)
check(first['id']==second['id'] and second['replayed'],'Payment retry is idempotent')
# Parallel replays and mixed-tenant requests exercise real connection-pool/RLS isolation.
from concurrent.futures import ThreadPoolExecutor
def concurrent_request(args):
 target,who,method,body=args
 headers={'Accept':'application/json','Authorization':'Bearer '+who}
 if body is not None:headers['Content-Type']='application/json'
 req=urllib.request.Request(API+target,data=None if body is None else json.dumps(body).encode(),headers=headers,method=method)
 try:
  with urllib.request.urlopen(req,timeout=20) as res:return res.status,json.load(res)
 except urllib.error.HTTPError as err:return err.code,None
calls=[(path(ta,'payments'),a,'POST',payment) for _ in range(6)]+[(path(ta,'students'),b,'GET',None),(path(tb,'students'),a,'GET',None),(path(ta,'students'),a,'GET',None),(path(tb,'students'),b,'GET',None)]
with ThreadPoolExecutor(max_workers=10) as pool:out=list(pool.map(concurrent_request,calls))
check(all(code==200 and body['id']==first['id'] and body['replayed'] for code,body in out[:6]),'Concurrent replay returns one existing payment')
check([code for code,_ in out[6:8]]==[403,403],'Concurrent cross-tenant access denied')
check({row['id'] for row in out[8][1]}=={x,y} and {row['id'] for row in out[9][1]}=={z},'Concurrent authorized requests retain their tenant context')

http(path(ta,'payments'),a,'POST',{**payment,'reference':'receipt-2','amount':'6001'},400)
check(http(path(ta,'invoices'),a)[0]['paid']==4000,'Rejected overpayment leaves ledger unchanged')
e=add(ta,a,'exams',{'classId':ca,'name':'Mathematics','maxMarks':'100'})
grading=path(ta,'grading')
grade_body={'schoolId':sa,'code':'STANDARD','version':'1','bands':'0:F,50:C,75:B,90:A'}
http(grading+'/schemes',p,'POST',grade_body,403)
http(grading+'/schemes',a,'POST',{**grade_body,'bands':'50:C'},400)
grade_id=http(grading+'/schemes',a,'POST',grade_body)['id']
check(http(grading+'/schemes',a,'POST',grade_body)['id']==grade_id,'Grading version replay stable')
http(grading+'/schemes',a,'POST',{**grade_body,'bands':'0:F,80:A'},409)
assign_body={'examId':e,'schemeId':grade_id}
assignment=http(grading+'/assignments',a,'POST',assign_body)['id']
check(http(grading+'/assignments',a,'POST',assign_body)['id']==assignment,'Exam grading assignment replay stable')
http(grading+'/assignments',t,'POST',assign_body,403)
http(grading+'/schemes',b,expected=403)
check(not http(path(tb,'grading/schemes'),b),'Other tenant grading versions hidden')
mark={'examId':e,'studentId':x,'earned':'91'}
http(path(ta,'marks'),a,'PUT',{**mark,'earned':'101'},400);http(path(ta,'marks'),a,'PUT',mark)
check(not http(path(ta,'portal'),p)['results'],'Unpublished marks are hidden')
report=path(ta,'reports/students/'+x+'/report-card?academicYear=2026-27')
http(report,p,expected=404)
http(report+'&format=json',p,expected=404)
http(path(ta,'exams/'+e+'/publish'),a,'POST')
pdf(report,a);pdf(report,p);pdf(report,st)
accessible=http(report+'&format=json',p)
check(any('Grade: A (STANDARD v1)' in line for line in accessible['lines']),'Published accessible report uses immutable assigned grade')
check(http(report+'&format=json',st)==accessible,'Student and linked guardian see same report')
http(report+'&format=json',t,expected=403);http(report+'&format=json',b,expected=403)
missing_doc=str(uuid.uuid4())
http(path(ta,'documents/'+missing_doc+'/signed-download'),p,'POST',{},403)
http(path(ta,'documents/'+missing_doc+'/signed-download'),b,'POST',{},403)
http(path(ta,'documents/'+missing_doc+'/signed-download'),a,'POST',{},404)
http(report+'&format=invalid',p,expected=400)
new_grade=http(grading+'/schemes',a,'POST',{**grade_body,'version':'2','bands':'0:F,95:A'})['id']
http(grading+'/assignments',a,'POST',{**assign_body,'schemeId':new_grade},409)
check(http(report+'&format=json',p)==accessible,'New grading version does not change prior report')
http(report,b,expected=403);http(report,t,expected=403)
http(path(ta,'reports/students/'+y+'/report-card?academicYear=2026-27'),p,expected=403)

check(http(path(ta,'portal'),p)['results'][0]['earned']==91,'Published marks visible to parent')
http(path(ta,'marks'),a,'PUT',mark,409)
# v0.2 additions: positive paths and tenant/resource boundaries.
check(http(root+'/me/capabilities',op)['platformOperator'],'Operator capability granted')
check(not http(root+'/me/capabilities',a)['platformOperator'],'School admin not platform operator')
add(ta,a,'branches',{'schoolId':sa,'name':'North Campus','code':'N'})
http(path(ta,'branches'),a,'POST',{'schoolId':sb,'name':'Foreign Campus','code':'F'},409)
subject_a=add(ta,a,'subjects',{'schoolId':sa,'name':'Math','code':'MATH'})
period={'classId':ca,'subjectId':subject_a,'teacherSubject':subject(t),'weekday':'1','startsAt':'09:00','endsAt':'10:00'}
add(ta,a,'timetable',period)
http(path(ta,'timetable'),a,'POST',{**period,'startsAt':'09:30','endsAt':'10:30'},409)
http(path(ta,'timetable'),a,'POST',{**period,'endsAt':'08:00'},400)
add(ta,a,'timetable',{**period,'startsAt':'10:00','endsAt':'11:00'})
check(len(http(path(ta,'portal'),p)['timetable'])==2,'Parent timetable only linked class')
check(len(http(path(ta,'portal'),t)['timetable'])==2,'Teacher timetable only assigned teacher')
http(path(ta,'timetable'),p,expected=403)
copy=add(ta,a,'library-copies',{'schoolId':sa,'title':'Synthetic textbook','accessionNo':'LIB1'})
loan={'copyId':copy,'studentId':x,'issuedOn':'2026-11-28','dueOn':'2026-12-05'}
loan_id=add(ta,a,'library-loans',loan)
http(path(ta,'library-loans'),a,'POST',loan,409)
# Reservation and renewal state machine, with tenant and borrower constraints.
today=datetime.now(timezone(timedelta(hours=5,minutes=30))).date()
reserve=path(ta,'library-reservations')
reservation_body={'copyId':copy,'studentId':y,'expiresOn':str(today+timedelta(days=7))}
http(reserve,p,expected=403)
http(reserve,a,'POST',{**reservation_body,'studentId':z},404)
http(reserve,a,'POST',{**reservation_body,'studentId':x},409)
http(reserve,a,'POST',{**reservation_body,'expiresOn':str(today-timedelta(days=1))},400)
renew_path=path(ta,'library-loans/'+loan_id+'/renew')
http(renew_path,a,'POST',{'dueOn':'2026-12-04','reason':'Invalid renewal'},400)
http(renew_path,a,'POST',{'dueOn':'2026-12-10','reason':'Synthetic extension'})
reservation=http(reserve,a,'POST',reservation_body)['id']
http(reserve,a,'POST',reservation_body,409)
http(renew_path,a,'POST',{'dueOn':'2026-12-12','reason':'Competing reservation'},409)
http(path(tb,'library-reservations/'+reservation+'/cancel'),b,'POST',{'reason':'Foreign'},404)
check(http(reserve,a)[0]['state']=='HELD','Active library reservation retained')

http(path(ta,'library-loans/'+loan_id+'/return'),a,'PUT',{'returnedOn':'2026-11-27'},400)
http(path(ta,'library-loans/'+loan_id+'/return'),a,'PUT',{'returnedOn':'2026-11-29'})
http(path(ta,'library-loans/'+loan_id+'/return'),a,'PUT',{'returnedOn':'2026-11-29'},409)
check(not http(path(ta,'library-copies'),a)[0]['available'],'Returned reserved book unavailable to general borrowers')
http(path(ta,'library-loans'),a,'POST',loan,409)
reserved_loan=add(ta,a,'library-loans',{**loan,'studentId':y})
check(http(reserve,a)[0]['state']=='FULFILLED','Issuing to reserved student fulfills reservation')
http(path(ta,'library-loans/'+reserved_loan+'/return'),a,'PUT',{'returnedOn':'2026-11-29'})
http(renew_path,a,'POST',{'dueOn':'2026-12-20','reason':'Returned loan'},409)
reservation2=http(reserve,a,'POST',reservation_body)['id']
http(reserve+'/'+reservation2+'/cancel',a,'POST',{'reason':'No longer needed'})
http(reserve+'/'+reservation2+'/cancel',a,'POST',{'reason':'Replay'},409)
check(any(r['id']==reservation2 and r['state']=='CANCELLED' for r in http(reserve,a)),'Cancellation retained in history')

http(path(ta,'library-loans'),a,'POST',{**loan,'studentId':z},404)
item=add(ta,a,'inventory',{'schoolId':sa,'name':'Pencils','sku':'P1'})
move={'itemId':item,'delta':'20','reason':'Initial count'}
add(ta,a,'stock-movements',move)
http(path(ta,'stock-movements'),a,'POST',{**move,'delta':'-21'},400)
check(http(path(ta,'inventory'),a)[0]['quantity']==20,'Stock unchanged after invalid adjustment')
add(ta,a,'stock-movements',{**move,'delta':'-5','reason':'Class issue'})
check(http(path(ta,'inventory'),a)[0]['quantity']==15,'Stock ledger applied')
add(ta,a,'fee-structures',{'classId':ca,'name':'Tuition','amount':'12000'})
pr=add(ta,p,'privacy-requests',{'kind':'ACCESS','details':'Synthetic request'})
http(path(ta,'privacy-requests'),p,expected=403)
check([r['id'] for r in http(path(ta,'portal'),p)['privacy_requests']]==[pr],'Requester sees own case')
check(not http(path(ta,'portal'),st)['privacy_requests'],'Other linked user cannot see private case')
http(path(ta,'privacy-requests/'+pr+'/status'),a,'PUT',{'status':'RESOLVED'})
check(http(path(ta,'portal'),p)['privacy_requests'][0]['status']=='RESOLVED','Requester sees resolution status')
http(path(ta,'privacy-requests/'+pr+'/status'),p,'PUT',{'status':'IN_REVIEW'},403)
# Tenant-wide retention hold is administrative, audited and does not delete records.
holdPath=path(ta,'retention-holds')
http(holdPath,p,expected=403)
http(holdPath,b,expected=403)
http(holdPath,a,'POST',{'reason':''},400)
http(holdPath,a,'POST',{'reason':'Test hold','tenantId':tb},400)
hold=http(holdPath,a,'POST',{'reason':'Synthetic preservation requirement'})['id']
http(holdPath,a,'POST',{'reason':'Duplicate active hold'},409)
check(len(http(holdPath,a))==1,'One active retention hold')
check(not http(path(tb,'retention-holds'),b),'Retention hold isolated from other tenant')
erase=add(ta,p,'privacy-requests',{'kind':'ERASURE','details':'Synthetic erasure request'})
http(path(ta,'privacy-requests/'+erase+'/status'),a,'PUT',{'status':'IN_REVIEW'})
http(path(ta,'privacy-requests/'+erase+'/status'),a,'PUT',{'status':'RESOLVED'},409)
http(holdPath+'/'+hold+'/release',p,'POST',{'reason':'Unauthorized'},403)
http(path(tb,'retention-holds/'+hold+'/release'),b,'POST',{'reason':'Foreign tenant'},404)
http(holdPath+'/'+hold+'/release',a,'POST',{'reason':''},400)
http(holdPath+'/'+hold+'/release',a,'POST',{'reason':'Synthetic preservation ended'})
http(holdPath+'/'+hold+'/release',a,'POST',{'reason':'Replay'},409)
http(path(ta,'privacy-requests/'+erase+'/status'),a,'PUT',{'status':'RESOLVED'},409)
ec=path(ta,'erasure-cases')
proposal={'privacyRequestId':erase,'outcome':'RETAINED','reason':'Synthetic approved retention','evidenceReference':'review-123'}
http(ec,p,'POST',proposal,403)
http(path(tb,'erasure-cases'),b,'POST',proposal,404)
case=http(ec,a,'POST',proposal)['id']
check(http(ec,a,'POST',proposal)['id']==case,'Erasure proposal exact retry')
review=root+'/platform/tenants/'+ta+'/erasure-cases/'+case+'/review'
http(review,a,'POST',{'status':'APPROVED','reason':'Unauthorized'},403)
http(ec+'/'+case+'/complete',a,'POST',{'completionReference':'complete-123'},409)
http(review,op,'POST',{'status':'APPROVED','reason':'Independent synthetic approval'})
hold2=http(holdPath,a,'POST',{'reason':'Preservation after approval'})['id']
http(ec+'/'+case+'/complete',a,'POST',{'completionReference':'complete-123'},409)
http(holdPath+'/'+hold2+'/release',a,'POST',{'reason':'Preservation ended'})
http(ec+'/'+case+'/complete',a,'POST',{'completionReference':'complete-123'})
check(http(ec+'/'+case+'/complete',a,'POST',{'completionReference':'complete-123'})['replayed'],'Erasure completion replay')
check(any(r['id']==erase and r['status']=='RESOLVED' for r in http(path(ta,'portal'),p)['privacy_requests']),'Requester sees approved outcome status')
check(not http(path(tb,'erasure-cases'),b),'Erasure review tenant isolation')
check(len(http(path(ta,'students'),a))==2,'Case status does not erase student records')
check(http(holdPath,a)[0]['released_at'] is not None,'Retention hold history retained')

http(root+'/platform/metrics',a,expected=403)
check(http(root+'/platform/metrics',op)['total_tenants']>=2,'Operator aggregate tenant count')
# v0.3 operations: permission, same-school links, capacity and transition checks.
route=add(ta,a,'operations/transport-routes',{'schoolId':sa,'name':'North','routeCode':'N1'})
vehicle=add(ta,a,'operations/transport-vehicles',{'schoolId':sa,'routeId':route,'registration':'TEST-001','capacity':'1'})
alloc={'vehicleId':vehicle,'studentId':x,'startedOn':'2026-11-28'}
http(path(ta,'operations/transport-allocations'),p,'POST',alloc,403)
http(path(ta,'operations/transport-allocations'),a,'POST',{**alloc,'studentId':z},404)
trip=add(ta,a,'operations/transport-allocations',alloc)
http(path(ta,'operations/transport-allocations'),a,'POST',{**alloc,'studentId':y},409)
http(path(ta,'operations/transport-allocations/'+trip+'/close'),a,'PUT',{'endedOn':'2026-11-27'},409)
http(path(ta,'operations/transport-allocations/'+trip+'/close'),a,'PUT',{'endedOn':'2026-11-29'})
add(ta,a,'operations/transport-allocations',{**alloc,'studentId':y,'startedOn':'2026-11-30'})
room=add(ta,a,'operations/hostel-rooms',{'schoolId':sa,'building':'A','roomNo':'101','capacity':'1'})
resident=add(ta,a,'operations/hostel-allocations',{'roomId':room,'studentId':x,'startedOn':'2026-11-28'})
http(path(ta,'operations/hostel-allocations'),a,'POST',{'roomId':room,'studentId':y,'startedOn':'2026-11-28'},409)
http(path(ta,'operations/hostel-allocations/'+resident+'/close'),a,'PUT',{'endedOn':'2026-11-29'})
staff=add(ta,a,'staff',{'schoolId':sa,'name':'Synthetic Staff','employeeNo':'P001'})
leave_path=path(ta,'staff-leave')
leave_body={'staffId':staff,'startsOn':'2026-12-01','endsOn':'2026-12-03','kind':'ANNUAL','reason':'Synthetic annual leave'}
http(leave_path,p,expected=403)
http(leave_path,a,'POST',{**leave_body,'endsOn':'2026-11-30'},400)
http(leave_path,a,'POST',{**leave_body,'kind':'INVALID'},400)
leave=http(leave_path,a,'POST',leave_body)['id']
http(leave_path,a,'POST',{**leave_body,'startsOn':'2026-12-03','endsOn':'2026-12-04'},409)
http(leave_path+'/'+leave+'/decision',p,'PUT',{'status':'APPROVED','reason':'Unauthorized'},403)
http(path(tb,'staff-leave/'+leave+'/decision'),b,'PUT',{'status':'APPROVED','reason':'Foreign'},404)
http(leave_path+'/'+leave+'/decision',a,'PUT',{'status':'APPROVED','reason':'Approved by school'})
http(leave_path+'/'+leave+'/decision',a,'PUT',{'status':'REJECTED','reason':'Invalid transition'},409)
http(leave_path+'/'+leave+'/decision',a,'PUT',{'status':'CANCELLED','reason':'Cancelled by school'})
check(http(leave_path,a)[0]['status']=='CANCELLED','Leave state and history preserved')
leave2=http(leave_path,a,'POST',leave_body)['id']
http(leave_path+'/'+leave2+'/decision',a,'PUT',{'status':'REJECTED','reason':'Synthetic decision'})
check(not http(path(tb,'staff-leave'),b),'Leave is tenant isolated')

pay={'staffId':staff,'periodStart':'2026-11-01','grossMinor':'10000','deductionsMinor':'2000'}
record=add(ta,a,'operations/payroll-records',pay)
http(path(ta,'operations/payroll-records'),a,'POST',pay,409)
http(path(ta,'operations/payroll-records'),p,expected=403)
http(path(ta,'operations/payroll-records/'+record+'/status'),a,'PUT',{'status':'PAID','paymentReference':'P1'},409)
http(path(ta,'operations/payroll-records/'+record+'/status'),a,'PUT',{'status':'APPROVED'})
payslip=path(ta,'reports/payroll/'+record+'/payslip')
http(payslip,a,expected=404)
http(path(ta,'operations/payroll-records/'+record+'/status'),a,'PUT',{'status':'PAID','paymentReference':'P1'})
pdf(payslip,a);http(payslip,p,expected=403);http(payslip,b,expected=403)
check(any('Net: INR 80.00' in line for line in http(payslip+'?format=json',a)['lines']),'Accessible paid payslip retains net amount')
http(payslip+'?format=json',p,expected=403);http(payslip+'?format=json',b,expected=403)

check(http(path(ta,'operations/payroll-records'),a)[0]['net_minor']==8000,'Payroll net and payment history')
correction={**att,'status':'ABSENT','reason':'Synthetic correction'}
http(path(ta,'operations/attendance-corrections'),t,'POST',correction,403)
add(ta,a,'operations/attendance-corrections',correction)
check(http(path(ta,'portal'),p)['attendance'][0]['status']=='ABSENT','Parent sees corrected status')
http(path(ta,'operations/attendance-corrections'),a,'POST',correction,409)
check(len(http(path(ta,'operations/attendance-corrections'),a))==1,'Correction history unchanged on retry')
http(path(tb,'operations/hostel-rooms'),a,expected=403)
check(not http(path(tb,'operations/hostel-rooms'),b),'Other tenant cannot see rooms')
# v0.4: role-scoped learning, finance, privacy and imports.
brand={'schoolId':sa,'displayName':'Synthetic Alpha','accent':'#123abc'}
add(ta,a,'extended/school-branding',brand)
http(path(ta,'extended/school-branding'),p,expected=403)
http(path(ta,'extended/school-branding'),a,'POST',{**brand,'accent':'url(x)'},400)
check(http(path(ta,'extended/school-branding'),a)[0]['accent']=='#123abc','Brand validation')
appearance=path(ta,'appearance')
settings={'displayName':'Synthetic Alpha Academy','accent':'#14695c','motto':'Learning together','initials':'SA','defaultTheme':'DARK','density':'COMPACT'}
http(appearance+'/'+sa,p,'PUT',settings,403)
http(appearance+'/'+sa,t,'PUT',settings,403)
http(appearance+'/'+sb,a,'PUT',settings,404)
http(appearance+'/'+sa,a,'PUT',{**settings,'accent':'url(x)'},400)
http(appearance+'/'+sa,a,'PUT',{**settings,'initials':'<X>'},400)
http(appearance+'/'+sa,a,'PUT',{**settings,'density':'HIDDEN'},400)
http(appearance+'/'+sa,a,'PUT',settings)
for who in [a,p,t,st]:
 row=next(r for r in http(appearance,who) if r['school_id']==sa)
 check(row['initials']=='SA' and row['default_theme']=='DARK' and row['density']=='COMPACT','Authorized school appearance persisted')
http(appearance,b,expected=403)
check(all(r['school_id']==sb and r['accent']=='#3155a6' for r in http(path(tb,'appearance'),b)),'Other tenant appearance unchanged')
# Existing branding endpoint retains new display preferences when changing the old fields.
http(path(ta,'extended/school-branding'),a,'POST',brand)
check(http(appearance,a)[0]['initials']=='SA','Legacy branding update retains new preferences')

year={'schoolId':sa,'label':'2026-27','startsOn':'2026-04-01','endsOn':'2027-03-31'}
add(ta,a,'extended/academic-years',year)
http(path(ta,'extended/academic-years'),a,'POST',{**year,'label':'overlap'},409)
pa={**att,'period':'2'}
pa1=add(ta,t,'extended/period-attendance',pa)
check(add(ta,t,'extended/period-attendance',pa)==pa1,'Period replay stable')
http(path(ta,'extended/period-attendance'),t,'POST',{**pa,'studentId':y},403)
http(path(ta,'extended/period-attendance'),p,'POST',pa,403)
check(len(http(path(ta,'extended/period-attendance'),p))==1,'Guardian linked period record')
check(len(http(path(ta,'portal'),p)['period_attendance'])==1,'Mobile portal period records')
hw=add(ta,t,'homework',{'classId':ca,'title':'Practice','body':'Synthetic task','dueDate':'2026-12-03'})
check(hw in {r['id'] for r in http(path(ta,'portal'),t)['homework']},'Teacher mobile portal lists assigned homework')
other_hw=add(ta,a,'homework',{'classId':ca2,'title':'Other class','body':'Synthetic task','dueDate':'2026-12-03'})
foreign_hw=add(tb,b,'homework',{'classId':cb,'title':'Other tenant','body':'Synthetic task','dueDate':'2026-12-03'})
check({r['id'] for r in http(path(ta,'portal'),t)['homework']}=={hw},'Teacher mobile homework excludes unassigned and foreign classes')
http(path(ta,'homework'),t,'POST',{'classId':ca2,'title':'Unauthorized','body':'Synthetic task','dueDate':'2026-12-03'},403)
http(path(ta,'homework'),t,'POST',{'classId':cb,'title':'Unauthorized','body':'Synthetic task','dueDate':'2026-12-03'},403)
http(path(tb,'portal'),t,expected=403)
check(other_hw not in {r['id'] for r in http(path(ta,'portal'),st)['homework']} and foreign_hw not in {r['id'] for r in http(path(ta,'portal'),st)['homework']},'Student homework remains class and tenant scoped')
check(hw in {r['id'] for r in http(path(ta,'portal'),st)['homework']},'Published homework remains visible to linked student')
http(path(ta,'homework'),p,'POST',{'classId':ca,'title':'Unauthorized','body':'Synthetic task','dueDate':'2026-12-03'},403)
sub={'homeworkId':hw,'studentId':x,'body':'Synthetic answer'}
http(path(ta,'extended/homework-submissions'),p,'POST',sub,403)
http(path(ta,'extended/homework-submissions'),st,'POST',{**sub,'studentId':y},403)
submission=add(ta,st,'extended/homework-submissions',sub)
http(path(ta,'extended/homework-submissions'),st,'POST',sub,409)
feedback=path(ta,'extended/homework-submissions/'+submission+'/feedback')
http(feedback,st,'PUT',{'feedback':'Not authorized'},403)
check(any(r['id']==submission and r['feedback'] is None for r in http(path(ta,'portal'),t)['homework_submissions']),'Teacher mobile portal lists pending feedback')
http(feedback,t,'PUT',{'feedback':'Good work'})
check(any(r['id']==submission and r['feedback']=='Good work' for r in http(path(ta,'portal'),t)['homework_submissions']),'Teacher mobile portal reflects recorded feedback')
http(feedback,t,'PUT',{'feedback':'Already reviewed'},409)
check(http(path(ta,'portal'),p)['homework_submissions'][0]['feedback']=='Good work','Guardian feedback restricted to linked student')
refund={'paymentId':first['id'],'reference':'refund-1','amount':'1000','reason':'External refund confirmed'}
r1=add(ta,a,'extended/offline-refunds',refund)
check(add(ta,a,'extended/offline-refunds',refund)==r1,'Refund replay stable')
http(path(ta,'extended/offline-refunds'),a,'POST',{**refund,'reference':'refund-2','amount':'3001'},400)
http(path(ta,'extended/offline-refunds'),p,'POST',refund,403)
check(http(path(ta,'invoices'),a)[0]['paid']==3000,'Refund reduces paid amount once')
consent={'studentId':x,'noticeVersion':'1','purpose':'Synthetic purpose','basis':'CONSENT','guardianVerified':'true','evidenceReference':'test-evidence'}
http(path(ta,'extended/processing-records'),a,'POST',{**consent,'guardianVerified':'false'},400)
record_id=add(ta,a,'extended/processing-records',consent)
withdraw=path(ta,'extended/processing-records/'+record_id+'/withdraw')
http(withdraw,p,'PUT',{},403);http(withdraw,a,'PUT',{});http(withdraw,a,'PUT',{},409)
check(http(path(ta,'extended/processing-records'),a)[0]['withdrawn_at'] is not None,'Consent withdrawal logged')
add(ta,a,'extended/transport-stops',{'routeId':route,'name':'Synthetic stop','sequenceNo':'1'})
http(path(ta,'extended/transport-stops'),a,'POST',{'routeId':route,'name':'Duplicate stop','sequenceNo':'1'},409)
imp={'kind':'STAFF','schoolId':sa,'reference':'import-1','rows':'I01\tSynthetic Staff 1\nI02\tSynthetic Staff 2'}
http(path(ta,'imports/preview'),p,'POST',imp,403)
for malformed in ['X\tName\t','\tX\tName','X\tName\n\n']:
 http(path(ta,'imports/preview'),a,'POST',{**imp,'rows':malformed},400)
 http(path(ta,'imports/commit'),a,'POST',{**imp,'rows':malformed},400)
preview=http(path(ta,'imports/preview'),a,'POST',imp)
check(preview['valid'] and preview['rows']==2,'Staff import preview')
http(path(ta,'imports/commit'),a,'POST',{**imp,'digest':'wrong'},409)
committed=http(path(ta,'imports/commit'),a,'POST',{**imp,'digest':preview['digest']})
retry=http(path(ta,'imports/commit'),a,'POST',{**imp,'digest':preview['digest']})
check(committed['id']==retry['id'] and retry['replayed'],'Import retry stable')
http(path(ta,'imports/commit'),a,'POST',{**imp,'rows':'I03\tChanged','digest':preview['digest']},409)
check(not http(path(ta,'imports/preview'),a,'POST',{**imp,'reference':'import-2'})['valid'],'Existing employee code detected')
check(not http(path(tb,'extended/school-branding'),b),'Tenant B branding isolated')
# In-app notifications and immutable plan history.
# External delivery preferences are scoped to the authenticated recipient and default off.
preferences=path(ta,'notifications/preferences')
check(http(preferences,p)=={'EMAIL':False,'SMS':False,'PUSH':False},'All external channels default off')
http(preferences,b,expected=403);http(path(tb,'notifications/preferences'),p,expected=403)
http(preferences+'/FAX',p,'PUT',{'enabled':True},400)
http(preferences+'/EMAIL',p,'PUT',{'enabled':'true'},400)
http(preferences+'/EMAIL',p,'PUT',{'enabled':True,'subject':subject(st)},400)
http(preferences+'/EMAIL',p,'PUT',{},400)
check(http(preferences+'/EMAIL',p,'PUT',{'enabled':True})=={'channel':'EMAIL','enabled':True},'Recipient opts in to own email preference')
http(preferences+'/EMAIL',p,'PUT',{'enabled':True})
check(http(preferences,p)=={'EMAIL':True,'SMS':False,'PUSH':False},'Only selected channel changes')
check(http(preferences,st)=={'EMAIL':False,'SMS':False,'PUSH':False},'Other recipient preferences remain private and disabled')
check(http(path(tb,'notifications/preferences'),b)=={'EMAIL':False,'SMS':False,'PUSH':False},'Other tenant preferences remain isolated')
http(preferences+'/EMAIL',p,'PUT',{'enabled':False})
check(not http(preferences,p)['EMAIL'],'Recipient can opt out immediately')
notice=add(ta,a,'announcements',{'title':'Synthetic announcement','body':'School update'})
notices=http(path(ta,'notifications'),p)
check({'HOMEWORK_FEEDBACK','ANNOUNCEMENT'}.issubset({r['kind'] for r in notices}),'Guardian sees own generic notifications')
student_notices=http(path(ta,'notifications'),st)
check(not ({r['id'] for r in notices}&{r['id'] for r in student_notices}),'Each recipient owns separate notification')
notification=notices[0]['id'];np=path(ta,'notifications/'+notification+'/read')
http(np,st,'PUT',{},404);http(np,p,'PUT',{});http(np,p,'PUT',{})
check(next(r for r in http(path(ta,'notifications'),p) if r['id']==notification)['read_at'] is not None,'Own notification marked read')
absent={**att,'day':'2026-11-30','status':'ABSENT'}
http(path(ta,'attendance'),t,'PUT',absent);http(path(ta,'attendance'),t,'PUT',absent)
check(sum(r['kind']=='ABSENCE' for r in http(path(ta,'notifications'),p))==1,'Absence retry does not duplicate notification')
# New opted-in notifications create an atomic delivery record, but CI never sends external messages.
delivery=path(ta,'notifications/deliveries')
check(not http(delivery,p),'No delivery history while opted out')
http(preferences+'/EMAIL',p,'PUT',{'enabled':True})
http(preferences+'/SMS',p,'PUT',{'enabled':True})
add(ta,a,'announcements',{'title':'Synthetic queued notice','body':'Generic test'})
queued=http(delivery,p)
check(len(queued)==2 and {r['channel'] for r in queued}=={'EMAIL','SMS'} and all(r['state']=='PENDING' for r in queued),'Only opted-in channels queued atomically')
check(not http(delivery,st),'Recipient delivery metadata isolated')
http(delivery,b,expected=403)
http(preferences+'/EMAIL',p,'PUT',{'enabled':False})
check({r['channel']:r['state'] for r in http(delivery,p)}=={'EMAIL':'CANCELLED','SMS':'PENDING'},'Opt-out cancels queued channel')
http(preferences+'/SMS',p,'PUT',{'enabled':False})
check(all(r['state']=='CANCELLED' for r in http(delivery,p)),'All pending deliveries cancelled')
plan={'code':'DEMO_'+suffix.upper(),'version':'1','name':'Synthetic plan','monthlyMinor':'99900','studentLimit':'10'}
http(root+'/platform/plan-versions',a,'POST',plan,403)
plan1=http(root+'/platform/plan-versions',op,'POST',plan)['id']
http(root+'/platform/plan-versions',op,'POST',plan,409)
plan2=http(root+'/platform/plan-versions',op,'POST',{**plan,'version':'2','studentLimit':'1'})['id']
assign=root+'/platform/tenants/'+ta+'/plan-assignments'
http(assign,a,'POST',{'planId':plan1,'reference':'plan-1'},403)
assigned=http(assign,op,'POST',{'planId':plan1,'reference':'plan-1'})
check(http(assign,op,'POST',{'planId':plan1,'reference':'plan-1'})['id']==assigned['id'],'Plan assignment idempotent')
http(assign,op,'POST',{'planId':plan2,'reference':'plan-2'},409)
check(http(path(ta,'entitlements'),a)['student_limit']==10,'Plan limit applied')
check(http(path(ta,'subscription/assignments'),a)[0]['version']==1,'Assigned published version preserved')
check(not http(path(tb,'subscription/assignments'),b),'No plan history leakage')
transition={'studentId':x,'classId':ca2,'reason':'Synthetic promotion'}
http(path(ta,'extended/student-transitions'),t,'POST',transition,403)
http(path(ta,'extended/student-transitions'),a,'POST',{**transition,'classId':cb},404)
add(ta,a,'extended/student-transitions',transition)
http(path(ta,'extended/student-transitions'),a,'POST',transition,409)
check(http(path(ta,'extended/student-transitions'),a)[0]['old_class_id']==ca,'Previous class retained')
check(not http(path(ta,'portal'),t)['students'],'Old teacher no longer sees promoted student in roster')
http(path(ta,'memberships'),a,'PUT',{'subject':subject(p),'role':'PARENT','active':'false'})
http(path(ta,'portal'),p,expected=403)
# v0.5: actual API acceptance tests; no provider secrets in standard CI.
support=root+'/platform/tenants/'+ta+'/support-grants'
grant=http(support,op,'POST',{'reason':'Synthetic diagnostic review'})['id']
http(support+'/'+grant+'/diagnostics',op,expected=403)
http(path(ta,'support-grants'),b,expected=403)
http(path(ta,'support-grants/'+grant+'/approve'),a,'POST',{'minutes':'4'},400)
http(path(ta,'support-grants/'+grant+'/approve'),a,'POST',{'minutes':'5'})
check(http(support+'/'+grant+'/diagnostics',op)['active_students']==2,'Approved diagnostics limited to count')
http(path(ta,'support-grants/'+grant+'/revoke'),a,'POST',{})
http(support+'/'+grant+'/diagnostics',op,expected=403)
http(path(ta,'documents'),p,expected=403)
http(path(ta,'documents'),b,expected=403)
check(http(path(ta,'documents'),a)==[],'No document metadata leak')
http(path(ta,'student-invoices/'+invoice+'/checkout'),a,'POST',{},503)
http(path(ta,'subscription/checkout'),a,'POST',{'planId':plan1},503)
http(root+'/payments/webhook/FEE',method='POST',body={},expected=403)
unknown_checkout=str(uuid.uuid4())
http(path(ta,'hosted-checkouts/'+unknown_checkout+'/reconcile'),p,'POST',{'providerLink':'plink_Synthetic'},403)
http(path(ta,'hosted-checkouts/'+unknown_checkout+'/reconcile'),a,'POST',{'providerLink':'plink_Synthetic'},404)
refund_path=path(ta,'provider-refunds')
provider_body={'paymentId':first['id'],'providerRefundId':'rfnd_Synthetic','amountMinor':'100','reason':'Synthetic external refund','evidenceReference':'case-refund-1'}
http(refund_path,p,'POST',provider_body,403)
http(refund_path,a,'POST',provider_body,404)
http(refund_path,a,'POST',{**provider_body,'providerRefundId':'invalid'},400)
http(refund_path,b,expected=403)
check(not http(refund_path,a),'Offline payments cannot become provider refunds')
http(root+'/platform/tenants/'+ta+'/provider-refunds',a,expected=403)
check(not http(root+'/platform/tenants/'+ta+'/provider-refunds',op),'Provider refund review list is operator scoped')
old=add(tb,b,'extended/academic-years',{'schoolId':sb,'label':'2000-01','startsOn':'2000-04-01','endsOn':'2001-03-31'})
oldclass=add(tb,b,'classes',{'schoolId':sb,'name':'Archive','academicYear':'2000-01'})
http(path(tb,'academic-years/'+old+'/close'),b,'POST',{})
http(path(tb,'exams'),b,'POST',{'classId':oldclass,'name':'Blocked','maxMarks':'100'},409)
http(path(tb,'classes'),b,'POST',{'schoolId':sb,'name':'Blocked','academicYear':'2000-01'},409)
check(http(path(ta,'export-summary'),a)['students']==2,'Authorized export summary')
http(path(ta,'export-core'),b,expected=403)
check(len(http(path(ta,'export-core'),a)['students'])==2,'Core export contains only tenant data')
closure=add(ta,a,'closure-requests',{'reason':'Synthetic closure'})
http(root+'/platform/tenants/'+ta+'/closure-requests/'+closure+'/approve',a,'POST',{},403)
http(root+'/platform/tenants/'+ta+'/closure-requests/'+closure+'/approve',op,'POST',{})
http(root+'/platform/tenants/'+ta+'/status',op,'PATCH',{'status':'ACTIVE'},409)
http(root+'/platform/tenants/'+ta+'/status',op,'PATCH',{'status':'SUSPENDED'})
http(path(ta,'dashboard'),a,expected=403);http(path(tb,'dashboard'),b)
# Run PostgreSQL directly as runtime role (not owner) to exercise RLS and context reset.
if os.environ.get('EDU_SKIP_RLS')!='1':
 sql=f"""SELECT count(*) FROM students; BEGIN; SELECT set_config('edu.tenant','{ta}',true); SELECT count(*) FROM students; COMMIT; SELECT count(*) FROM students; BEGIN; SELECT set_config('edu.tenant','{tb}',true); SELECT count(*) FROM students; COMMIT; SELECT count(*) FROM students;"""
 cmd=['docker','compose','exec','-T','-e','PGPASSWORD=dev-app-only','db','psql','-h','127.0.0.1','-U','edu_app','-d','edusphere','-Atq','-v','ON_ERROR_STOP=1','-c',sql]
 lines=subprocess.check_output(cmd,text=True).splitlines();counts=[int(v) for v in lines if v.isdigit()];check(counts==[0,2,0,1,0],f'RLS fail closed and pooled context reset: {counts}')
 sql=f"BEGIN; SELECT set_config('edu.tenant','{ta}',true); INSERT INTO schools(tenant_id,id,name,code) VALUES('{tb}','{uuid.uuid4()}','forbidden','FORBIDDEN'); COMMIT;"
 r=subprocess.run(cmd[:-1]+[sql],text=True,capture_output=True);check(r.returncode!=0 and 'row-level security' in r.stderr,'RLS blocks cross-tenant direct inserts')
 sql="SELECT count(*) FROM notification_preferences;"
 check(subprocess.check_output(cmd[:-1]+[sql],text=True).strip()=='0','Preference table fails closed without tenant context')
 sql="SELECT count(*) FROM retention_holds;"
 check(subprocess.check_output(cmd[:-1]+[sql],text=True).strip()=='0','Retention holds fail closed without tenant context')

# Dedicated admissions tenant; existing two-tenant baseline counts remain unchanged.
tc=tenant('Test Gamma',a)
sc=add(tc,a,'schools',{'name':'Gamma school','code':'G'})
cc=add(tc,a,'classes',{'schoolId':sc,'name':'Grade 1','academicYear':'2026-27'})
other=add(tc,a,'schools',{'name':'Other school','code':'OTHER'})
other_class=add(tc,a,'classes',{'schoolId':other,'name':'Grade 1','academicYear':'2026-27'})
archive=add(tc,a,'extended/academic-years',{'schoolId':sc,'label':'2000-01','startsOn':'2000-04-01','endsOn':'2001-03-31'})
archived_class=add(tc,a,'classes',{'schoolId':sc,'name':'Archive','academicYear':'2000-01'})
http(path(tc,'academic-years/'+archive+'/close'),a,'POST',{})
admissions=path(tc,'admissions')
app_body={'schoolId':sc,'reference':'ADM-1','name':'Synthetic Applicant'}
http(admissions,b,expected=403)
http(admissions,a,'POST',{**app_body,'schoolId':sb},404)
application=http(admissions,a,'POST',app_body)['id']
http(admissions,a,'POST',app_body,409)
accept={'classId':cc,'admissionNo':'G01','reason':'Synthetic admission decision'}
http(admissions+'/'+application+'/accept',a,'POST',{**accept,'classId':cb},404)
http(admissions+'/'+application+'/accept',a,'POST',{**accept,'classId':other_class},404)
http(admissions+'/'+application+'/accept',a,'POST',{**accept,'classId':archived_class},409)
check(not http(path(tc,'students'),a),'Failed admissions do not create student records')
accepted=http(admissions+'/'+application+'/accept',a,'POST',accept)
http(admissions+'/'+application+'/accept',a,'POST',accept,409)
check(http(path(tc,'students'),a)[0]['id']==accepted['studentId'],'Admission creates exactly one student')
check(http(admissions,a)[0]['status']=='ACCEPTED','Accepted application retained')
check(http(admissions+'?limit=1',a)[0]['decision_reason']==accept['reason'],'Admission decision reason retrievable')
http(admissions+'?offset=-1',a,expected=400)
second_app=http(admissions,a,'POST',{**app_body,'reference':'ADM-2'})['id']
http(admissions+'/'+second_app+'/accept',a,'POST',accept,409)
check(any(r['id']==second_app and r['status']=='PENDING' for r in http(admissions,a)),'Conflicting admission number rolls back decision')
http(root+'/platform/tenants/'+tc+'/plan-assignments',op,'POST',{'planId':plan2,'reference':'gamma-limit'})
http(admissions+'/'+second_app+'/accept',a,'POST',{**accept,'admissionNo':'G02'},409)
http(admissions+'/'+second_app+'/decision',a,'PUT',{'status':'REJECTED','reason':'Synthetic decision'})
http(admissions+'/'+second_app+'/accept',a,'POST',{**accept,'admissionNo':'G02'},409)
third_app=http(admissions,a,'POST',{**app_body,'reference':'ADM-3'})['id']
http(admissions+'/'+third_app+'/decision',a,'PUT',{'status':'WITHDRAWN','reason':'Applicant withdrew'})
check(len(http(path(tc,'students'),a))==1,'Rejected and withdrawn applications do not enroll students')
check(not http(path(tb,'admissions'),b),'Other tenant cannot see admission applications')
if os.environ.get('EDU_SKIP_RLS')!='1':
 sql="SELECT count(*) FROM admission_applications;"
 check(subprocess.check_output(cmd[:-1]+[sql],text=True).strip()=='0','Admissions fail closed without tenant context')
# School-scoped delegated directory permissions do not grant admin rights.
http(path(tc,'memberships'),a,'PUT',{'subject':subject(t),'role':'TEACHER','active':'true'})
# Tenant plan is at capacity; use staff records in both schools to verify school isolation.
staff_g=add(tc,a,'staff',{'schoolId':sc,'name':'Synthetic Gamma Staff','employeeNo':'G-STAFF'})
staff_o=add(tc,a,'staff',{'schoolId':other,'name':'Synthetic Other Staff','employeeNo':'O-STAFF'})
access=path(tc,'school-access')
http(path(tc,'directory/staff'),t,expected=403)
http(access+'/roles',t,'POST',{'name':'Forbidden','permission':'STAFF_DIRECTORY_READ'},403)
http(access+'/roles',a,'POST',{'name':'Escalation','permission':'ADMIN'},400)
roleid=http(access+'/roles',a,'POST',{'name':'School staff viewer','permission':'STAFF_DIRECTORY_READ'})['id']
grant_body={'roleId':roleid,'schoolId':sc,'subject':subject(t)}
http(access+'/grants',a,'POST',{**grant_body,'schoolId':sb},404)
http(access+'/grants',t,'POST',grant_body,403)
grantid=http(access+'/grants',a,'POST',grant_body)['id']
http(access+'/grants',a,'POST',grant_body,409)
check([r['id'] for r in http(path(tc,'directory/staff'),t)['rows']]==[staff_g],'Delegation limited to granted school')
check(http(path(tc,'directory/capabilities'),t)==['staff'],'Teacher capabilities contain only granted directory')
check(http(path(tc,'directory/capabilities'),a)==['students','staff'],'Administrator capabilities retained')
check(not http(path(tc,'directory/staff?q=O-STAFF'),t)['rows'],'Other school staff excluded from search')
http(path(tc,'directory/students'),t,expected=403)
http(path(tc,'staff'),t,expected=403)
http(path(tc,'staff'),t,'POST',{'schoolId':sc,'name':'Forbidden','employeeNo':'NO'},403)
http(access+'/grants/'+grantid+'/revoke',a,'POST',{})
check(not http(path(tc,'directory/capabilities'),t),'Revoked capability disappears')
http(path(tc,'directory/staff'),t,expected=403)
http(access+'/grants/'+grantid+'/revoke',a,'POST',{},409)
grantid=http(access+'/grants',a,'POST',grant_body)['id']
http(access+'/roles/'+roleid+'/disable',a,'POST',{})
http(path(tc,'directory/staff'),t,expected=403)
http(access+'/grants',a,'POST',grant_body,404)
check(not http(path(tb,'school-access/roles'),b),'Custom role isolation')
# Branch-only grants never inherit a whole-school grant.
branch_api=path(tc,'branch-access')
branch1=add(tc,a,'branches',{'schoolId':sc,'name':'Branch one','code':'G1'})
branch2=add(tc,a,'branches',{'schoolId':sc,'name':'Branch two','code':'G2'})
branch_other=add(tc,a,'branches',{'schoolId':other,'name':'Other school branch','code':'O1'})
staff_g2=add(tc,a,'staff',{'schoolId':sc,'name':'Synthetic Gamma Branch Two','employeeNo':'G-STAFF2'})
http(branch_api+'/staff/'+staff_g,a,'PUT',{'branchId':branch_other},404)
http(branch_api+'/staff/'+staff_g,t,'PUT',{'branchId':branch1},403)
http(branch_api+'/staff/'+staff_g,a,'PUT',{'branchId':branch1})
http(branch_api+'/staff/'+staff_g2,a,'PUT',{'branchId':branch2})
branch_role=http(access+'/roles',a,'POST',{'name':'Branch staff viewer','permission':'STAFF_DIRECTORY_READ'})['id']
branch_grant={'roleId':branch_role,'branchId':branch1,'subject':subject(t)}
http(branch_api+'/grants',t,'POST',branch_grant,403)
bg=http(branch_api+'/grants',a,'POST',branch_grant)['id']
http(branch_api+'/grants',a,'POST',branch_grant,409)
check([r['id'] for r in http(path(tc,'directory/staff'),t)['rows']]==[staff_g],'Branch-only staff directory excludes other branches and schools')
check(http(path(tc,'directory/capabilities'),t)==['staff'],'Branch grant exposes only its directory capability')
http(path(tc,'staff'),t,expected=403)
http(branch_api+'/staff/'+staff_g+'/clear',a,'POST',{})
check(not http(path(tc,'directory/staff'),t)['rows'],'Cleared branch assignment immediately removes visibility')
http(branch_api+'/staff/'+staff_g,a,'PUT',{'branchId':branch1})
http(branch_api+'/grants/'+bg+'/revoke',a,'POST',{})
http(path(tc,'directory/staff'),t,expected=403)
bg=http(branch_api+'/grants',a,'POST',branch_grant)['id']
http(path(tc,'memberships'),a,'PUT',{'subject':subject(t),'role':'TEACHER','active':'false'})
http(path(tc,'memberships'),a,'PUT',{'subject':subject(t),'role':'TEACHER','active':'true'})
http(path(tc,'directory/staff'),t,expected=403)
check(any(g['id']==bg and g['revoked_at'] for g in http(branch_api+'/grants',a)),'Deactivation revokes branch grants before reactivation')
check(not http(path(tb,'branch-access/grants'),b),'Branch grants isolated across tenants')
http(branch_api+'/grants',b,expected=403)
# Billing administration: approval is separate from payment-provider credentials.
merchant=path(tc,'merchant-onboarding')
http(merchant,b,expected=403)
http(merchant,a,'POST',{'accountReference':'acct_demo','evidenceReference':'case-1','secret':'forbidden'},400)
mid=http(merchant,a,'POST',{'accountReference':'acct_demo','evidenceReference':'case-1'})['id']
http(merchant,a,'POST',{'accountReference':'acct_second','evidenceReference':'case-2'},409)
review=root+'/platform/tenants/'+tc+'/merchant-onboarding/'+mid
http(review,a,'PUT',{'status':'APPROVED','reason':'Unauthorized'},403)
http(review,op,'PUT',{'status':'APPROVED','reason':'Synthetic reviewed evidence'})
check(http(merchant,a)[0]['status']=='APPROVED','Merchant approval retained')
http(review,op,'PUT',{'status':'APPROVED','reason':'Replay'},409)
http(review,op,'PUT',{'status':'REVOKED','reason':'Synthetic revocation'})
check(not http(path(tb,'merchant-onboarding'),b),'Merchant records tenant isolated')
periods=root+'/platform/tenants/'+tc+'/subscription/periods'
period={'planId':plan2,'startsOn':'2026-01-01','graceDays':'7','reference':'period-1'}
http(periods,a,'POST',period,403)
http(periods,op,'POST',{**period,'graceDays':'31'},400)
pid=http(periods,op,'POST',period)['id']
check(http(periods,op,'POST',period)['replayed'],'Billing period creation idempotent')
http(periods,op,'POST',{**period,'startsOn':'2026-01-02'},409)
http(periods,op,'POST',{**period,'startsOn':'2026-01-15','reference':'overlap'},409)
http(periods,op,'POST',{**period,'startsOn':'2026-02-01','reference':'period-2'})
check(len(http(path(tc,'subscription/periods'),a))==2,'Non-overlapping monthly periods retained')
check(all(r['status']=='EXPIRED' and r['receipt_id'] is None for r in http(path(tc,'subscription/periods'),a)),'Unpaid historical periods expire without inventing receipts')
http(periods+'/'+pid+'/allocate',op,'POST',{'receiptId':str(uuid.uuid4())},404)
http(path(tc,'subscription/periods'),b,expected=403)
check(not http(path(tb,'subscription/periods'),b),'Billing periods isolated')
# Managed invitations are tenant scoped and provider execution is fail closed in local CI.
invite=path(tc,'identity-invitations')
invitation={'email':'synthetic@example.invalid','role':'TEACHER','evidenceReference':'approved-case-1'}
http(invite,b,expected=403)
http(invite,t,expected=403)
http(invite,a,'POST',{**invitation,'role':'ADMIN'},400)
http(invite,a,'POST',{**invitation,'email':'invalid'},400)
iid=http(invite,a,'POST',invitation)['id']
http(invite,a,'POST',{**invitation,'email':'SYNTHETIC@example.invalid'},409)
send=root+'/platform/tenants/'+tc+'/identity-invitations/'+iid+'/send'
http(send,a,'POST',{},403)
http(send,op,'POST',{},503)
check(http(invite,a)[0]['state']=='PENDING','Disabled provider never provisions a membership')
check(not http(path(tb,'identity-invitations'),b),'Invitation data tenant isolated')
http(invite+'/'+iid+'/cancel',a,'POST',{})
http(invite+'/'+iid+'/cancel',a,'POST',{},409)
check(http(invite,a)[0]['state']=='CANCELLED','Invitation cancellation retained')
# Reconciliation is operator-only and cannot cancel pending/provisioned invitations.
iid2=http(invite,a,'POST',invitation)['id']
resolve=root+'/platform/tenants/'+tc+'/identity-invitations/'+iid2+'/resolve'
resolution={'outcome':'VERIFIED_NO_ACTIVE_PROVIDER_ACCOUNT','evidenceReference':'review-case-2'}
http(resolve,a,'POST',resolution,403)
http(resolve,op,'POST',resolution,409)
if os.environ.get('EDU_SKIP_RLS')!='1':
 sql=f"BEGIN; SELECT set_config('edu.tenant','{tc}',true); UPDATE identity_invitations SET state='REVIEW',reviewed_at=now(),reviewed_by='synthetic-ci' WHERE id='{iid2}'; COMMIT;"
 subprocess.check_output(cmd[:-1]+[sql],text=True)
 http(resolve,op,'POST',{**resolution,'outcome':'UNKNOWN'},400)
 http(resolve,op,'POST',resolution)
 http(resolve,op,'POST',resolution,409)
 check(any(r['id']==iid2 and r['reconciliation_reference']=='review-case-2' and r['state']=='CANCELLED' for r in http(invite,a)),'Reviewed outcome retained without creating membership')
 http(invite,a,'POST',invitation)
else:
 http(invite+'/'+iid2+'/cancel',a,'POST',{})

# Deactivation permanently revokes delegated school grants.
r2=http(access+'/roles',a,'POST',{'name':'Deactivation test','permission':'STAFF_DIRECTORY_READ'})['id']
http(access+'/grants',a,'POST',{'roleId':r2,'schoolId':sc,'subject':subject(t)})
http(path(tc,'memberships'),a,'PUT',{'subject':subject(t),'role':'TEACHER','active':'false'})
http(path(tc,'memberships'),a,'PUT',{'subject':subject(t),'role':'TEACHER','active':'true'})
http(path(tc,'directory/staff'),t,expected=403)
# Advanced operations are exercised on a separate active tenant.
td=tenant('Test Delta',a)
sd=add(td,a,'schools',{'name':'Delta','code':'D'})
cd=add(td,a,'classes',{'schoolId':sd,'name':'Class','academicYear':'2026-27'})
d1=add(td,a,'students',student(sd,cd,'D01'));d2=add(td,a,'students',student(sd,cd,'D02'))
ds=add(td,a,'staff',{'schoolId':sd,'name':'Synthetic Driver','employeeNo':'D01'})
dr=add(td,a,'operations/transport-routes',{'schoolId':sd,'name':'Route D','routeCode':'D1'})
dv=add(td,a,'operations/transport-vehicles',{'schoolId':sd,'routeId':dr,'registration':'DELTA-1','capacity':'2'})
ds1=add(td,a,'extended/transport-stops',{'routeId':dr,'name':'Stop 1','sequenceNo':'1'})
ds2=add(td,a,'extended/transport-stops',{'routeId':dr,'name':'Stop 2','sequenceNo':'2'})
other_route=add(td,a,'operations/transport-routes',{'schoolId':sd,'name':'Other route','routeCode':'D2'})
other_stop=add(td,a,'extended/transport-stops',{'routeId':other_route,'name':'Other stop','sequenceNo':'1'})
advanced=path(td,'advanced-operations')
http(advanced+'/driver-assignments',b,expected=403)
http(advanced+'/driver-assignments',a,'POST',{'vehicleId':dv,'staffId':staff_g},404)
driver=http(advanced+'/driver-assignments',a,'POST',{'vehicleId':dv,'staffId':ds})['id']
http(advanced+'/driver-assignments',a,'POST',{'vehicleId':dv,'staffId':ds},409)
http(advanced+'/driver-assignments/'+driver+'/release',a,'POST',{'reason':'Shift ended'})
http(advanced+'/driver-assignments/'+driver+'/release',a,'POST',{'reason':'Replay'},409)
check(http(advanced+'/driver-assignments',a)[0]['released_at'] is not None,'Driver release history retained')
dt=add(td,a,'operations/transport-allocations',{'vehicleId':dv,'studentId':d1,'startedOn':'2026-11-28'})
stop_path=advanced+'/transport-stop-assignments/'+dt
http(stop_path,a,'PUT',{'pickupStopId':other_stop,'dropoffStopId':ds2},404)
first_stop=http(stop_path,a,'PUT',{'pickupStopId':ds1,'dropoffStopId':ds2})['id']
check(http(stop_path,a,'PUT',{'pickupStopId':ds2,'dropoffStopId':ds1})['id']==first_stop,'Stop assignment updates stable record')
http(path(td,'operations/transport-allocations/'+dt+'/close'),a,'PUT',{'endedOn':'2026-11-29'})
http(stop_path,a,'PUT',{'pickupStopId':ds1,'dropoffStopId':ds2},409)
today=datetime.now(timezone(timedelta(hours=5,minutes=30))).date()
droom=add(td,a,'operations/hostel-rooms',{'schoolId':sd,'building':'D','roomNo':'1','capacity':'1'})
hold_body={'roomId':droom,'studentId':d1,'startsOn':str(today),'endsOn':str(today+timedelta(days=7))}
hold_id=http(advanced+'/hostel-reservations',a,'POST',hold_body)['id']
http(advanced+'/hostel-reservations',a,'POST',{**hold_body,'studentId':d2},409)
http(path(td,'operations/hostel-allocations'),a,'POST',{'roomId':droom,'studentId':d2,'startedOn':str(today)},409)
resident_id=add(td,a,'operations/hostel-allocations',{'roomId':droom,'studentId':d1,'startedOn':str(today)})
check(http(advanced+'/hostel-reservations',a)[0]['state']=='FULFILLED','Reservation consumed by matching allocation')
http(advanced+'/hostel-reservations/'+hold_id+'/cancel',a,'POST',{'reason':'Replay'},409)
fee_body={'allocationId':resident_id,'periodStart':str(today.replace(day=1)),'reference':'D-HOSTEL-MONTH','amountMinor':'12000','dueDate':str(today+timedelta(days=7)),'reason':'Approved synthetic monthly charge'}
http(advanced+'/hostel-fee-charges',b,'POST',fee_body,403)
http(advanced+'/hostel-fee-charges',a,'POST',{**fee_body,'allocationId':resident},404)
http(advanced+'/hostel-fee-charges',a,'POST',{**fee_body,'periodStart':str(today.replace(day=1)-timedelta(days=1))},400)
fee=http(advanced+'/hostel-fee-charges',a,'POST',fee_body)
check(http(advanced+'/hostel-fee-charges',a,'POST',fee_body)['invoiceId']==fee['invoiceId'],'Hostel fee exact replay links same invoice')
http(advanced+'/hostel-fee-charges',a,'POST',{**fee_body,'amountMinor':'13000'},409)
check(any(row['id']==fee['invoiceId'] and row['amount']==12000 and row['student_id']==d1 for row in http(path(td,'invoices'),a)),'Hostel invoice uses existing student ledger')
http(path(td,'operations/hostel-allocations/'+resident_id+'/close'),a,'PUT',{'endedOn':str(today)})
next_hold=http(advanced+'/hostel-reservations',a,'POST',{**hold_body,'studentId':d2,'startsOn':str(today+timedelta(days=1))})['id']
http(advanced+'/hostel-reservations/'+next_hold+'/cancel',a,'POST',{'reason':'No longer required'})
dcopy=add(td,a,'library-copies',{'schoolId':sd,'title':'Synthetic copy','accessionNo':'D-LIB'})
dloan=add(td,a,'library-loans',{'copyId':dcopy,'studentId':d1,'issuedOn':'2026-11-01','dueOn':'2026-11-05'})
fine_body={'loanId':dloan,'dailyMinor':'100','reason':'Approved synthetic fine policy'}
http(advanced+'/library-fines',a,'POST',fine_body,409)
http(path(td,'library-loans/'+dloan+'/return'),a,'PUT',{'returnedOn':'2026-11-08'})
fine=http(advanced+'/library-fines',a,'POST',fine_body)['id']
http(advanced+'/library-fines',a,'POST',fine_body,409)
check(http(advanced+'/library-fines',a)[0]['amount_minor']==300,'Fine uses actual overdue days')
http(advanced+'/library-fines/'+fine+'/resolution',a,'PUT',{'status':'WAIVED','reference':'Approved waiver case'})
http(advanced+'/library-fines/'+fine+'/resolution',a,'PUT',{'status':'PAID','reference':'Invalid replay'},409)
sup=http(advanced+'/suppliers',a,'POST',{'schoolId':sd,'name':'Synthetic supplier','code':'D-SUP'})['id']
ditem=add(td,a,'inventory',{'schoolId':sd,'name':'Paper','sku':'D-PAPER'})
purchase={'supplierId':sup,'itemId':ditem,'reference':'D-PO-1','quantity':'12','unitMinor':'250'}
http(advanced+'/purchase-orders',a,'POST',{**purchase,'itemId':item},404)
po=http(advanced+'/purchase-orders',a,'POST',purchase)['id']
decision=advanced+'/purchase-orders/'+po+'/decision'
http(decision,a,'PUT',{'status':'RECEIVED','reason':'Invalid premature receipt'},409)
http(decision,a,'PUT',{'status':'APPROVED','reason':'Synthetic approval'})
http(decision,a,'PUT',{'status':'RECEIVED','reason':'Synthetic goods receipt'})
http(decision,a,'PUT',{'status':'RECEIVED','reason':'Replay'},409)
check(http(path(td,'inventory'),a)[0]['quantity']==12,'Purchase receiving updates inventory exactly once')
check(http(advanced+'/purchase-orders',a)[0]['total_minor']==3000 and http(advanced+'/purchase-orders',a)[0]['movement_id'],'Purchase receipt links immutable stock movement')
for resource in ['driver-assignments','transport-stop-assignments','hostel-reservations','hostel-fee-charges','library-fines','suppliers','purchase-orders']:
 check(not http(path(tb,'advanced-operations/'+resource),b),'Advanced operation tenant isolated '+resource)
# Reviewed monthly batch billing, using the existing ledger.
billing=path(td,'fee-billing')
structure=add(td,a,'fee-structures',{'classId':cd,'name':'Monthly tuition','amount':'15000'})
charge={'feeStructureId':structure,'periodStart':str(today.replace(day=1)),'dueDate':str(today+timedelta(days=7))}
http(billing+'/preview',b,'POST',charge,403)
http(billing+'/preview',a,'POST',{**charge,'feeStructureId':str(uuid.uuid4())},404)
preview=http(billing+'/preview',a,'POST',charge)
check(preview['studentCount']==2 and preview['totalMinor']==30000,'Monthly preview exact roster and amount')
commit={**charge,'digest':preview['digest'],'confirmed':'true'}
http(billing+'/commit',a,'POST',{**commit,'confirmed':'false'},400)
http(billing+'/commit',a,'POST',{**commit,'digest':'0'*64},409)
run=http(billing+'/commit',a,'POST',commit)
check(run['studentCount']==2 and not run['replayed'],'Monthly batch creates two invoices')
check(http(billing+'/commit',a,'POST',commit)['id']==run['id'],'Exact batch retry is idempotent')
http(billing+'/commit',a,'POST',{**commit,'dueDate':str(today+timedelta(days=8))},409)
http(billing+'/preview',a,'POST',charge,409)
check(len([r for r in http(path(td,'invoices'),a) if r['reference'].startswith('FEE-')])==2,'No duplicate generated invoices')
check(not http(path(tb,'fee-billing'),b),'Batch billing tenant isolation')
# Front office and admission inquiry conversion preserve existing application lifecycle.
front=path(td,'front-office')
http(front,b,expected=403)
visit={'schoolId':sd,'visitorName':'Synthetic Visitor','purpose':'School meeting','hostName':'Office'}
http(front+'/visits',a,'POST',{**visit,'schoolId':sb},404)
vid=http(front+'/visits',a,'POST',visit)['id']
check(http(front,a)['visits'][0]['checked_out_at'] is None,'Visitor check-in recorded')
http(front+'/visits/'+vid+'/checkout',a,'POST',{})
http(front+'/visits/'+vid+'/checkout',a,'POST',{},409)
check(http(front,a)['visits'][0]['checked_out_at'] is not None,'Visitor checkout retained')
inq={'schoolId':sd,'applicantName':'Synthetic Inquiry','contact':'synthetic@example.invalid','requestedGrade':'Grade 1'}
iid=http(front+'/inquiries',a,'POST',inq)['id']
http(front+'/inquiries/'+iid+'/followups',a,'POST',{'note':'Contacted guardian','nextContactOn':str(today+timedelta(days=3))})
check(http(front,a)['inquiries'][0]['status']=='CONTACTED','Inquiry follow-up changes status')
check(len(http(front+'/inquiries/'+iid+'/followups',a))==1,'Inquiry follow-up history')
app=http(front+'/inquiries/'+iid+'/convert',a,'POST',{'reference':'D-INQUIRY-1'})
check(http(front+'/inquiries/'+iid+'/convert',a,'POST',{'reference':'D-INQUIRY-1'})['id']==app['id'],'Inquiry conversion exact replay')
http(front+'/inquiries/'+iid+'/convert',a,'POST',{'reference':'D-INQUIRY-2'},409)
check(any(row['id']==app['id'] and row['status']=='PENDING' for row in http(path(td,'admissions'),a)),'Conversion creates pending application only')
check(len(http(path(td,'students'),a))==2,'Inquiry conversion does not enroll students')
check(not http(path(tb,'front-office'),b)['inquiries'],'Inquiry data tenant isolated')
# All logical tables are explicitly catalogued and tenant-filtered.
catalog=path(tc,'export/catalog')
http(catalog,b,expected=403);http(catalog,t,expected=403)
datasets={r['resource']:r for r in http(catalog,a)['datasets']}
check(len(datasets)==96,'Complete logical export dataset catalog')
check('content' not in datasets['student-documents']['columns'] and 'object_version' not in datasets['student-documents']['columns'] and 'checkout_url' not in datasets['hosted-checkouts']['columns'],'Sensitive storage and checkout fields excluded')
export=path(tc,'export/records')
check(len(http(export+'/students',a)['rows'])==1,'Export students scoped')
check({r['id'] for r in http(export+'/subscription-plan-versions',a)['rows']}=={plan2},'Only referenced global plan versions exported')
check(all(r['tenant_id']==tc for r in http(export+'/memberships',a)['rows']),'Non-RLS membership table explicitly filtered')
check(not http(path(tb,'export/records/identity-invitations'),b)['rows'],'Other tenant invitation data excluded')
http(export+'/students',b,expected=403);http(export+'/students',t,expected=403)
http(export+'/students?limit=1001',a,expected=400);http(export+'/students?offset=-1',a,expected=400)
http(export+'/students?offset=100001',a,expected=400)
http(export+'/unknown',a,expected=404)
first_page=http(export+'/audit-events?limit=1',a)
check(first_page['nextCursor'] and first_page['through'] is not None,'Audit export snapshot boundary supplied')
second_page=http(export+'/audit-events?limit=1&'+urllib.parse.urlencode({'after':first_page['nextCursor'],'through':first_page['through']}),a)
check(second_page['rows'][0]['id']!=first_page['rows'][0]['id'] and second_page['through']==first_page['through'],'Audit continuation excludes later export events')
http(export+'/audit-events?offset=1',a,expected=400)
http(export+'/audit-events?after='+first_page['nextCursor'],a,expected=400)
http(export+'/staff?after='+first_page['nextCursor'],a,expected=400)
http(export+'/staff?after=bad',a,expected=400)
# Traverse every allowlisted dataset at least once; test composite and UUID keysets.
for resource in datasets:
 page=http(export+'/'+resource+'?limit=1',a)
 if page['nextCursor']:
  query={'limit':1,'after':page['nextCursor']}
  if page['through'] is not None:query['through']=page['through']
  follow=http(export+'/'+resource+'?'+urllib.parse.urlencode(query),a)
  check(follow['rows'] and follow['rows'][0]!=page['rows'][0],'Keyset continuation '+resource)

add(tb,b,'fee-structures',{'classId':cb,'name':'Browser monthly tuition','amount':'12500'})
print(f'Integration suite: {passed} assertions passed')

# Search the full audit history with admin authorization and stable keysets.
audit_search=path(tc,'audit-search')
http(audit_search,b,expected=403);http(audit_search,t,expected=403)
search_page=http(audit_search+'?limit=1',a)
check(len(search_page['rows'])==1 and isinstance(search_page['rows'][0]['id'],str),'Audit IDs use lossless decimal strings')
check(search_page['nextBefore'] and search_page['through'],'Audit search supplies continuation boundary')
continuation={'limit':1,'before':search_page['nextBefore'],'through':search_page['through']}
next_search=http(audit_search+'?'+urllib.parse.urlencode(continuation),a)
check(int(next_search['rows'][0]['id'])<int(search_page['rows'][0]['id']),'Audit keyset excludes previously returned events')
check(next_search['through']==search_page['through'],'Audit boundary stable across pages')
event=search_page['rows'][0]
filtered=http(audit_search+'?'+urllib.parse.urlencode({'actor':event['actor'],'action':event['action'],'target':event['target_id']}),a)
check(filtered['rows'] and all(r['actor']==event['actor'] and r['action']==event['action'] and r['target_id']==event['target_id'] for r in filtered['rows']),'Audit filters applied together')
check(not http(audit_search+'?actor='+urllib.parse.quote("' OR 1=1 --"),a)['rows'],'Audit actor filter is parameterized')
check(not http(audit_search+'?from=2000-01-01&to=2000-01-01',a)['rows'],'Audit date range enforced')
for query in ['limit=0','limit=101','before=1','before=2&through=1','through=-1','through=9223372036854775808','from=2026-02-02&to=2026-02-01','target=invalid']:
 http(audit_search+'?'+query,a,expected=400)
print(f'Integration suite including audit search: {passed} assertions passed')

# Dedicated tenant exercises batch promotion and cross-tenant denials without changing earlier fixtures.
life_t=tenant('Lifecycle Demo',a)
life_school=add(life_t,a,'schools',{'name':'Lifecycle School','code':'L'})
life_today=datetime.now(timezone(timedelta(hours=5,minutes=30))).date()
old_start=life_today-timedelta(days=400);old_end=life_today-timedelta(days=2)
new_start=life_today-timedelta(days=1);new_end=life_today+timedelta(days=360)
for label,start,end in [('Prior',old_start,old_end),('Current',new_start,new_end)]:
 add(life_t,a,'extended/academic-years',{'schoolId':life_school,'label':label,'startsOn':str(start),'endsOn':str(end)})
old_class=add(life_t,a,'classes',{'schoolId':life_school,'name':'Grade 5','academicYear':'Prior'})
new_class=add(life_t,a,'classes',{'schoolId':life_school,'name':'Grade 6','academicYear':'Current'})
life_student=add(life_t,a,'students',{'schoolId':life_school,'classId':old_class,'admissionNo':'L1','name':'Synthetic Student'})
life=path(life_t,'student-lifecycle')
http(life,b,expected=403)
http(life+'/promotions/preview',a,'POST',{'sourceClassId':old_class,'targetClassId':cb},404)
params={'sourceClassId':old_class,'targetClassId':new_class}
reviewed=http(life+'/promotions/preview',a,'POST',params)
check(reviewed['studentCount']==1,'Promotion previews active class roster')
commit={**params,'requestId':str(uuid.uuid4()),'digest':reviewed['digest'],'confirmed':True,'reason':'Reviewed annual promotion'}
http(life+'/promotions/commit',a,'POST',{**commit,'confirmed':False},400)
http(life+'/promotions/commit',a,'POST',{**commit,'digest':'0'*64},409)
check(not http(life+'/promotions/commit',a,'POST',commit)['replayed'],'Reviewed promotion commits')
check(http(life+'/promotions/commit',a,'POST',commit)['replayed'],'Exact promotion replay')
check(http(path(life_t,'students'),a)[0]['class_id']==new_class,'Student class updated')
check(len(http(path(life_t,'extended/student-transitions'),a))==1,'Promotion preserves transition history')
http(life+'/documents/'+str(uuid.uuid4())+'/reviews',a,expected=404)
http(life+'/documents/'+str(uuid.uuid4())+'/reviews',b,expected=403)
check(not http(path(tb,'student-lifecycle'),b)['runs'],'Promotion runs tenant isolated')
# Insert synthetic metadata via the disposable DB only; this tests review, not scanner authenticity.
import hashlib
fixture_doc=str(uuid.uuid4())
fixture_bytes=b'%PDF-1.4\n%%EOF\n'
fixture_sql=f"BEGIN; SELECT set_config('edu.tenant','{life_t}',true); INSERT INTO student_documents(tenant_id,id,student_id,filename,content,digest,uploaded_by) VALUES('{life_t}','{fixture_doc}','{life_student}','fixture.pdf',decode('{fixture_bytes.hex()}','hex'),'{hashlib.sha256(fixture_bytes).hexdigest()}','synthetic-fixture'); COMMIT;"
subprocess.check_output(['docker','compose','exec','-T','-e','PGPASSWORD=dev-app-only','db','psql','-h','127.0.0.1','-U','edu_app','-d','edusphere','-Atq','-v','ON_ERROR_STOP=1','-c',fixture_sql],text=True)
review_url=life+'/documents/'+fixture_doc+'/reviews'
review={'requestId':str(uuid.uuid4()),'decision':'VERIFIED','evidenceReference':'FIXTURE-1','reason':'Synthetic evidence reviewed'}
http(review_url,b,'POST',review,403)
http(review_url,a,'POST',{**review,'decision':'UNKNOWN'},400)
check(not http(review_url,a,'POST',review)['replayed'],'Document review recorded')
check(http(review_url,a,'POST',review)['replayed'],'Document review exact replay')
http(review_url,a,'POST',{**review,'reason':'Changed reason'},409)
check(len(http(review_url,a))==1,'Document review history is append-only and replay safe')
http(review_url,a,'POST',{**review,'requestId':str(uuid.uuid4()),'decision':'REJECTED','reason':'Superseding synthetic review'})
check(len(http(review_url,a))==2,'Superseding review preserves previous evidence')
check(http(life,a)['documents'][0]['decision']=='REJECTED','Latest document decision shown')
print(f'Integration suite including student lifecycle: {passed} assertions passed')

# V28: immutable credentials and scoped question review.
for who,role in [(t,'TEACHER'),(p,'PARENT'),(st,'STUDENT')]:
 http(path(life_t,'memberships'),a,'PUT',{'subject':subject(who),'role':role,'active':'true'})
http(path(life_t,'teacher-classes'),a,'POST',{'subject':subject(t),'classId':new_class})
for who in [p,st]:http(path(life_t,'student-access'),a,'POST',{'subject':subject(who),'studentId':life_student})
cred=path(life_t,'student-credentials')
issue={'requestId':str(uuid.uuid4()),'studentId':life_student,'kind':'BONAFIDE','expiresOn':str(life_today+timedelta(days=90)),'purpose':'Synthetic enrollment evidence'}
http(cred,t,expected=403);http(cred,b,expected=403);http(cred,p,'POST',issue,403)
http(cred,a,'POST',{**issue,'studentId':z},404)
http(cred,a,'POST',{**issue,'expiresOn':str(life_today-timedelta(days=1))},400)
check(not http(cred,a,'POST',issue)['replayed'],'Credential issued once')
check(http(cred,a,'POST',issue)['replayed'],'Credential exact replay')
http(cred,a,'POST',{**issue,'purpose':'Different'},409)
cid=issue['requestId']
check(http(cred+'/'+cid,p)['status']=='VALID','Linked parent can verify')
check(http(cred+'/'+cid,st)['student_name']=='Synthetic Student','Linked student credential snapshot')
http(path(life_t,'students/'+life_student),a,'PUT',{'name':'Updated Student'})
check(http(cred+'/'+cid,a)['student_name']=='Synthetic Student','Issued snapshot immutable')
pdf(cred+'/'+cid+'/download',p)
http(cred+'/'+cid+'/revoke',p,'POST',{'reason':'Forbidden'},403)
http(cred+'/'+cid+'/revoke',a,'POST',{'reason':'Synthetic replacement'})
check(http(cred+'/'+cid,st)['status']=='REVOKED','Revocation visible to linked student')
http(cred+'/'+cid+'/download',p,expected=409)
check(not http(path(tb,'student-credentials'),b)['credentials'],'Credential tenant isolation')
qb=path(life_t,'question-bank')
sub=add(life_t,a,'subjects',{'schoolId':life_school,'name':'Mathematics','code':'MATH'})
question={'requestId':str(uuid.uuid4()),'classId':new_class,'subjectId':sub,'kind':'DESCRIPTIVE','difficulty':'MEDIUM','topic':'Arithmetic','prompt':'Explain addition.','answer':'Combine quantities.','marks':5}
http(qb,p,expected=403);http(qb,st,expected=403);http(qb,b,expected=403)
http(qb,t,'POST',{**question,'classId':old_class},403)
http(qb,t,'POST',{**question,'marks':0},400)
check(not http(qb,t,'POST',question)['replayed'],'Assigned teacher authors version')
check(http(qb,t,'POST',question)['replayed'],'Question exact replay')
qid=question['requestId']
http(qb+'/'+qid+'/review',t,'POST',{'decision':'APPROVED','reason':'Forbidden'},403)
http(qb+'/'+qid+'/review',a,'POST',{'decision':'APPROVED','reason':'Reviewed model answer'})
check(http(qb,t)['rows'][0]['decision']=='APPROVED','Reviewed question available to assigned teacher')
revision={**question,'requestId':str(uuid.uuid4()),'previousVersionId':qid,'prompt':'Explain addition with an example.'}
http(qb,t,'POST',revision)
check(http(qb,t,'POST',revision)['replayed'],'Question revision replay')
http(qb,t,'POST',{**revision,'requestId':str(uuid.uuid4())},409)
check({q['version'] for q in http(qb,a)['rows']}=={1,2},'Original question version preserved')
check(not http(path(tb,'question-bank'),b)['rows'],'Question bank tenant isolation')
print(f'Integration suite including credentials and question bank: {passed} assertions passed')

add(tb,b,'subjects',{'schoolId':sb,'name':'Browser credential mathematics','code':'BROWSER-MATH'})

# V29: school-scoped accounting and approved paper assembly.
ledger=path(life_t,'accounting')
http(ledger,t,expected=403);http(ledger,b,expected=403)
acct1={'requestId':str(uuid.uuid4()),'schoolId':life_school,'code':'1000','name':'Cash','kind':'ASSET'}
acct2={'requestId':str(uuid.uuid4()),'schoolId':life_school,'code':'4000','name':'Income','kind':'INCOME'}
check(not http(ledger+'/accounts',a,'POST',acct1)['replayed'],'Account created')
check(http(ledger+'/accounts',a,'POST',acct1)['replayed'],'Account replay')
http(ledger+'/accounts',a,'POST',acct2)
http(ledger+'/accounts',a,'POST',{**acct1,'requestId':str(uuid.uuid4())},409)
posting={'requestId':str(uuid.uuid4()),'schoolId':life_school,'postedOn':str(life_today-timedelta(days=1)),'debitAccount':acct1['requestId'],'creditAccount':acct2['requestId'],'amountMinor':12345,'reference':'SYNTHETIC-001','memo':'Test ledger only','confirmed':True}
http(ledger+'/journals',a,'POST',{**posting,'creditAccount':acct1['requestId']},400)
http(ledger+'/journals',a,'POST',{**posting,'amountMinor':0},400)
http(ledger+'/journals',a,'POST',{**posting,'confirmed':False},400)
http(ledger+'/journals',a,'POST',{**posting,'creditAccount':str(uuid.uuid4())},409)
check(not http(ledger+'/journals',a,'POST',posting)['replayed'],'Balanced journal posted')
check(http(ledger+'/journals',a,'POST',posting)['replayed'],'Journal replay')
http(ledger+'/journals',a,'POST',{**posting,'amountMinor':12346},409)
view=ledger+'?schoolId='+life_school
trial=http(view,a)['trialBalance']
check(sum(int(x['net_minor']) for x in trial)==0 and int(trial[0]['net_minor'])==12345,'Exact balanced trial balance')
close={'requestId':str(uuid.uuid4()),'schoolId':life_school,'through':posting['postedOn'],'reason':'Reviewed synthetic close','confirmed':True}
http(ledger+'/close',a,'POST',close)
check(http(ledger+'/close',a,'POST',close)['replayed'],'Close replay')
http(ledger+'/journals',a,'POST',{**posting,'requestId':str(uuid.uuid4()),'reference':'SYNTHETIC-002'},409)
reverse={'requestId':str(uuid.uuid4()),'postedOn':str(life_today),'reason':'Synthetic reversal','confirmed':True}
http(ledger+'/journals/'+posting['requestId']+'/reverse',a,'POST',reverse)
check(http(ledger+'/journals/'+posting['requestId']+'/reverse',a,'POST',reverse)['replayed'],'Reversal replay')
http(ledger+'/journals/'+posting['requestId']+'/reverse',a,'POST',{**reverse,'requestId':str(uuid.uuid4())},409)
check(all(int(x['net_minor'])==0 for x in http(view,a)['trialBalance']),'Reversal offsets original balances')
check(len(http(view,a)['journals'])==2,'Original and reversal preserved')
http(ledger+'?schoolId='+sb,a,expected=404)
check(not http(path(tb,'accounting')+'?schoolId='+sb,b)['journals'],'Ledger tenant isolated')
papers=path(life_t,'question-papers')
paper={'requestId':str(uuid.uuid4()),'classId':new_class,'subjectId':sub,'title':'Synthetic arithmetic paper','durationMinutes':30,'instructions':'Answer all questions','questionIds':[qid],'confirmed':True}
http(papers,p,expected=403);http(papers,st,expected=403);http(papers,b,expected=403)
http(papers,t,'POST',{**paper,'confirmed':False},400)
http(papers,t,'POST',{**paper,'questionIds':[revision['requestId']]},404)
http(papers,t,'POST',{**paper,'questionIds':[qid,qid]},400)
check(not http(papers,t,'POST',paper)['replayed'],'Approved question paper assembled')
check(http(papers,t,'POST',paper)['replayed'],'Paper replay')
http(papers,t,'POST',{**paper,'title':'Different'},409)
paper_url=papers+'/'+paper['requestId']+'/download'
check('Combine quantities.' not in ' '.join(http(paper_url,t)['lines']),'Question paper excludes marking guidance')
check('Combine quantities.' in ' '.join(http(paper_url+'?answerKey=true',a)['lines']),'Separate authorized marking guide')
http(paper_url,p,expected=403)
pdf(paper_url+'?format=pdf',t)
check(not http(path(tb,'question-papers'),b)['papers'],'Question papers tenant isolated')
print(f'Integration suite including ledger and papers: {passed} assertions passed')

# Mobile reads use these same REST resources. Verify durable rows after HTTP writes.
def stored(sql):
 return subprocess.check_output(['docker','compose','exec','-T','db','psql','-U','postgres','-d','edusphere','-Atq','-v','ON_ERROR_STOP=1','-c',sql],text=True).strip()
check(stored("select count(*) from students where tenant_id='"+life_t+"' and id='"+life_student+"' and name='Updated Student'")=='1','Updated student exists in PostgreSQL')
check(stored("select count(*) from student_credentials where tenant_id='"+life_t+"' and id='"+cid+"'")=='1','Credential stored in PostgreSQL')
check(stored("select count(*) from question_papers where tenant_id='"+life_t+"' and id='"+paper['requestId']+"'")=='1','Question paper stored in PostgreSQL')
check(stored("select count(*) from ledger_journals where tenant_id='"+life_t+"' and school_id='"+life_school+"'")=='2','Both ledger entries stored in PostgreSQL')
check(any(r['id']==life_student and r['name']=='Updated Student' for r in http(path(life_t,'directory/students')+'?limit=200&offset=0',a)['rows']),'Mobile directory reads persisted student')
check(any(r['id']==paper['requestId'] for r in http(papers,t)['papers']),'Mobile paper list reads persisted paper')
print(f'Integration suite including direct persistence checks: {passed} assertions passed')
