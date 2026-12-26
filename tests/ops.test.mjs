// 운영 대시보드 (/api/ops/) — 운영 비밀번호(OPS · ME) · 운영자 토큰 받기 · 다시 받기 · 요약(숫자만) · Claude 는 요약만
import assert from 'node:assert/strict';
import { createOpsHandler, summaryOf, callList, funnelOf } from '../api/_ops-core.js';

const DAY = 24 * 3600 * 1000;
const NOW = Date.parse('2027-01-14T01:00:00Z'); // 한국 10시
const iso = (ms) => new Date(ms).toISOString();
const env = { ME_PASSWORD: 'pw', OPS_PASSWORD: 'ops-pw', CHECKLIST_AGENT_TOKEN: 'agent', CLASSLOGIC_OPERATOR_KEY: 'operator-key-0000001', CLASSLOGIC_URL: 'https://cl.test/' };

const rows = [
  { tenantId: 'hanbit', name: '한빛 음악학원', owner: '김하늘', phone: '01000001234', active: true, createdAt: iso(NOW - 5 * DAY), trialEndsAt: iso(NOW + 25 * DAY), plan: '', activity: { students: 0, attendances: 0, checkedAt: iso(NOW - 3 * 3600 * 1000) }, journey: {} },
  { tenantId: 'sori', name: '소리 피아노', owner: '이도윤', phone: '01000005678', active: true, createdAt: iso(NOW - 40 * DAY), trialEndsAt: iso(NOW - 10 * DAY), plan: 'academy', activity: { students: 12, attendances: 80, checkedAt: iso(NOW - 3 * 3600 * 1000) }, activatedAt: iso(NOW - 35 * DAY), journey: {} },
];
const dashboard = {
  ok: true, rows, live: false, canLive: true, settings: { modes: { welcome: 'review' }, live: false },
  queue: [
    { id: 'hanbit-welcome', tenantId: 'hanbit', step: 'welcome', status: 'queued', createdAt: iso(NOW - 2 * DAY) },
    { id: 'hanbit-help', tenantId: 'hanbit', step: 'help', status: 'failed', createdAt: iso(NOW - DAY), error: '발신번호 오류' },
  ],
  recent: [{ id: 'sori-welcome', status: 'sent', fake: true, sentAt: iso(NOW - 2 * DAY) }],
};

// 요약: 숫자만, 이름 · 번호 없음
const s = summaryOf(dashboard, NOW);
assert.equal(s.waiting, 1); assert.equal(s.waitingDays, 2); assert.equal(s.failed, 1); assert.equal(s.calls, 1);
assert.equal(s.sentWeek, 1); assert.equal(s.sentWeekFake, 1); assert.equal(s.stale, false); assert.equal(s.academies, 2);
assert.deepEqual(s.alerts, ['못 보낸 안내 1건', '검토 대기 1건', '전화할 곳 1곳']);
assert.ok(!JSON.stringify(s).includes('김하늘') && !JSON.stringify(s).includes('0100000'), '요약에 이름 · 번호가 없다');
assert.deepEqual(callList(rows, NOW).map((r) => r.tenantId), ['hanbit']);
assert.deepEqual(funnelOf(rows, '', NOW), { signups: 2, activated: 1, ended: 1, paid: 1, activeRate: 50, paidRate: 100 });
// 점검이 하루 넘게 안 돌면 알림
assert.equal(summaryOf({ ...dashboard, rows: rows.map((r) => ({ ...r, activity: { ...r.activity, checkedAt: iso(NOW - 2 * DAY) } })) }, NOW).stale, true);

