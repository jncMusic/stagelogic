// 클래스로직 고객 관리 (/me/care/) — 가입한 학원 원장님께 보낼 안내를 검토하고 보낸다.
// 실제 데이터 · 발송은 클래스로직 서버(api/admin/operator 의 journey* op)에 있고, 여기서는 대신 부른다.
//   화면 → /api/care/ (ME_PASSWORD) → 클래스로직 /api/admin/operator (운영자 토큰)
//   운영자 열쇠(CLASSLOGIC_OPERATOR_KEY = 클래스로직 Vercel 의 OPERATOR_KEY 와 같은 값)는 서버에만 있고 화면에 안 간다.
// /me/ 오늘 칸의 '고객 관리' 상자는 GET ?op=summary — 숫자만 (원장님 이름 · 번호 없음). Claude 토큰은 summary 만 열린다.
import { same } from './_checklist-core.js';

const DAY = 24 * 3600 * 1000;
const TOKEN_KEEP = 7 * 3600 * 1000; // 클래스로직 운영자 토큰은 8시간 — 조금 일찍 새로 받는다
const PROXY_OPS = new Set(['journey', 'journey-send', 'journey-skip', 'journey-settings', 'journey-run', 'memo']);

const kstMonth = (ms) => new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 7);
const kstMonthOf = (iso) => (Date.parse(iso || '') ? kstMonth(Date.parse(iso)) : '');
const isActive = (a) => Boolean(a && Number(a.students) >= 1 && Number(a.attendances) >= 1);

/** 깔때기 — 가입 → 활성 → 체험 끝남 → 유료 (클래스로직 CustomerCareView 의 funnelOf 와 같은 계산) */
export function funnelOf(rows, month = '', now = Date.now()) {
  const list = (rows || []).filter((r) => !month || kstMonthOf(r.createdAt) === month);
  const activated = list.filter((r) => r.activatedAt || isActive(r.activity)).length;
  const ended = list.filter((r) => r.plan || (Date.parse(r.trialEndsAt || '') || Infinity) <= now).length;
  const paid = list.filter((r) => r.plan).length;
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);
  return { signups: list.length, activated, ended, paid, activeRate: pct(activated, list.length), paidRate: pct(paid, ended) };
}

/** 전화할 곳 — 가입 3일이 지났는데 원생 · 출석이 없는 체험 학원 */
export function callList(rows, now = Date.now()) {
  return (rows || []).filter((r) => {
    if (!r.active || r.plan) return false;
    const created = Date.parse(r.createdAt || '') || now;
    const end = Date.parse(r.trialEndsAt || '') || 0;
    return now - created >= 3 * DAY && end > now && r.activity && !isActive(r.activity);
  });
}

/** /me/ 검수용 요약 — 숫자와 상태만 */
export function summaryOf(d, now = Date.now()) {
  const rows = d.rows || [];
  const queue = d.queue || [];
  const waiting = queue.filter((q) => q.status !== 'failed');
  const failed = queue.filter((q) => q.status === 'failed');
  const oldest = waiting.reduce((m, q) => Math.min(m, Date.parse(q.createdAt || '') || now), now);
  const checked = rows.reduce((m, r) => Math.max(m, Date.parse((r.activity || {}).checkedAt || '') || 0), 0);
  const week = (d.recent || []).filter((i) => i.status === 'sent' && now - (Date.parse(i.sentAt || i.decidedAt || '') || 0) <= 7 * DAY);
  const alerts = [];
  if (failed.length) alerts.push(`못 보낸 안내 ${failed.length}건`);
  if (waiting.length) alerts.push(`검토 대기 ${waiting.length}건`);
  const calls = callList(rows, now).length;
  if (calls) alerts.push(`전화할 곳 ${calls}곳`);
  const stale = rows.some((r) => r.active) && (!checked || now - checked > 26 * 3600 * 1000);
  if (stale) alerts.push('매일 점검이 하루 넘게 안 돌았어요');
  return {
    live: Boolean(d.live),
    canLive: Boolean(d.canLive),
    waiting: waiting.length,
    waitingDays: waiting.length ? Math.floor((now - oldest) / DAY) : 0,
    failed: failed.length,
    calls,
    academies: rows.filter((r) => r.active).length,
    sentWeek: week.length,
    sentWeekFake: week.filter((i) => i.fake).length,
    checkedAt: checked ? new Date(checked).toISOString() : '',
    stale,
    month: funnelOf(rows, kstMonth(now), now),
    all: funnelOf(rows, '', now),
    alerts,
  };
}

