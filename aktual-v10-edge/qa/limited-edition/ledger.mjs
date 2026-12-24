// PRIVATE candidate, no public route, no mail and no deployment.
// The trusted evidence source is a separately authenticated operational adapter.
// Pure D1 prepared statements and atomic batches; no explicit BEGIN/COMMIT.
export const CAP = 1000;
const SUBJECT = 'APPLICATION FOR LIMITED EDITION 2027';
const RECEIPT = /^GNK-INBOX-\d{8}-[A-Z0-9]{2,12}-[A-F0-9]{8}$/;
const MESSAGE = /^<[^<>\s]+@[^<>\s]+>$/;
const LOCAL = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
const DOMAIN = /^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;
export function normalizeEmail(x) {
  if(typeof x!=='string') return '';
  const a=x.trim().split('@');
  if(a.length!==2) return '';
  const [l,d]=a;
  if(!LOCAL.test(l)||!DOMAIN.test(d)||l.length>64||d.length>253||
     l.length+d.length+1>254||l.startsWith('.')||l.endsWith('.')||
     l.includes('..')||d.split('.').some(p=>p.startsWith('-')||p.endsWith('-'))) return '';
  return (l+'@'+d).toLowerCase();
}
export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS key_guard (singleton INTEGER PRIMARY KEY CHECK(singleton=1), key_check TEXT NOT NULL CHECK(length(key_check)=64))`,
  `CREATE TABLE IF NOT EXISTS reviewed (receipt_key TEXT PRIMARY KEY NOT NULL CHECK(length(receipt_key)=64), message_key TEXT NOT NULL UNIQUE CHECK(length(message_key)=64), participant_key TEXT NOT NULL CHECK(length(participant_key)=64), received_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS review_order ON reviewed(received_at,receipt_key)`,
  `CREATE INDEX IF NOT EXISTS review_participant ON reviewed(participant_key)`,
  `CREATE TABLE IF NOT EXISTS state (singleton INTEGER PRIMARY KEY CHECK(singleton=1), closed INTEGER NOT NULL CHECK(closed IN (0,1)))`,
  `INSERT OR IGNORE INTO state(singleton,closed) VALUES(1,0)`,
  `CREATE TABLE IF NOT EXISTS reservations (receipt_key TEXT PRIMARY KEY REFERENCES reviewed(receipt_key), participant_key TEXT NOT NULL UNIQUE CHECK(length(participant_key)=64), reserved_at TEXT NOT NULL)`,
  `CREATE TRIGGER IF NOT EXISTS guard_reservation BEFORE INSERT ON reservations BEGIN
    SELECT CASE WHEN (SELECT closed FROM state WHERE singleton=1)!=0 THEN RAISE(ABORT,'closed') END;
    SELECT CASE WHEN (SELECT count(*) FROM reservations)>=1000 THEN RAISE(ABORT,'cap') END;
    SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM reviewed r WHERE r.receipt_key=NEW.receipt_key AND r.participant_key=NEW.participant_key) THEN RAISE(ABORT,'unverified') END;
    SELECT CASE WHEN NEW.receipt_key != (SELECT r.receipt_key FROM reviewed r WHERE NOT EXISTS (SELECT 1 FROM reservations a WHERE a.participant_key=r.participant_key) ORDER BY r.received_at,r.receipt_key LIMIT 1) THEN RAISE(ABORT,'waiting turn') END;
   END`,
  `CREATE TRIGGER IF NOT EXISTS close_on_cap AFTER INSERT ON reservations WHEN (SELECT count(*) FROM reservations)>=1000 BEGIN UPDATE state SET closed=1 WHERE singleton=1; END`,
  `CREATE TRIGGER IF NOT EXISTS prevent_reopen BEFORE UPDATE OF closed ON state WHEN OLD.closed=1 AND NEW.closed=0 BEGIN SELECT RAISE(ABORT,'no reopen'); END`,
  `CREATE TRIGGER IF NOT EXISTS review_immutable_u BEFORE UPDATE ON reviewed BEGIN SELECT RAISE(ABORT,'immutable'); END`,
  `CREATE TRIGGER IF NOT EXISTS review_immutable_d BEFORE DELETE ON reviewed BEGIN SELECT RAISE(ABORT,'immutable'); END`,
  `CREATE TRIGGER IF NOT EXISTS reservations_immutable_u BEFORE UPDATE ON reservations BEGIN SELECT RAISE(ABORT,'immutable'); END`,
  `CREATE TRIGGER IF NOT EXISTS reservations_immutable_d BEFORE DELETE ON reservations BEGIN SELECT RAISE(ABORT,'immutable'); END`,
  `CREATE TRIGGER IF NOT EXISTS key_immutable_u BEFORE UPDATE ON key_guard BEGIN SELECT RAISE(ABORT,'immutable'); END`,
  `CREATE TRIGGER IF NOT EXISTS key_immutable_d BEFORE DELETE ON key_guard BEGIN SELECT RAISE(ABORT,'immutable'); END`
];
const isValidTime = s => typeof s==='string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(s)&&Number.isFinite(Date.parse(s));
const encoder = new TextEncoder();
const hex = raw=>Array.from(new Uint8Array(raw), x=>x.toString(16).padStart(2,'0')).join('');

export async function makeLedger(db, secret) {
  if(typeof secret!=='string'||encoder.encode(secret).length<32) throw Error('private key required');
  const key = await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const tag=async (kind,value)=>hex(await crypto.subtle.sign('HMAC',key,encoder.encode(kind+'\0'+value)));
  const fingerprint=await tag('key-check','limited-edition-2027');
  const guard = "EXISTS (SELECT 1 FROM key_guard WHERE singleton=1 AND key_check=?)";
  async function initialize() {
    // Offline/private migration only. Every SQL statement bound/prepared.
    await db.batch(SCHEMA.map(s=>db.prepare(s)));
    const [_,check]=await db.batch([
      db.prepare(`INSERT OR IGNORE INTO key_guard SELECT 1,? WHERE NOT EXISTS(SELECT 1 FROM reviewed) AND NOT EXISTS(SELECT 1 FROM reservations)`).bind(fingerprint),
      db.prepare('SELECT key_check FROM key_guard WHERE singleton=1')
    ]);
    if(check.results?.[0]?.key_check!==fingerprint) throw Error('key continuity not verified');
  }
  async function ingest(e) {
    // Caller is a trusted reviewed-record adapter; never a public form.
    if(!e||typeof e!=='object') return 'UNVERIFIED';
    if(e.is_test!==false||e.source_status==='QA_TEST') return 'QA_EXCLUDED';
    if(typeof e.subject!=='string'||e.subject.trim().toUpperCase()!==SUBJECT||
      e.source_status!=='PENDING_REVIEW'||e.source_record_readback_verified!==true||
      e.eligibility_approved!==true||e.adult_terms_confirmed!==true||e.delivery_available!==true||
      typeof e.receipt!=='string'||!RECEIPT.test(e.receipt)||e.receipt!==e.corroborating_receipt||
      typeof e.message_id!=='string'||e.message_id.length>998||!MESSAGE.test(e.message_id)||!isValidTime(e.received_at)) return 'UNVERIFIED';
    const participant=normalizeEmail(e.contact);
    if(!participant||[e.envelope_from,e.header_from,e.reply_recipient].some(x=>normalizeEmail(x)!==participant)) return 'UNVERIFIED';
    const [r,m,p]=await Promise.all([tag('receipt',e.receipt),tag('message',e.message_id),tag('participant',participant)]);
    const stamp=new Date(e.received_at).toISOString();
    const [written, found, state] = await db.batch([
      db.prepare(`INSERT OR IGNORE INTO reviewed (receipt_key,message_key,participant_key,received_at) SELECT ?,?,?,? WHERE ${guard} AND (SELECT closed FROM state WHERE singleton=1)=0`).bind(r,m,p,stamp,fingerprint),
      db.prepare('SELECT receipt_key,message_key,participant_key,received_at FROM reviewed WHERE receipt_key=? OR message_key=?').bind(r,m),
      db.prepare(`SELECT closed, ${guard} AS key_ok FROM state WHERE singleton=1`).bind(fingerprint)
    ]);
    const s=state.results?.[0];
    if(!s?.key_ok) throw Error('key continuity not verified');
    if(written.meta?.changes>0) return 'REVIEWED';
    const matches=found.results||[];
    if(matches.length) {
      return (matches.length===1&&matches[0].receipt_key===r&&matches[0].message_key===m&&matches[0].participant_key===p&&matches[0].received_at===stamp)?'ALREADY_REVIEWED':'CONFLICT';
    }
    return s.closed?'CLOSED':'UNVERIFIED';
  }
  async function reserve(receipt) {
    if(typeof receipt!=='string'||!RECEIPT.test(receipt)) return 'UNVERIFIED';
    const r=await tag('receipt',receipt);
    // Single guarded INSERT selects the already-reviewed private evidence. No
    // external read/decision before mutation. D1 batch groups write+readback.
    // The trigger closes exactly at 1000 in the same SQL transaction.
    const [allocated, found] = await db.batch([
      db.prepare(`INSERT OR IGNORE INTO reservations(receipt_key,participant_key,reserved_at)
        SELECT r.receipt_key,r.participant_key,? FROM reviewed r
        WHERE r.receipt_key=? AND ${guard}
          AND (SELECT closed FROM state WHERE singleton=1)=0
          AND (SELECT count(*) FROM reservations)<1000
          AND NOT EXISTS(SELECT 1 FROM reservations a WHERE a.participant_key=r.participant_key)
          AND r.receipt_key=(SELECT rr.receipt_key FROM reviewed rr WHERE NOT EXISTS(SELECT 1 FROM reservations a WHERE a.participant_key=rr.participant_key) ORDER BY rr.received_at,rr.receipt_key LIMIT 1)`).bind(new Date().toISOString(),r,fingerprint),
      db.prepare(`SELECT ${guard} AS key_ok, (SELECT closed FROM state WHERE singleton=1) AS closed,
        EXISTS(SELECT 1 FROM reviewed WHERE receipt_key=?) AS verified,
        (SELECT a.receipt_key FROM reservations a JOIN reviewed r ON a.participant_key=r.participant_key WHERE r.receipt_key=? LIMIT 1) AS winner`).bind(fingerprint,r,r)
    ]);
    const s=found.results?.[0];
    if(!s?.key_ok) throw Error('key continuity not verified');
    if(allocated.meta?.changes>0) return 'RESERVED';
    if(!s.verified) return 'UNVERIFIED';
    if(s.winner) return s.winner===r?'ALREADY_RESERVED':'DUPLICATE_PARTICIPANT';
    return s.closed?'CLOSED':'WAITING_TURN';
  }
  async function aggregate() {
    const row=await db.prepare(`SELECT ${guard} AS key_ok, (SELECT count(*) FROM reservations) AS allocated, closed FROM state WHERE singleton=1`).bind(fingerprint).first();
    if(!row?.key_ok) throw Error('key continuity not verified');
    return {allocated:row.allocated,capacity:CAP,closed:row.closed===1};
  }
  return {initialize,ingest,reserve,aggregate};
}