// 서버 흉내 — 클래스로직 운영자 API
let tokenN = 0, valid = new Set(), calls = [], lastUpdate = null;
const fakeFetch = async (url, init) => {
  assert.equal(url, 'https://cl.test/api/admin/operator');
  const body = JSON.parse(init.body); calls.push(body.op);
  const json = (status, data) => ({ status, json: async () => data });
  if (body.op === 'login') {
    if (body.key !== env.CLASSLOGIC_OPERATOR_KEY) return json(401, { error: '열쇠가 맞지 않아요.' });
    const t = `t${++tokenN}`; valid.add(t); return json(200, { ok: true, token: t });
  }
  const tok = String(init.headers.Authorization || '').replace('Bearer ', '');
  if (!valid.has(tok)) return json(401, { error: '운영자 로그인이 필요해요.' });
  if (body.op === 'journey') return json(200, dashboard);
  if (body.op === 'journey-send') return json(200, { ok: true, results: body.ids.map((id) => ({ id, ok: true, fake: true })) });
  if (body.op === 'journey-settings') return json(200, { ok: true, settings: { modes: body.modes || {}, live: body.live } });
  if (body.op === 'update') { lastUpdate = body; return json(200, { ok: true }); }
  if (body.op === 'list') return json(200, { ok: true, rows: [{ tenantId: 'hanbit' }], plans: {} });
  return json(400, { error: '알 수 없는 요청이에요.' });
};
const h = createOpsHandler({ fetch: fakeFetch }, env);
const call = async (method, body, headers = { 'x-ops-pass': 'ops-pw' }, url = '/api/ops/') => {
  let code, out; const res = { setHeader() {}, status(c) { code = c; return res; }, json(j) { out = j; return res; } };
  await h({ method, url, headers, body }, res); return { code, out };
};

// 비밀번호 없으면 401
assert.equal((await call('GET', null, {})).code, 401);
// 요약 — 한 번 로그인하고 토큰을 다시 쓴다
let r = await call('GET', null, undefined, '/api/ops/?op=summary');
assert.equal(r.code, 200); assert.equal(r.out.waiting, 1);
r = await call('POST', { op: 'journey' });
assert.equal(r.code, 200); assert.equal(r.out.rows.length, 2);
assert.deepEqual(calls, ['login', 'journey', 'journey']);
// 토큰이 만료되면(클래스로직 401) 한 번 다시 받는다
valid.clear(); calls = [];
r = await call('POST', { op: 'journey-send', ids: ['hanbit-welcome'] });
assert.equal(r.code, 200); assert.deepEqual(r.out.results, [{ id: 'hanbit-welcome', ok: true, fake: true }]);
assert.deepEqual(calls, ['journey-send', 'login', 'journey-send']);
// 설정 · 메모 넘김
r = await call('POST', { op: 'journey-settings', live: true });
assert.equal(r.out.settings.live, true);
// 학원 목록 · 바꾸기 — 정한 칸만 넘긴다
r = await call('POST', { op: 'list' });
assert.equal(r.out.rows[0].tenantId, 'hanbit');
r = await call('POST', { op: 'update', tenantId: 'hanbit', memo: '1/15 통화 — 엑셀 보내 주시기로', extendTrialDays: 30, evil: 'x' });
assert.equal(r.code, 200);
assert.deepEqual(lastUpdate, { op: 'update', tenantId: 'hanbit', memo: '1/15 통화 — 엑셀 보내 주시기로', extendTrialDays: 30 });
// 모르는 op · 로그인 op 는 안 넘긴다
assert.equal((await call('POST', { op: 'login', key: 'x' })).code, 400);
// 원장님 /me 비밀번호로도 열리고, 운영 비밀번호로는 /me 가 아닌 여기만 (me 쪽은 _me-core 가 ME_PASSWORD 만 본다)
assert.equal((await call('POST', { op: 'journey' }, { 'x-ops-pass': 'pw' })).code, 200);
assert.equal((await call('POST', { op: 'journey' }, { 'x-ops-pass': 'wrong' })).code, 401);
// Claude 토큰은 요약만
assert.equal((await call('GET', null, { authorization: 'Bearer agent' }, '/api/ops/?op=summary')).code, 200);
assert.equal((await call('POST', { op: 'journey' }, { authorization: 'Bearer agent' })).code, 403);

// 열쇠가 틀리면 502 + 알기 쉬운 말 (화면이 비밀번호 오류로 오해하지 않게)
const bad = createOpsHandler({ fetch: fakeFetch }, { ...env, CLASSLOGIC_OPERATOR_KEY: 'wrong-key-000000001' });
let code, out; const res = { setHeader() {}, status(c) { code = c; return res; }, json(j) { out = j; return res; } };
await bad({ method: 'GET', url: '/api/ops/', headers: { 'x-ops-pass': 'ops-pw' } }, res);
assert.equal(code, 502); assert.match(out.error, /운영자 열쇠가 맞지 않아요/);
// 열쇠가 없으면 설정 안 됨
await createOpsHandler({ fetch: fakeFetch }, { ME_PASSWORD: 'pw' })({ method: 'GET', url: '/', headers: { 'x-ops-pass': 'pw' } }, res);
assert.equal(code, 503); assert.deepEqual(out.missing, ['classlogic']);
console.log('ops ok');
