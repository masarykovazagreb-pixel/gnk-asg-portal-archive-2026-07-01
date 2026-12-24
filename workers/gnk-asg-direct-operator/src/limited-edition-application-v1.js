// Campaign-only private receipt registry. Off by default; no public read route,
// no AI, no allocation decisions. Requires private D1 migration and approval.
const clean = value => String(value ?? '').trim();
const emailPattern = /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)+$/i;
const email = value => { const s = clean(value); return s.length <= 254 && emailPattern.test(s) ? s.toLowerCase() : ''; };
const safeValue = (value, max) => value.length <= max && !/[\u0000-\u001f\u007f<>\u202a-\u202e\u2066-\u2069]/u.test(value) ? value : '';
const FIELD = [
  ['fullName', /^(?:Full name|Ime i prezime)\s*:\s*(.*)$/i, 80],
  ['contactEmail', /^(?:Contact email|Kontakt e-mail)\s*:\s*(.*)$/i, 254],
  ['deliveryAddress', /^(?:Full delivery address(?: \(street, house number\))?|Adresa dostave)\s*:\s*(.*)$/i, 200],
  ['cityPostalCode', /^(?:City and postal code|Grad i poštanski broj)\s*:\s*(.*)$/i, 120],
  ['country', /^(?:Country|Država)\s*:\s*(.*)$/i, 100],
  ['adultTerms', /^(?:I confirm I am an adult and accept the published terms|Potvrđujem da sam punoljetan\/na i prihvaćam objavljene uvjete)\s*:\s*(.*)$/i, 10]
];
export function parseCampaignForm(body) {
  const lines = String(body ?? '').split(/\r?\n/).map(line => line.trim());
  const form = {};
  for (const [key, pattern, limit] of FIELD) {
    const matches = lines.map(line => line.match(pattern)).filter(Boolean);
    // Duplicate fields are ambiguous, including quoted or forwarded forms.
    form[key] = matches.length === 1 ? safeValue(clean(matches[0][1]), limit) : '';
  }
  if (!/^[\p{L}\p{M}][\p{L}\p{M}’'.-]*(?:[ \t]+[\p{L}\p{M}][\p{L}\p{M}’'.-]*){1,7}$/u.test(form.fullName)) form.fullName = '';
  form.contactEmail = email(form.contactEmail);
  form.adultTerms = /^(YES|DA)$/i.test(form.adultTerms) ? 'YES' : '';
  return { form, missing: FIELD.map(x => x[0]).filter(key => !form[key]), testMarker: lines.some(line => /^(?:INTERNAL (?:QA )?TEST|TEST ONLY)\b/i.test(line)) };
}

const validReceipt = value => /^GNK-INBOX-\d{8}-[A-Z0-9]{2,12}-[A-F0-9]{8}$/.test(value);
const validMessageId = value => value.length <= 998 && /^<[^<>\s]+@[^<>\s]+>$/.test(value);

async function persist(db, record) {
  if (!db?.prepare) return false;
  try {
    // No schema creation during inbound email processing. Deployment must first
    // provision the reviewed migration. Bind every field; never interpolate PII.
    const written = await db.prepare(`INSERT INTO limited_edition_applications_v1
      (receipt,message_id,received_at,sender_email,reply_email,form_json,status,is_test)
      VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(receipt) DO NOTHING`)
      .bind(record.receipt,record.message_id,record.received_at,record.sender_email,record.reply_email,record.form_json,record.status,record.is_test).run();
    if (!written?.success) return false;
    const row = await db.prepare(`SELECT receipt,message_id,sender_email,reply_email,form_json,status,is_test FROM limited_edition_applications_v1 WHERE receipt = ? LIMIT 1`).bind(record.receipt).first();
    // Read-back proof must refer to the same form, routing and reference.
    return !!row && ['receipt','message_id','sender_email','reply_email','form_json','status','is_test'].every(key => row[key] === record[key]);
  } catch { return false; }
}

