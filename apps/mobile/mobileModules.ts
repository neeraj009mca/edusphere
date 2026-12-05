import type {Row} from '../../packages/shared/api';

export type FormSpec = {method: string; fields: string[]};
export type NavigationGroup = {name: string; items: string[]};

export const mobileForms: Record<string, FormSpec> = {
  schools: {method: 'POST', fields: ['name', 'code']},
  classes: {method: 'POST', fields: ['schoolId', 'name', 'academicYear']},
  students: {method: 'POST', fields: ['schoolId', 'classId', 'admissionNo', 'name']},
  staff: {method: 'POST', fields: ['schoolId', 'name', 'employeeNo']},
  attendance: {method: 'PUT', fields: ['studentId', 'day', 'status']},
  invoices: {method: 'POST', fields: ['studentId', 'reference', 'amount', 'dueDate']},
  payments: {method: 'POST', fields: ['invoiceId', 'reference', 'amount']},
  exams: {method: 'POST', fields: ['classId', 'name', 'maxMarks']},
  marks: {method: 'PUT', fields: ['examId', 'studentId', 'earned']},
  homework: {method: 'POST', fields: ['classId', 'title', 'body', 'dueDate']},
  announcements: {method: 'POST', fields: ['title', 'body']},
  memberships: {method: 'PUT', fields: ['subject', 'role', 'active']},
  'student-access': {method: 'POST', fields: ['subject', 'studentId']},
  'teacher-classes': {method: 'POST', fields: ['subject', 'classId']},
  publish: {method: 'POST', fields: ['examId']},
  'edit-student': {method: 'PUT', fields: ['studentId', 'name']},
  'platform-create': {method: 'POST', fields: ['name', 'slug', 'adminSubject']},
  'platform-status': {method: 'PATCH', fields: ['tenantId', 'status']},
  branches: {method: 'POST', fields: ['schoolId', 'name', 'code']},
  subjects: {method: 'POST', fields: ['schoolId', 'name', 'code']},
  timetable: {method: 'POST', fields: ['classId', 'subjectId', 'teacherSubject', 'weekday', 'startsAt', 'endsAt']},
  'library-copies': {method: 'POST', fields: ['schoolId', 'title', 'accessionNo']},
  'library-loans': {method: 'POST', fields: ['copyId', 'studentId', 'issuedOn', 'dueOn']},
  'return-loan': {method: 'PUT', fields: ['loanId', 'returnedOn']},
  inventory: {method: 'POST', fields: ['schoolId', 'name', 'sku']},
  'stock-movements': {method: 'POST', fields: ['itemId', 'delta', 'reason']},
  'fee-structures': {method: 'POST', fields: ['classId', 'name', 'amount']},
  'privacy-requests': {method: 'POST', fields: ['kind', 'details']},
  'privacy-status': {method: 'PUT', fields: ['requestId', 'status']},
  'transport-routes': {method: 'POST', fields: ['schoolId', 'name', 'routeCode']},
  'transport-vehicles': {method: 'POST', fields: ['schoolId', 'routeId', 'registration', 'capacity']},
  'transport-allocations': {method: 'POST', fields: ['vehicleId', 'studentId', 'startedOn']},
  'transport-close': {method: 'PUT', fields: ['transportAllocationId', 'endedOn']},
  'hostel-rooms': {method: 'POST', fields: ['schoolId', 'building', 'roomNo', 'capacity']},
  'hostel-allocations': {method: 'POST', fields: ['roomId', 'studentId', 'startedOn']},
  'hostel-close': {method: 'PUT', fields: ['hostelAllocationId', 'endedOn']},
  'payroll-records': {method: 'POST', fields: ['staffId', 'periodStart', 'grossMinor', 'deductionsMinor']},
  'payroll-approve': {method: 'PUT', fields: ['payrollId']},
  'payroll-paid': {method: 'PUT', fields: ['payrollId', 'paymentReference']},
  'attendance-corrections': {method: 'POST', fields: ['studentId', 'day', 'status', 'reason']},
  'platform-plans': {method: 'POST', fields: ['code', 'version', 'name', 'monthlyMinor', 'studentLimit']},
  'platform-assign-plan': {method: 'POST', fields: ['tenantId', 'planId', 'reference']},
  'notification-read': {method: 'PUT', fields: ['notificationId']},
  'import-preview': {method: 'POST', fields: ['importKind', 'schoolId', 'classId', 'reference', 'rows']},
  'import-commit': {method: 'POST', fields: ['importKind', 'schoolId', 'classId', 'reference', 'rows', 'digest']},
  'student-transitions': {method: 'POST', fields: ['studentId', 'classId', 'reason']},
  'school-branding': {method: 'POST', fields: ['schoolId', 'displayName', 'accent']},
  'academic-years': {method: 'POST', fields: ['schoolId', 'label', 'startsOn', 'endsOn']},
  'period-attendance': {method: 'POST', fields: ['studentId', 'day', 'period', 'status']},
  'offline-refunds': {method: 'POST', fields: ['paymentId', 'reference', 'amount', 'reason']},
  'homework-submit': {method: 'POST', fields: ['studentId', 'homeworkId', 'body']},
  'homework-feedback': {method: 'PUT', fields: ['submissionId', 'feedback']},
  'processing-records': {method: 'POST', fields: ['studentId', 'noticeVersion', 'purpose', 'basis', 'evidenceReference', 'guardianVerified']},
  'consent-withdraw': {method: 'PUT', fields: ['processingId']},
  'transport-stops': {method: 'POST', fields: ['routeId', 'name', 'sequenceNo']},
};

