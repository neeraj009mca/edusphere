import {z} from 'zod';
import {readJson} from './snapshot.mjs';

const id = z.uuid();
const money = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const date = z.iso.date();
const paging = {limit: z.number().int().min(1).max(100).default(25), offset: z.number().int().min(0).max(10000).default(0)};
const student = z.object({id, school_id: id, class_id: id, admission_no: z.string().max(40), name: z.string().max(150), active: z.boolean()});
const page = schema => z.object({rows: z.array(schema).max(100), nextOffset: z.number().int().min(0).max(10000).nullable(), limit: z.number().int().min(1).max(100), offset: z.number().int().min(0).max(10000)});

export async function apiRequest(config, suffix, {method = 'GET', body} = {}) {
  const url = new URL(config.url);
  url.pathname = url.pathname.replace(/\/dashboard$/, '/') + suffix.split('?')[0];
  url.search = suffix.includes('?') ? suffix.slice(suffix.indexOf('?')) : '';
  let response;
  try {
    response = await fetch(url, {method, redirect: 'error', signal: AbortSignal.timeout(5000),
      headers: {Authorization: `Bearer ${config.token}`, Accept: 'application/json', ...(body ? {'Content-Type': 'application/json'} : {})},
      ...(body ? {body: JSON.stringify(body)} : {})});
  } catch { throw new Error('EduSphere could not be reached. For updates, refresh the record before trying again.'); }
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    if ([401, 403].includes(response.status)) throw new Error('EduSphere denied access. Check your session and administrator membership.');
    if (response.status === 404) throw new Error('Student not found.');
    if (response.status === 409) throw new Error('The record changed. Refresh it and prepare a new update.');
    throw new Error('EduSphere could not complete the request. For updates, refresh the record before trying again.');
  }
  try { return await readJson(response, 131072); }
  catch { throw new Error('EduSphere returned an unreadable result. For updates, refresh the record before trying again.'); }
}

export function registerRecordTools(server, config) {
  const register = (name, title, inputSchema, outputSchema, execute, write = false) => {
    server.registerTool(name, {title, description: title + '. Uses the current user and organization; amounts are INR paise.', inputSchema,
      annotations: {readOnlyHint: !write, destructiveHint: write, idempotentHint: !write, openWorldHint: true}}, async args => {
      try {
        const data = outputSchema.parse(await execute(args));
        return {structuredContent: data, content: [{type: 'text', text: JSON.stringify(data)}]};
      } catch (error) {
        return {isError: true, content: [{type: 'text', text: error instanceof z.ZodError ? 'EduSphere returned an invalid record.' : error.message}]};
      }
    });
  };
  register('search_students', 'Search students by name or admission number', z.strictObject({query: z.string().trim().max(100).default(''), ...paging}), page(student),
    ({query, limit, offset}) => apiRequest(config, 'directory/students?' + new URLSearchParams({q: query, limit: String(limit), offset: String(offset)})));
  register('get_student', 'Retrieve a student record', z.strictObject({studentId: id}), student,
    ({studentId}) => apiRequest(config, `assistant-records/students/${studentId}`));
  register('get_student_attendance', 'Retrieve a student attendance page for a date range',
    z.strictObject({studentId: id, from: date, to: date, ...paging}).refine(a => a.from <= a.to && Date.parse(a.to) - Date.parse(a.from) <= 366 * 86400000, 'Use an ordered date range of at most 366 days'),
    page(z.object({student_id: id, day: date, status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'])})),
    ({studentId, from, to, limit, offset}) => apiRequest(config, `assistant-records/students/${studentId}/attendance?` + new URLSearchParams({from, to, limit: String(limit), offset: String(offset)})));
  register('get_student_fees', 'Retrieve a student invoice page and complete fee totals', z.strictObject({studentId: id, ...paging}),
    page(z.object({id, student_id: id, reference: z.string().max(80), amount: money, paid: money, due_date: date})).extend({currency: z.literal('INR'), totals: z.object({amountMinor: money, paidMinor: money, outstandingMinor: money})}),
    ({studentId, limit, offset}) => apiRequest(config, `assistant-records/students/${studentId}/fees?` + new URLSearchParams({limit: String(limit), offset: String(offset)})));
  if (config.allowWrites) register('update_student_name', 'Update a student name after reviewing and confirming the exact change',
    z.strictObject({studentId: id, expectedName: z.string().min(1).max(150), name: z.string().trim().min(1).max(150), confirm: z.literal(true)}), z.object({id}),
    ({studentId, expectedName, name}) => apiRequest(config, `students/${studentId}`, {method: 'PUT', body: {expectedName, name}}), true);
}
