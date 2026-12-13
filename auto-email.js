export const WEB3FORMS_CONFIG = Object.freeze({
  endpoint: 'https://api.web3forms.com/submit',
  accessKey: '88892ac6-c3d4-4246-b9c7-7473d2922268',
  fromName: 'APS Builders & Developers Website',
});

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

export function isValidEmailAddress(value) {
  return EMAIL_RE.test(String(value || '').trim());
}

export function formatIstTimestamp(dateInput = new Date()) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return 'Unknown time (IST)';
  try {
    const formatted = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(date);
    return `${formatted} IST`;
  } catch {
    return `${date.toISOString()} (UTC)`;
  }
}

export function describeDeviceBrowser(userAgent = '', screenSize = '') {
  const ua = String(userAgent || '');
  let device = 'Desktop';
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) {
    device = 'Tablet';
  } else if (/Mobi|Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    device = 'Mobile';
  }

  let os = 'Unknown OS';
  if (/Windows/i.test(ua)) os = 'Windows';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Unknown Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\/|CriOS/i.test(ua)) browser = 'Chrome';
  else if (/Firefox\/|FxiOS/i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  const parts = [`${device} (${os})`, browser];
  const cleanScreen = sanitizeField(screenSize, 40);
  if (cleanScreen) parts.push(cleanScreen);
  return parts.join(' · ');
}

export function buildVisitEmailPayload(visitInfo = {}, now = new Date()) {
  const url = sanitizeField(visitInfo.url || visitInfo.path || '/', 320) || '/';
  const referrer = sanitizeField(visitInfo.referrer || '', 320) || 'Direct / Typed URL';
  const deviceBrowser = describeDeviceBrowser(visitInfo.userAgent, visitInfo.screen);
  const istTime = formatIstTimestamp(now);

  return {
    access_key: WEB3FORMS_CONFIG.accessKey,
    subject: 'New Visitor on APS Builders Website',
    from_name: WEB3FORMS_CONFIG.fromName,
    botcheck: '',
    'Date & Time (IST)': istTime,
    'Page URL': url,
    Referrer: referrer,
    'Device / Browser': deviceBrowser,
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
    access_key: WEB3FORMS_CONFIG.accessKey,
    subject: `New Site Visit Booking - ${id}`,
    from_name: WEB3FORMS_CONFIG.fromName,
    botcheck: '',
    'Booking Reference ID': id,
    'Full Name': name,
    'Phone / WhatsApp': phone,
    Email: email,
    'Appointment Format': visitType,
    'Project Type': projectType,
    'Location in Alappuzha': district,
    'Preferred Date': date,
    'Preferred Time Slot': timeSlot,
    'Plot Area & Project Brief': notes,
  };

  if (isValidEmailAddress(email)) {
    payload.replyto = email;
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
    access_key: WEB3FORMS_CONFIG.accessKey,
    subject: `New Career Application - ${id} (${role})`,
    from_name: WEB3FORMS_CONFIG.fromName,
    botcheck: '',
    'Application Reference ID': id,
    Position: role,
    'Full Name': name,
    Email: email,
    'Phone Number': phone,
    Experience: experience,
    'Portfolio / LinkedIn': portfolio,
    'Work Summary': note,
  };

  if (isValidEmailAddress(email)) {
    payload.replyto = email;
  }

  return payload;
}

export function buildSubscribeEmailPayload(emailInput, now = new Date()) {
  const email = sanitizeField(emailInput, 160);
  const payload = {
    access_key: WEB3FORMS_CONFIG.accessKey,
    subject: `New Newsletter Subscriber - ${email}`,
    from_name: WEB3FORMS_CONFIG.fromName,
    botcheck: '',
    'Subscriber Email': email,
    'Subscribed At (IST)': formatIstTimestamp(now),
  };

  if (isValidEmailAddress(email)) {
    payload.replyto = email;
  }

  return payload;
}

export async function sendAutoEmail(payload, options = {}) {
  const fetchImpl = options.fetchImpl || (typeof fetch === 'function' ? fetch : null);
  const endpoint = options.endpoint || WEB3FORMS_CONFIG.endpoint;

  if (!fetchImpl) {
    return { ok: false, message: 'Fetch unavailable' };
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
    return {
      ok: Boolean(response.ok && data?.success !== false),
      message: String(data?.message || ''),
    };
  } catch {
    return { ok: false, message: 'Network error' };
  }
}