export const navigationGroups: NavigationGroup[] = [
  {name: 'Workspace', items: ['dashboard', 'portal', 'ai-assistant', 'operations-assistant', 'school-engagement', 'front-office', 'notifications', 'notification-read']},
  {name: 'Organization', items: ['schools', 'school-branding', 'academic-years', 'branches', 'classes', 'subjects', 'staff', 'memberships', 'student-access', 'teacher-classes']},
  {name: 'Students & learning', items: ['students', 'student-lifecycle', 'student-credentials', 'question-bank', 'question-papers', 'import-preview', 'import-commit', 'imports', 'student-transitions', 'edit-student', 'attendance', 'attendance-corrections', 'period-attendance', 'timetable', 'exams', 'marks', 'publish', 'homework', 'homework-submit', 'homework-submissions', 'homework-feedback', 'announcements']},
  {name: 'Finance', items: ['fee-structures', 'fee-billing', 'accounting', 'invoices', 'payments', 'offline-refunds', 'subscription-history']},
  {name: 'Resources', items: ['library-copies', 'library-loans', 'return-loan', 'inventory', 'stock-movements']},
  {name: 'Transport & hostel', items: ['transport-routes', 'transport-stops', 'transport-vehicles', 'transport-allocations', 'transport-close', 'hostel-rooms', 'hostel-allocations', 'hostel-close']},
  {name: 'Payroll', items: ['payroll-records', 'payroll-approve', 'payroll-paid']},
  {name: 'Governance', items: ['privacy-requests', 'privacy-status', 'processing-records', 'consent-withdraw', 'audit']},
  {name: 'Platform', items: ['platform-metrics', 'platform-create', 'platform-status', 'platform-plans', 'platform-assign-plan', 'release-controls']},
];

export const referenceResources: Record<string, string> = {
  notificationId: 'notifications', paymentId: 'payments', homeworkId: 'homework', submissionId: 'homework-submissions',
  processingId: 'processing-records', schoolId: 'schools', classId: 'classes', studentId: 'students',
  invoiceId: 'invoices', examId: 'exams', subjectId: 'subjects', teacherSubject: 'memberships',
  copyId: 'library-copies', loanId: 'library-loans', itemId: 'inventory', requestId: 'privacy-requests',
  routeId: 'transport-routes', vehicleId: 'transport-vehicles', roomId: 'hostel-rooms', staffId: 'staff',
  transportAllocationId: 'transport-allocations', hostelAllocationId: 'hostel-allocations', payrollId: 'payroll-records',
};

const extendedPages = new Set([
  'student-transitions', 'school-branding', 'academic-years', 'period-attendance', 'offline-refunds',
  'homework-submissions', 'processing-records', 'transport-stops',
]);
const operationsPages = new Set([
  'transport-routes', 'transport-vehicles', 'transport-allocations', 'hostel-rooms',
  'hostel-allocations', 'payroll-records', 'attendance-corrections',
]);

export function resourcePath(name: string): string {
  if (name === 'subscription-history') return 'subscription/assignments';
  if (extendedPages.has(name)) return `extended/${name}`;
  if (operationsPages.has(name)) return `operations/${name}`;
  return name;
}

export function actionPath(page: string, body: Row): string {
  if (page === 'notification-read') return `notifications/${String(body.notificationId)}/read`;
  if (page === 'import-preview') return 'imports/preview';
  if (page === 'import-commit') return 'imports/commit';
  if (page === 'homework-submit') return 'extended/homework-submissions';
  if (page === 'homework-feedback') return `extended/homework-submissions/${String(body.submissionId)}/feedback`;
  if (page === 'consent-withdraw') return `extended/processing-records/${String(body.processingId)}/withdraw`;
  if (page === 'transport-close') return `operations/transport-allocations/${String(body.transportAllocationId)}/close`;
  if (page === 'hostel-close') return `operations/hostel-allocations/${String(body.hostelAllocationId)}/close`;
  if (page === 'payroll-approve' || page === 'payroll-paid') return `operations/payroll-records/${String(body.payrollId)}/status`;
  return resourcePath(page);
}

