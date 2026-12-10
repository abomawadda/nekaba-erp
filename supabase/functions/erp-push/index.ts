// مُرسِل إشعارات Push (Web Push / VAPID) — يستدعيه core.push_kick() من قاعدة البيانات فقط (رأس x-push-key).
// يسحب طابور core.push_queue ويرسل لكل أجهزة العضو (أو كل الأجهزة للإعلان العام)، ويحذف الاشتراك الميت (404/410).
// مفاتيح VAPID تُولَّد أول مرة وتُحفظ في core.secrets (vapid_public / vapid_private).
import postgres from 'npm:postgres@3.4.5';
import webpush from 'npm:web-push@3.6.7';

const DIRECT = Deno.env.get('SUPABASE_DB_URL')!;
const POOLER_HOST = 'aws-0-eu-central-1.pooler.supabase.com';
let sql: any;
try {
  const u = new URL(DIRECT);
  const ref = (u.hostname.match(/^db\.([a-z0-9]+)\./) || [])[1] || (u.username.split('.')[1] || '');
  if (!ref) throw new Error('no ref');
  sql = postgres(`postgres://postgres.${ref}:${encodeURIComponent(decodeURIComponent(u.password))}@${POOLER_HOST}:6543/postgres`,
    { max: 2, prepare: false, idle_timeout: 10, connect_timeout: 15 });
} catch (_) { sql = postgres(DIRECT, { max: 2, prepare: false, idle_timeout: 10, connect_timeout: 10 }); }

const SUBJECT = 'https://nekaba-erp.vercel.app';
let ready: Promise<string> | null = null;
async function secrets() {
  const rows = await sql`select key, value from core.secrets where key in ('push_key','vapid_public','vapid_private')`;
  const m: Record<string, string> = {}; for (const r of rows) m[r.key] = r.value; return m;
}
function init() {
  return ready ||= (async () => {
    let m = await secrets();
    if (!m.vapid_public || !m.vapid_private) {
      const k = webpush.generateVAPIDKeys();
      await sql`insert into core.secrets(key, value) select 'vapid_public', ${k.publicKey} where not exists (select 1 from core.secrets where key = 'vapid_public')`;
      await sql`insert into core.secrets(key, value) select 'vapid_private', ${k.privateKey} where not exists (select 1 from core.secrets where key = 'vapid_private')`;
      m = await secrets();
    }
    webpush.setVapidDetails(SUBJECT, m.vapid_public, m.vapid_private);
    return m.push_key;
  })().catch(e => { ready = null; throw e; });
}

async function drain() {
  let sent = 0, dead = 0, failed = 0;
  for (let round = 0; round < 5; round++) {
    const jobs = await sql`
      with q as (select id from core.push_queue
                 where sent_at is null and tries < 3 and created_at > now() - interval '2 days'
                   and (claimed_at is null or claimed_at < now() - interval '2 minutes')
                 order by id limit 50 for update skip locked)
      update core.push_queue p set claimed_at = now(), tries = p.tries + 1 from q where p.id = q.id
      returning p.id, p.person_id, p.title, p.body, p.link`;
    if (!jobs.length) break;
    for (const j of jobs) {
      const subs = j.person_id
        ? await sql`select id, endpoint, p256dh, auth from core.push_subs where person_id = ${j.person_id}`
        : await sql`select id, endpoint, p256dh, auth from core.push_subs`;
      const payload = JSON.stringify({ title: j.title, body: j.body || '', link: j.link || '#/notifications', tag: 'n' + j.id });
      let ok = 0, errs: string[] = [];
      await Promise.all(subs.map(async (s: any) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3 * 24 * 3600, urgency: 'normal' });
          ok++; await sql`update core.push_subs set last_ok = now(), fails = 0 where id = ${s.id}`;
        } catch (e: any) {
          const code = e?.statusCode || 0;
          if (code === 404 || code === 410) { dead++; await sql`delete from core.push_subs where id = ${s.id}`; }
          else { failed++; errs.push(String(code || e?.message || e).slice(0, 80)); await sql`update core.push_subs set fails = fails + 1 where id = ${s.id}`; }
        }
      }));
      sent += ok;
      // يُعتبر مُرسلاً إن وصل لجهاز واحد على الأقل أو لم يبقَ له أجهزة؛ وإلا يُعاد حتى 3 مرات
      if (ok || !errs.length) await sql`update core.push_queue set sent_at = now(), result = ${ok + '/' + subs.length} where id = ${j.id}`;
      else await sql`update core.push_queue set claimed_at = null, result = ${errs.join(' | ')} where id = ${j.id}`;
    }
  }
  await sql`delete from core.push_queue where created_at < now() - interval '30 days'`;
  await sql`delete from core.push_subs where fails >= 20`;
  return { sent, dead, failed };
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response('ok');
  try {
    const key = await init();
    if (!key || req.headers.get('x-push-key') !== key) return new Response(JSON.stringify({ success: false }), { status: 403 });
    const r = await drain();
    return new Response(JSON.stringify({ success: true, ...r }), { headers: { 'Content-Type': 'application/json' } });
  } catch (e) {
    console.error('erp-push', e);
    return new Response(JSON.stringify({ success: false, message: String((e as any)?.message || e).slice(0, 200) }), { status: 500 });
  }
});
