import {z} from 'zod';

const amount = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const dashboardSchema = z.object({
  students: amount, staff: amount, schools: amount, classes: amount,
  present_today: amount, marked_today: amount, collected_minor: amount, outstanding_minor: amount
}).refine(row => row.present_today <= row.marked_today);
const demo = Object.freeze({
  students: 1248, staff: 82, schools: 3, classes: 42, present_today: 913, marked_today: 1000,
  collected_minor: 24500000, outstanding_minor: 5500000
});

function roundedPercent(numerator, denominator) {
  return denominator === 0n ? null : Number((200n * numerator + denominator) / (2n * denominator));
}

function snapshot(raw, source) {
  const row = dashboardSchema.safeParse(raw);
  if (!row.success) throw new Error('The EduSphere dashboard returned invalid metrics.');
  const m = row.data;
  return {
    source, fetchedAt: new Date().toISOString(), attendanceTimeZone: 'Asia/Kolkata', currency: 'INR',
    enrollment: {activeStudents: m.students, staffMembers: m.staff, schools: m.schools, classes: m.classes},
    attendance: {
      present: m.present_today, marked: m.marked_today,
      presentPercent: roundedPercent(BigInt(m.present_today), BigInt(m.marked_today))
    },
    fees: {
      collectedMinor: m.collected_minor, outstandingMinor: m.outstanding_minor,
      collectedPercent: roundedPercent(BigInt(m.collected_minor), BigInt(m.collected_minor) + BigInt(m.outstanding_minor))
    }
  };
}

export function configure(mode, env) {
  if (mode === '--demo') return {mode: 'demo'};
  if (mode !== '--sandbox') throw new Error('Select --demo or --sandbox.');
  let origin;
  try { origin = new URL(env.EDUSPHERE_MCP_API_ORIGIN); }
  catch { throw new Error('Set EDUSPHERE_MCP_API_ORIGIN to the sandbox API origin.'); }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname);
  if ((origin.protocol !== 'https:' && !(loopback && origin.protocol === 'http:')) ||
      origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('Use a bare HTTPS origin or an HTTP loopback origin.');
  }
  const tenant = env.EDUSPHERE_MCP_TENANT_ID ?? '';
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(tenant)) {
    throw new Error('Set EDUSPHERE_MCP_TENANT_ID to one sandbox organization UUID.');
  }
  const token = env.EDUSPHERE_MCP_ACCESS_TOKEN ?? '';
  if (!/^[A-Za-z0-9._~+\/-]+=*$/.test(token) || token.length > 16384) {
    throw new Error('Provide a valid short-lived sandbox access token via EDUSPHERE_MCP_ACCESS_TOKEN.');
  }
  return {mode: 'sandbox', url: new URL(`/api/v1/t/${tenant}/dashboard`, origin), token,
    allowWrites: env.EDUSPHERE_MCP_ALLOW_WRITES === 'true'};
}

export async function readJson(response, maximum = 32768) {
  let size = 0;
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Empty response.');
  const chunks = [];
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maximum) {
        await reader.cancel();
        throw new Error('Response too large.');
      }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } finally {
    reader.releaseLock();
  }
}

export async function getSnapshot(config) {
  if (config.mode === 'demo') return snapshot(demo, 'synthetic-demo');
  let response;
  try {
    response = await fetch(config.url, {
      method: 'GET', redirect: 'error', signal: AbortSignal.timeout(5000),
      headers: {Authorization: `Bearer ${config.token}`, Accept: 'application/json'}
    });
  } catch {
    throw new Error('Unable to reach the EduSphere sandbox dashboard.');
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    if (response.status === 401 || response.status === 403) {
      throw new Error('EduSphere denied dashboard access. Check the sandbox token and administrator membership.');
    }
    throw new Error('The EduSphere sandbox dashboard is unavailable.');
  }
  let data;
  try { data = await readJson(response); }
  catch { throw new Error('The EduSphere dashboard returned unreadable metrics.'); }
  return snapshot(data, 'sandbox-dashboard');
}