export function mobileNavigation(role: string | undefined, directoryAccess: string[], platform: boolean): string[] {
  if (!platform&&!['ADMIN','TEACHER','PARENT','STUDENT'].includes(role||''))return [];
  if (platform) return ['platform-metrics', 'platform-create', 'platform-status', 'platform-plans', 'platform-assign-plan', 'release-controls'];
  const admin = role === 'ADMIN';
  let pages = admin
    ? ['dashboard', 'operations-assistant', 'notifications', 'notification-read', 'subscription-history', 'import-preview', 'import-commit', 'imports', 'student-transitions', 'school-branding', 'academic-years', 'period-attendance', 'offline-refunds', 'homework-submissions', 'homework-feedback', 'processing-records', 'consent-withdraw', 'transport-stops', 'schools', 'branches', 'classes', 'subjects', 'students', 'edit-student', 'staff', 'attendance', 'attendance-corrections', 'timetable', 'fee-structures', 'invoices', 'payments', 'exams', 'marks', 'publish', 'homework', 'announcements', 'memberships', 'student-access', 'teacher-classes', 'library-copies', 'library-loans', 'return-loan', 'inventory', 'stock-movements', 'privacy-requests', 'privacy-status', 'audit', 'transport-routes', 'transport-vehicles', 'transport-allocations', 'transport-close', 'hostel-rooms', 'hostel-allocations', 'hostel-close', 'payroll-records', 'payroll-approve', 'payroll-paid']
    : role === 'TEACHER'
      ? ['portal', 'notifications', 'notification-read', 'attendance', 'period-attendance', 'homework', 'homework-submissions', 'homework-feedback', 'privacy-requests', ...directoryAccess]
      : role === 'STUDENT'
        ? ['portal', 'notifications', 'notification-read', 'homework-submit', 'homework-submissions', 'period-attendance', 'privacy-requests']
        : ['portal', 'notifications', 'notification-read', 'homework-submissions', 'period-attendance', 'privacy-requests'];

  if (['ADMIN', 'TEACHER', 'PARENT', 'STUDENT'].includes(role || '')) pages.push('school-engagement', 'ai-assistant');
  if (admin) pages.push('fee-billing', 'front-office', 'student-lifecycle', 'accounting');
  if (['ADMIN', 'PARENT', 'STUDENT'].includes(role || '')) pages.push('student-credentials', 'release-controls');
  if (['ADMIN', 'TEACHER'].includes(role || '')) pages.push('question-bank', 'question-papers');
  return [...new Set(pages)];
}

const explicitLabels: Record<string, string> = {
  'front-office': 'Front office & admissions CRM',
  'fee-billing': 'Monthly fee billing',
  'school-engagement': 'School calendar & family services',
  'school-branding': 'School appearance',
  'student-access': 'Student access',
  'teacher-classes': 'Teacher assignments',
  'notification-read': 'Mark notification read',
  'platform-metrics': 'Platform overview',
  'platform-create': 'Create tenant',
  'platform-status': 'Tenant status',
  'platform-plans': 'Subscription plans',
  'platform-assign-plan': 'Assign plan',
  'release-controls': 'Release controls',
  publish: 'Publish exam',
  'edit-student': 'Edit student',
  'import-preview': 'Preview import',
  'import-commit': 'Commit import',
  'homework-submit': 'Submit homework',
  'homework-feedback': 'Homework feedback',
  'consent-withdraw': 'Withdraw consent',
  'return-loan': 'Return loan',
  'privacy-status': 'Privacy status',
  'transport-close': 'Close transport allocation',
  'hostel-close': 'Close hostel allocation',
  'payroll-approve': 'Approve payroll',
  'payroll-paid': 'Mark payroll paid',
};

export function moduleLabel(key: string): string {
  return explicitLabels[key] ?? key.replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase());
}

export const noList = new Set([
  'platform-assign-plan', 'notification-read', 'import-preview', 'import-commit', 'homework-submit',
  'homework-feedback', 'consent-withdraw', 'student-access', 'teacher-classes', 'publish',
  'edit-student', 'platform-create', 'platform-status', 'return-loan', 'privacy-status',
  'transport-close', 'hostel-close', 'payroll-approve', 'payroll-paid',
]);

export function shouldLoadList(page: string, role: string | undefined, platform: boolean): boolean {
  if (platform) return page === 'platform-metrics' || page === 'platform-plans';
  if (page === 'students' || page === 'staff') return false;
  if (['accounting', 'question-papers', 'student-credentials', 'question-bank', 'student-lifecycle', 'ai-assistant', 'operations-assistant', 'audit', 'release-controls', 'school-engagement', 'fee-billing', 'front-office','school-branding'].includes(page)) return false;
  return !noList.has(page) && (role === 'ADMIN' || page === 'portal' || ['homework-submissions', 'period-attendance', 'notifications'].includes(page));
}

export function tenantActionPath(page: string, tenant: string, body: Row): string {
  if (page === 'publish') return `exams/${String(body.examId)}/publish`;
  if (page === 'edit-student') return `students/${String(body.studentId)}`;
  if (page === 'return-loan') return `library-loans/${String(body.loanId)}/return`;
  if (page === 'privacy-status') return `privacy-requests/${String(body.requestId)}/status`;
  return actionPath(page, body);
}