// A repeat delivery may arrive with a fresh worker receipt. Verify the prior
// record by exact message ID and form/routing, never confirm the fresh number.
async function verifiedDuplicate(db, record) {
  try {
    const row = await db?.prepare(`SELECT receipt,message_id,sender_email,reply_email,form_json,status,is_test FROM limited_edition_applications_v1 WHERE message_id = ? LIMIT 1`).bind(record.message_id).first();
    return !!row && validReceipt(row.receipt) && row.receipt !== record.receipt &&
      ['message_id','sender_email','reply_email','form_json','status','is_test'].every(key => row[key] === record[key]);
  } catch { return false; }
}

export async function registerCampaignReceipt({body, sender, headerSender, replyRecipients, reference, secondReference, messageId, sensitive, env}) {
  const {form, missing, testMarker} = parseCampaignForm(body);
  const source = email(sender), fromHeader = email(headerSender);
  const destinations = Array.isArray(replyRecipients) ? replyRecipients.map(email) : [];
  const sameSender = Boolean(source && source === fromHeader && destinations.length === 1 && destinations[0] === source);
  const matched = sameSender && form.contactEmail === source;
  const mode = clean(env?.LIMITED_EDITION_REGISTRATION_MODE).toLowerCase();
  const authorizedTest = testMarker && matched && source === email(env?.LIMITED_EDITION_QA_SENDER);
  const enabled = (mode === 'qa' && authorizedTest) || (mode === 'open' && (!testMarker || authorizedTest));
  const status = authorizedTest ? 'QA_TEST' : (!matched || sensitive) ? 'REVIEW_REQUIRED' : missing.length ? 'INCOMPLETE' : 'PENDING_REVIEW';
  let stored = false, duplicate = false;
  if (enabled && source && validReceipt(reference) && reference === secondReference && validMessageId(messageId)) {
    const record = {
      receipt: reference, message_id: messageId, received_at: new Date().toISOString(),
      sender_email: source, reply_email: destinations.length === 1 ? destinations[0] : '',
      form_json: JSON.stringify(form), status, is_test: Number(authorizedTest)
    };
    stored = await persist(env?.GNK_ASG_D1, record);
    if (!stored) duplicate = await verifiedDuplicate(env?.GNK_ASG_D1, record);
  }
  return { form, missing, matched, stored, duplicate, status, enabled, authorizedTest, sensitive: Boolean(sensitive), reference: validReceipt(reference) && reference === secondReference ? reference : '' };
}

