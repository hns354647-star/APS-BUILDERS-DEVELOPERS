export const AUTO_EMAIL_CONFIG = Object.freeze({
  accountEmail: 'hns354647@gmail.com',
  endpoint: 'https://formsubmit.co/ajax/hns354647@gmail.com',
  senderName: 'APS Builders & Developers Website',
});

export const OWNER_EMAIL = AUTO_EMAIL_CONFIG.accountEmail;
export const FORMSUBMIT_ENDPOINT = AUTO_EMAIL_CONFIG.endpoint;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function sanitizeField(value, maxLen = 500) {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeMultilineField(value, maxLen = 1500) {
  return String(value ?? '')
    .replace(/\r\n/g, '\n')
    .trim()
    .slice(0, maxLen);
}

export function isValidRecipientEmail(value) {
  return EMAIL_RE.test(String(value || '').trim());
}

export function buildVisitEmailPayload(visitInfo = {}, nowIso = new Date().toISOString()) {
  const path = sanitizeField(visitInfo.path || '/', 240) || '/';
  const url = sanitizeField(visitInfo.url || '', 300);
  const referrer = sanitizeField(visitInfo.referrer || '', 300) || 'Direct / Typed URL';
  const screen = sanitizeField(visitInfo.screen || 'Unknown', 40) || 'Unknown';
  const timezone = sanitizeField(visitInfo.timezone || 'Unknown', 80) || 'Unknown';
  const language = sanitizeField(visitInfo.language || 'Unknown', 40) || 'Unknown';

  return {
    name: AUTO_EMAIL_CONFIG.senderName,
    email: OWNER_EMAIL,
    _subject: 'New Website Visit — APS Builders & Developers (Alappuzha)',
    _template: 'table',
    _captcha: 'false',
    _honey: '',
    Event: 'Website Opened',
    Page: url || path,
    Referrer: referrer,
    Screen: screen,
    Timezone: timezone,
    Language: language,
    'Visited At': sanitizeField(nowIso, 40),
  };
}

export function buildBookingEmailPayload(record) {
  const id = sanitizeField(record?.id, 40);
  const name = sanitizeField(record?.name, 120);
  const phone = sanitizeField(record?.phone, 40);
  const email = sanitizeField(record?.email, 160);
  const visitType = sanitizeField(record?.visitType, 120);
  const projectType = sanitizeField(record?.projectType, 120);
  const district = sanitizeField(record?.district, 120);
  const date = sanitizeField(record?.date, 40);
  const timeSlot = sanitizeField(record?.timeSlot, 40);
  const notes = sanitizeMultilineField(record?.notes || '', 1200) || 'None provided';

  const payload = {
    name: name || AUTO_EMAIL_CONFIG.senderName,
    email: isValidRecipientEmail(email) ? email : OWNER_EMAIL,
    _subject: `New Site Visit Booking (${id}) — ${name} — ${district}`,
    _template: 'table',
    _captcha: 'false',
    _honey: '',
    Event: 'New Site Visit / Consultation Booking',
    'Reference ID': id,
    'Client Name': name,
    'Phone / WhatsApp': phone,
    'Client Email': email,
    'Consultation Format': visitType,
    'Project Type': projectType,
    'Location in Alappuzha': district,
    'Preferred Date': date,
    'Preferred Time': timeSlot,
    Notes: notes,
  };

  if (isValidRecipientEmail(email)) {
    payload._replyto = email;
  }

  return payload;
}

export function buildCareerEmailPayload(record) {
  const id = sanitizeField(record?.id, 40);
  const role = sanitizeField(record?.role, 120);
  const name = sanitizeField(record?.name, 120);
  const email = sanitizeField(record?.email, 160);
  const phone = sanitizeField(record?.phone, 40);
  const experience = sanitizeField(record?.experience, 80);
  const portfolio = sanitizeField(record?.portfolio || '', 300) || 'Not provided';
  const note = sanitizeMultilineField(record?.note || '', 1500);

  const payload = {
    name: name || AUTO_EMAIL_CONFIG.senderName,
    email: isValidRecipientEmail(email) ? email : OWNER_EMAIL,
    _subject: `New Career Application (${id}) — ${role} — ${name}`,
    _template: 'table',
    _captcha: 'false',
    _honey: '',
    Event: 'New Career Application',
    'Reference ID': id,
    'Role Applied': role,
    'Applicant Name': name,
    'Applicant Email': email,
    'Phone / WhatsApp': phone,
    Experience: experience,
    'Portfolio Link': portfolio,
    'Work Note': note,
  };

  if (isValidRecipientEmail(email)) {
    payload._replyto = email;
  }

  return payload;
}

export function buildSubscribeEmailPayload(emailInput, nowIso = new Date().toISOString()) {
  const email = sanitizeField(emailInput, 160);
  const payload = {
    name: AUTO_EMAIL_CONFIG.senderName,
    email: isValidRecipientEmail(email) ? email : OWNER_EMAIL,
    _subject: `New Newsletter Subscriber — ${email}`,
    _template: 'table',
    _captcha: 'false',
    _honey: '',
    Event: 'Footer Newsletter Subscription',
    'Subscriber Email': email,
    'Subscribed At': sanitizeField(nowIso, 40),
  };

  if (isValidRecipientEmail(email)) {
    payload._replyto = email;
  }

  return payload;
}

export async function sendAutoEmail(payload, options = {}) {
  const fetchImpl = options.fetchImpl || (typeof fetch === 'function' ? fetch : null);
  const endpoint = options.endpoint || FORMSUBMIT_ENDPOINT;

  if (!fetchImpl) {
    return { ok: false, needsActivation: false, message: 'Fetch unavailable' };
  }

  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      mode: 'cors',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => ({}));
    const message = String(data?.message || '');
    const needsActivation = /activat|confirm/i.test(message);
    const explicitFailure = data?.success === false || data?.success === 'false';

    return {
      ok: Boolean(response.ok && !explicitFailure && !needsActivation),
      needsActivation,
      message,
    };
  } catch {
    return { ok: false, needsActivation: false, message: 'Network error' };
  }
}