function whoIs(req, env) {
  const h = req.headers || {};
  if (same(h['x-checklist-pass'], env.ME_PASSWORD)) return '대표';
  const bearer = String(h.authorization || '').replace(/^Bearer\s+/i, '');
  if (same(h['x-checklist-token'], env.CHECKLIST_AGENT_TOKEN) || same(bearer, env.CHECKLIST_AGENT_TOKEN)) return 'Claude';
  return null;
}

const fail = (status, message) => Object.assign(new Error(message), { status });

export function createCareHandler({ fetch: fetchFn = globalThis.fetch } = {}, env = process.env) {
  const base = () => String(env.CLASSLOGIC_URL || 'https://classlogic.vercel.app').replace(/\/+$/, '');
  let session = { token: '', until: 0 };

  async function post(body, token) {
    const r = await fetchFn(`${base()}/api/admin/operator`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
    const data = await r.json().catch(() => ({}));
    return { status: r.status, data };
  }

  async function login() {
    const { status, data } = await post({ op: 'login', key: env.CLASSLOGIC_OPERATOR_KEY });
    if (status !== 200 || !data.token) {
      if (status === 401) throw fail(502, '클래스로직 운영자 열쇠가 맞지 않아요. 두 Vercel 프로젝트의 값을 확인해 주세요.');
      throw fail(502, data.error || `클래스로직에 들어가지 못했어요 (${status}).`);
    }
    session = { token: data.token, until: Date.now() + TOKEN_KEEP };
  }

  /** 클래스로직 운영자 API — 토큰이 만료됐으면 한 번 다시 받는다 */
  async function operator(body, retry = true) {
    if (!session.token || Date.now() > session.until) await login();
    const { status, data } = await post(body, session.token);
    if (status === 401 && retry) {
      session = { token: '', until: 0 };
      return operator(body, false);
    }
    if (status !== 200) throw fail(status >= 500 || status === 401 ? 502 : status, data.error || `클래스로직 오류 (${status})`);
    return data;
  }

  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    const missing = [];
    if (!env.ME_PASSWORD) missing.push('password');
    if (!env.CLASSLOGIC_OPERATOR_KEY) missing.push('classlogic');
    if (missing.length) return res.status(503).json({ error: 'not_configured', missing });
    const me = whoIs(req, env);
    if (!me) return res.status(401).json({ error: 'unauthorized' });

    try {
      const url = new URL(req.url || '/', 'http://x');
      const body = req.method === 'POST' ? (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}) : {};
      const op = String(req.method === 'GET' ? url.searchParams.get('op') || 'summary' : body.op || '');

      if (op === 'summary') return res.status(200).json({ ok: true, ...summaryOf(await operator({ op: 'journey' })) });
      // 원장님 이름 · 번호가 오가는 요청은 대표 비밀번호로만
      if (me !== '대표') return res.status(403).json({ error: 'forbidden' });
      if (!PROXY_OPS.has(op)) return res.status(400).json({ error: '알 수 없는 요청이에요.' });

      if (op === 'memo') {
        await operator({ op: 'update', tenantId: String(body.tenantId || ''), memo: String(body.memo || '').slice(0, 500) });
        return res.status(200).json({ ok: true });
      }
      const pass = { op };
      if (op === 'journey-send') pass.ids = (Array.isArray(body.ids) ? body.ids : []).map(String).slice(0, 100);
      if (op === 'journey-skip') pass.id = String(body.id || '');
      if (op === 'journey-settings') {
        if (body.modes && typeof body.modes === 'object') pass.modes = body.modes;
        if (typeof body.live === 'boolean') pass.live = body.live;
      }
      return res.status(200).json(await operator(pass));
    } catch (e) {
      if (e.status) return res.status(e.status).json({ error: e.message });
      console.error('[care]', e);
      return res.status(502).json({ error: '클래스로직에 연결하지 못했어요.' });
    }
  };
}
