// خادم منصة النقابة: POST {action, payload, token} ← JSON
// المنطق كله في Postgres (api.handle) داخل transaction واحدة. هنا فقط: التوقيع، حد المحاولات، الضغط.
import postgres from 'npm:postgres@3.4.5';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';

const DIRECT = Deno.env.get('SUPABASE_DB_URL')!;
const POOLER_HOST = 'aws-0-eu-central-1.pooler.supabase.com';
let sql: any;
try {
  const u = new URL(DIRECT);
  const ref = (u.hostname.match(/^db\.([a-z0-9]+)\./) || [])[1] || (u.username.split('.')[1] || '');
  if (!ref) throw new Error('no ref');
  sql = postgres(`postgres://postgres.${ref}:${encodeURIComponent(decodeURIComponent(u.password))}@${POOLER_HOST}:6543/postgres`,
    { max: 3, prepare: false, idle_timeout: 10, connect_timeout: 15 });
} catch (_) { sql = postgres(DIRECT, { max: 2, prepare: false, idle_timeout: 10, connect_timeout: 10 }); }

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};
const gz = promisify(gzip);
async function reply(obj: unknown, status = 200, acceptGzip = false) {
  const body = JSON.stringify(obj);
  const h: Record<string, string> = { ...CORS, 'Content-Type': 'application/json; charset=utf-8' };
  if (acceptGzip && body.length > 2048) {
    h['Content-Encoding'] = 'gzip';
    return new Response(await gz(Buffer.from(body)), { status, headers: h });
  }
  return new Response(body, { status, headers: h });
}

// ── الجلسات: رمز موقّع HMAC بمفتاح في core.secrets ──
let secretP: Promise<string> | null = null;
const secret = () => (secretP ||= sql`select value from core.secrets where key = 'session_secret'`.then((r: any) => r[0].value));
const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64url');
const sign = async (b: string) => createHmac('sha256', await secret()).update(b).digest('base64url');
async function issue(session: any) {
  const isPureStaff = session.kind === 'staff' && !session.asMember;
  const ttl = session.scope === 'update' ? 2 * 3600 : isPureStaff ? 12 * 3600 : 30 * 24 * 3600;   // العضو والمسئول الداخل برقمه الوظيفي تبقى جلسته، والإدارة المباشرة 12 ساعة منزلقة، ورابط التحديث ساعتان
  const now = Math.floor(Date.now() / 1000);
  // la = آخر نشاط مُجدِّد للرمز؛ صلاحيات المسئول الداخل برقمه الوظيفي (asMember) تسقط بعد 12 ساعة خمول على الخادم نفسه
  const body = b64(JSON.stringify({ s: session, exp: now + ttl, la: now }));
  return body + '.' + await sign(body);
}
async function verify(token: string) {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig) return null;
  const good = Buffer.from(await sign(body)), got = Buffer.from(sig);
  if (good.length !== got.length || !timingSafeEqual(good, got)) return null;
  const t = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  return t.exp > Date.now() / 1000 ? t : null;
}
const STAFF_IDLE = 12 * 3600;
const isAsMember = (s: any) => s && s.kind === 'staff' && s.asMember;
// الوقت المتبقي في الرمز (ثوانٍ) — لتجديد الجلسة تلقائياً ما دام المستخدم نشطاً
function remaining(token: string) {
  try { return JSON.parse(Buffer.from(String(token).split('.')[0], 'base64url').toString('utf8')).exp - Date.now() / 1000; } catch { return 0; }
}

// ── حد محاولات الدخول (5 خطأ ⇒ قفل 15 دقيقة) ──
const LOCKED = { success: false, message: 'تم إيقاف الدخول مؤقتاً بسبب تكرار المحاولات الخاطئة. حاول بعد 15 دقيقة.' };
async function isLocked(k: string) {
  const [r] = await sql`select locked_until from core.auth_fails where k = ${k}`;
  return !!(r && r.locked_until && new Date(r.locked_until) > new Date());
}
const fail = (k: string) => sql`insert into core.auth_fails as f (k, fails, updated_at) values (${k}, 1, now())
  on conflict (k) do update set
    fails = case when f.updated_at < now() - interval '15 minutes' then 1 else f.fails + 1 end,
    locked_until = case when (case when f.updated_at < now() - interval '15 minutes' then 1 else f.fails + 1 end) >= 5
                        then now() + interval '15 minutes' else f.locked_until end, updated_at = now()`;
const clear = (k: string) => sql`delete from core.auth_fails where k = ${k}`;

// ── حد معدل للعمليات المتاحة بلا دخول (التحقق من البطاقة، طلب التفعيل) لكل IP خلال 10 دقائق ──
const RATE: Record<string, number> = { VERIFY_CARD: 60, ACTV_REQUEST: 10, GUEST_REGISTER: 5, JOIN_INFO: 40, JOIN_SUBMIT: 6 };
async function throttled(k: string, max: number) {
  const [r] = await sql`insert into core.auth_fails as f (k, fails, updated_at) values (${k}, 1, now())
    on conflict (k) do update set
      fails = case when f.updated_at < now() - interval '10 minutes' then 1 else f.fails + 1 end,
      updated_at = case when f.updated_at < now() - interval '10 minutes' then now() else f.updated_at end
    returning fails`;
  return r.fails > max;
}

const run = (action: string, payload: unknown, session: unknown) =>
  sql.begin(async (tx: any) => (await tx`select api.handle(${action}, ${tx.json(payload ?? {})}, ${session ? tx.json(session) : null}) as r`)[0].r);