export function campaignReceiptReply(result, body, language) {
  const {form, matched, stored, status, enabled, authorizedTest, sensitive, reference, missing} = result;
  // No personal detail echoed to an alternate Reply-To or unmatched address.
  const name = matched && form.fullName ? ` ${form.fullName}` : '';
  const hr = !/^[ \t]*Full name[ \t]*:/im.test(body) && (language === 'hr' || language === 'sr');
  const de = !/^[ \t]*Full name[ \t]*:/im.test(body) && language === 'de';
  const details = stored && matched ? (hr ? `Evidentirani podaci:\nIme i prezime: ${form.fullName || 'nije navedeno'}\nE-pošta: ${form.contactEmail}\nAdresa dostave: ${form.deliveryAddress || 'nije navedena'}\nGrad i poštanski broj: ${form.cityPostalCode || 'nije navedeno'}\nDržava: ${form.country || 'nije navedena'}\nPunoljetnost i prihvat uvjeta: ${form.adultTerms || 'nije potvrđeno'}` : de ? `Erfasste Angaben:\nName: ${form.fullName || 'fehlt'}\nE-Mail: ${form.contactEmail}\nLieferadresse: ${form.deliveryAddress || 'fehlt'}\nOrt und Postleitzahl: ${form.cityPostalCode || 'fehlt'}\nLand: ${form.country || 'fehlt'}\nVolljährigkeit und Teilnahmebedingungen: ${form.adultTerms || 'nicht bestätigt'}` : `Recorded details:\nFull name: ${form.fullName || 'not provided'}\nContact email: ${form.contactEmail}\nDelivery address: ${form.deliveryAddress || 'not provided'}\nCity and postal code: ${form.cityPostalCode || 'not provided'}\nCountry: ${form.country || 'not provided'}\nAdult and terms confirmation: ${form.adultTerms || 'not confirmed'}`) : '';
  const stateHr = stored ? (authorizedTest ? 'Interni test je evidentiran; ne ulazi u kvotu. ' : 'Prijava je evidentirana u registru. ') + (missing.length ? 'Podaci nisu potpuni. ' : '') + (status === 'REVIEW_REQUIRED' ? 'Potrebna je dodatna ljudska provjera. ' : '') : enabled ? 'Poruka je zaprimljena, ali upis u registar nije potvrđen. ' : 'Poruka je zaprimljena; upis u registar trenutačno nije omogućen. ';
  const stateEn = stored ? (authorizedTest ? 'Internal test recorded; it does not count towards the quota. ' : 'Your application has been recorded in the register. ') + (missing.length ? 'The submitted data is incomplete. ' : '') + (status === 'REVIEW_REQUIRED' ? 'Human review is required. ' : '') : enabled ? 'Your email has been received, but registration in the register could not be verified. ' : 'Your email has been received; registration is not currently enabled. ';
  const stateDe = stored ? (authorizedTest ? 'Interner Test erfasst; er zählt nicht zur Quote. ' : 'Ihre Anmeldung wurde im Register erfasst. ') + (missing.length ? 'Die Angaben sind unvollständig. ' : '') + (status === 'REVIEW_REQUIRED' ? 'Eine menschliche Prüfung ist erforderlich. ' : '') : enabled ? 'Ihre Nachricht wurde empfangen; der Registereintrag konnte nicht bestätigt werden. ' : 'Ihre Nachricht wurde empfangen; die Registrierung ist derzeit nicht aktiviert. ';
  const ref = reference ? (hr ? `Referentni broj: ${reference}` : de ? `Referenznummer: ${reference}` : `Reference: ${reference}`) : '';
  if (hr) return {language:'hr',body:[`Pozdrav${name},`, `Hvala na interesu za GNK ASG Limited Edition 2027. ${stateHr}${sensitive ? 'Za financijska ili poslovna pitanja potrebna je ljudska provjera. ' : ''}Ova potvrda nije odobrenje, rezervacija niti jamstvo dostave.`, ref, details, 'Pratite službenu objavu i pravila na https://gnk-asg.hr/aktual/. Ako prijave nisu otvorene, pričekajte službenu obavijest. Referencu i osobne podatke čuvajte privatnima.', 'Srdačan pozdrav'].filter(Boolean).join('\n\n')};
  if (de) return {language:'de',body:[`Guten Tag${name},`, `Vielen Dank für Ihr Interesse an GNK ASG Limited Edition 2027. ${stateDe}${sensitive ? 'Geschäftliche oder finanzielle Fragen erfordern eine menschliche Prüfung. ' : ''}Diese Bestätigung ist keine Zusage, Reservierung oder Liefergarantie.`,ref,details,'Bitte beachten Sie die offizielle Ankündigung und Regeln unter https://gnk-asg.hr/aktual/. Falls die Anmeldung noch nicht geöffnet ist, warten Sie bitte auf die offizielle Mitteilung. Halten Sie Ihre Referenz und persönlichen Daten vertraulich.','Mit freundlichen Grüßen'].filter(Boolean).join('\n\n')};
  return {language:'en',body:[`Hello${name},`, `Thank you for your interest in GNK ASG Limited Edition 2027. ${stateEn}${sensitive ? 'Financial or business matters require human review. ' : ''}This acknowledgement does not confirm eligibility, reserve a gift pack or guarantee delivery.`, ref, details, 'Please follow the official campaign announcement and rules at https://gnk-asg.hr/aktual/. If registration has not opened yet, wait for the official notice. Keep your reference and personal details private; do not post them on social media.', 'Kind regards'].filter(Boolean).join('\n\n')};
}