async function handle(action: string, payload: any, token: string, ip: string, ua: string) {
  if (action === 'LOGIN_MEMBER' || action === 'LOGIN_ADMIN' || action === 'LOGIN_GUEST' || action === 'LOGIN_LINK') {
    const k = action === 'LOGIN_ADMIN' ? 'ADM:' + String(payload?.username || '').toLowerCase().trim()
            : action === 'LOGIN_GUEST' ? 'GST:' + String(payload?.memberNo || '').toUpperCase().trim()
                                       : 'MEM:' + String(payload?.jobId || '').trim();
    if (await isLocked(k) || await isLocked('IP:' + ip)) return LOCKED;
    // عنوان الجهاز ومتصفحه يضيفهما الخادم (لا يُقبلان من المتصفح) لسجل الدخول وتنبيه الجهاز الجديد
    const res = await run(action, { ...(payload || {}), _ip: ip, _ua: ua.slice(0, 300) }, null);
    if (res.success) { await clear(k); res.token = await issue(res.session); delete res.session; }
    else if (!(res.need2fa && !payload?.otp)) { await fail(k); await fail('IP:' + ip).catch(() => {}); }   // طلب رمز التحقق لأول مرة ليس محاولة خاطئة
    return res;
  }
  if (RATE[action] && await throttled('RL:' + action + ':' + ip, RATE[action]))
    return { success: false, message: 'طلبات كثيرة من نفس الجهاز. حاول بعد 10 دقائق.' };
  // العمليتان العامتان لا تحتاجان جلسة (api.handle يعالجهما قبل التحقق من المستخدم)
  if (RATE[action]) return await run(action, payload, null);
  const tok = await verify(token);
  let session = tok ? tok.s : null;
  if (!session) return { success: false, expired: true, message: 'انتهت الجلسة. سجّل الدخول مرة أخرى.' };
  // المسئول الداخل برقمه الوظيفي: جلسته 30 يوماً منزلقة كعضو فقط؛ بعد 12 ساعة بلا نشاط تُنزع صلاحيات الإدارة (ومنها المالية) على الخادم
  // ويُعاد إصدار رمزه كجلسة عضو، ولا تعود الصلاحيات إلا بدخول الإدارة من جديد
  let downgraded = false;
  if (isAsMember(session) && session.mo !== '1' && Date.now() / 1000 - (+tok.la || 0) > STAFF_IDLE) {
    session = { ...session, mo: '1' }; downgraded = true;   // mo=1: الخادم يُسقط الأدوار الإدارية (ترحيل 213)
  }
  const res = await run(action, payload, session);
  // تغيير كلمة المرور / تفعيل التحقق بخطوتين / الخروج من الأجهزة الأخرى: جلسة جديدة لهذا الجهاز فقط
  if (res && res.success && res.session && (action === 'CHANGE_PASSWORD' || action.startsWith('SEC_'))) { res.token = await issue(session.mo === '1' ? { ...res.session, mo: '1' } : res.session); }
  // جلسة منزلقة: الإدارة المباشرة تنتهي بعد 12 ساعة خمول ويُجدَّد الرمز بعد ساعة؛ المسئول الداخل برقمه الوظيفي يُجدَّد كل ساعة نشاط (لتحديث la)، والعضو يومياً (30 يوماً منزلقة؛ الرموز القديمة الأطول تُستبدل عند أول طلب)
  else if (res && !res.expired && session.scope !== 'update' && (downgraded || (isAsMember(session) ? Date.now() / 1000 - (+tok.la || 0) > 3600
    : remaining(token) < (session.kind === 'staff' ? 11 * 3600 : 29 * 24 * 3600) || remaining(token) > 31 * 24 * 3600))) { res.token = await issue(session); }
  if (res) delete res.session;
  return res;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply({ success: true, service: 'nekaba-erp', version: '1.0' });
  // بوابة Supabase تستبدل x-forwarded-for بعنوان العميل الحقيقي (اختُبر 13 ديسمبر: القيمة المزيّفة لا تصل)
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
  const ua = req.headers.get('user-agent') || '';
  let body: any;
  try { body = JSON.parse(await req.text()); } catch { return reply({ success: false, message: 'طلب غير صالح.' }, 400); }
  if (!body || typeof body.action !== 'string' || body.action.length > 64) return reply({ success: false, message: 'طلب غير صالح.' }, 400);
  const busy = (e: any) => e && (['53300', '57P03', '40001', '40P01'].includes(e.code) || /too many clients|CONNECT_TIMEOUT/i.test(String(e.message)));
  try {
    for (let i = 0; ; i++) {
      try { return await reply(await handle(body.action, body.payload, body.token, ip, ua), 200, /\bgzip\b/.test(req.headers.get('accept-encoding') || '')); }
      catch (e) { if (!busy(e) || i >= 6) throw e; await new Promise(r => setTimeout(r, Math.min(4000, 150 * 2 ** i))); }
    }
  } catch (err) {
    console.error(body.action, err);
    // رسائل قواعد العمل المرفوعة صراحةً من قاعدة البيانات (raise exception) تظهر للمستخدم كما هي
    if ((err as any)?.code === 'P0001' && (err as any)?.message) return reply({ success: false, message: String((err as any).message).slice(0, 300) });
    return reply({ success: false, message: 'حدث خطأ في الخادم. حاول مرة أخرى.' });
  }
});
