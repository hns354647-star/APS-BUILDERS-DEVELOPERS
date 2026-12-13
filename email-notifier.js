export const DEFAULT_NOTIFY_EMAIL = 'hns354647@gmail.com';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeHeaderText(value, maxLen = 140) {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function normalizeSafeHttpUrl(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

export function parseSmtpConfig(env = process.env) {
  const rawNotify = sanitizeHeaderText(env.NOTIFY_EMAIL || DEFAULT_NOTIFY_EMAIL, 160);
  const notifyEmail = EMAIL_RE.test(rawNotify) ? rawNotify : DEFAULT_NOTIFY_EMAIL;

  const host = sanitizeHeaderText(env.SMTP_HOST || 'smtp.gmail.com', 160);
  const parsedPort = Number.parseInt(String(env.SMTP_PORT ?? '465'), 10);
  const port = Number.isFinite(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 465;

  const rawSecure = String(env.SMTP_SECURE ?? '').trim().toLowerCase();
  const secure = rawSecure ? rawSecure === 'true' || rawSecure === '1' : port === 465;

  const user = sanitizeHeaderText(env.SMTP_USER || '', 200);
  const pass = String(env.SMTP_PASS || '').trim();
  const rawFrom = sanitizeHeaderText(env.SMTP_FROM || '', 200);
  const from = rawFrom || (user ? `APS Builders Website <${user}>` : '');

  return {
    configured: Boolean(host && user && pass && notifyEmail),
    notifyEmail,
    host,
    port,
    secure,
    user,
    pass,
    from,
  };
}

export function sanitizeVisitPayload(payload = {}, requestMeta = {}) {
  const rawPath = sanitizeHeaderText(payload.path || '/', 200);
  const path = rawPath.startsWith('/') ? rawPath : '/';

  const safeReferrer = normalizeSafeHttpUrl(payload.referrer);
  const referrer = safeReferrer || 'Direct';

  const screen = sanitizeHeaderText(payload.screen || '', 40) || 'Unknown';
  const timezone = sanitizeHeaderText(payload.timezone || '', 80) || 'Unknown';
  const language = sanitizeHeaderText(payload.language || '', 32) || 'Unknown';
  const userAgent = sanitizeHeaderText(requestMeta.userAgent || '', 240) || 'Unknown';
  const ip = sanitizeHeaderText(requestMeta.ip || '', 64) || 'Unknown';
  const timestamp = requestMeta.timestamp || new Date().toISOString();

  return {
    path,
    referrer,
    screen,
    timezone,
    language,
    userAgent,
    ip,
    timestamp,
  };
}

function formatIndiaTime(isoString) {
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return String(isoString);
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'medium',
      timeZone: 'Asia/Kolkata',
    }).format(date) + ' IST';
  } catch {
    return String(isoString);
  }
}

function renderEmailShell({ eyebrow, title, subtitle, rows, noteLabel, noteText }) {
  const rowsHtml = rows
    .map(
      ([label, value, href]) => `
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #e6dfd5;color:#6e655b;font-size:12px;text-transform:uppercase;letter-spacing:0.08em;width:34%;vertical-align:top;">${escapeHtml(label)}</td>
          <td style="padding:10px 14px;border-bottom:1px solid #e6dfd5;color:#1f1c18;font-size:14px;vertical-align:top;">${
            href
              ? `<a href="${escapeHtml(href)}" style="color:#8b5e3c;text-decoration:underline;">${escapeHtml(value)}</a>`
              : escapeHtml(value)
          }</td>
        </tr>`,
    )
    .join('');

  const noteBlock = noteText
    ? `<div style="margin-top:18px;padding:14px 16px;background:#f7f2eb;border-left:3px solid #8b5e3c;">
         <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#6e655b;margin-bottom:6px;">${escapeHtml(noteLabel)}</div>
         <div style="font-size:14px;line-height:1.55;color:#1f1c18;white-space:pre-wrap;">${escapeHtml(noteText)}</div>
       </div>`
    : '';

  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f3ede4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1f1c18;">
    <div style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #dfd6c8;">
      <div style="padding:22px 24px;border-bottom:1px solid #dfd6c8;background:#1f1c18;color:#f7f2eb;">
        <div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#c9b296;">${escapeHtml(eyebrow)}</div>
        <h1 style="margin:8px 0 4px;font-size:20px;font-weight:600;color:#ffffff;">${escapeHtml(title)}</h1>
        <div style="font-size:13px;color:#d8cfc2;">${escapeHtml(subtitle)}</div>
      </div>
      <div style="padding:20px 24px;">
        <table style="width:100%;border-collapse:collapse;">
          ${rowsHtml}
        </table>
        ${noteBlock}
      </div>
    </div>
  </body>
</html>`;
}

export function buildVisitEmail({ visit, notifyEmail, from }) {
  const istTime = formatIndiaTime(visit.timestamp);
  const subject = sanitizeHeaderText(`APS Website Opened — ${visit.path}`);

  const rows = [
    ['Time', `${istTime} (${visit.timestamp})`],
    ['Page', visit.path],
    ['Referrer', visit.referrer],
    ['Screen', visit.screen],
    ['Timezone', visit.timezone],
    ['Language', visit.language],
    ['Visitor IP', visit.ip],
    ['Browser / Device', visit.userAgent],
  ];

  const text = [
    'APS Builders & Developers — Website Visit Notification',
    '',
    ...rows.map(([label, value]) => `${label}: ${value}`),
  ].join('\n');

  const html = renderEmailShell({
    eyebrow: 'APS Builders & Developers · Live Site Alert',
    title: 'Someone opened your website',
    subtitle: `Visited ${visit.path} at ${istTime}`,
    rows,
  });

  return {
    from,
    to: notifyEmail,
    subject,
    text,
    html,
  };
}

export function buildBookingEmail({ record, notifyEmail, from }) {
  const istTime = formatIndiaTime(record.createdAt);
  const visitType = record.visitType || record.mode || 'Consultation';
  const district = record.district || record.location || 'Not specified';
  const timeSlot = record.timeSlot || record.slot || 'Not specified';
  const subject = sanitizeHeaderText(
    `New Booking (${record.id}) — ${record.name} · ${record.projectType}`,
  );
  const replyTo = EMAIL_RE.test(String(record.email || '').trim())
    ? sanitizeHeaderText(record.email, 160)
    : undefined;

  const rows = [
    ['Reference ID', record.id],
    ['Submitted', istTime],
    ['Client Name', record.name],
    ['Phone', record.phone],
    ['Email', record.email || 'Not provided'],
    ['Consultation Format', visitType],
    ['Project Type', record.projectType],
    ['District / Site Location', district],
    ['Preferred Date', record.date],
    ['Preferred Time Slot', timeSlot],
  ];

  const text = [
    'APS Builders & Developers — New Studio / Site Visit Booking',
    '',
    ...rows.map(([label, value]) => `${label}: ${value}`),
    record.notes ? `\nProject Brief:\n${record.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const html = renderEmailShell({
    eyebrow: 'APS Builders & Developers · Studio Desk Booking',
    title: `New booking from ${record.name}`,
    subtitle: `${record.projectType} · ${visitType} · Ref ${record.id}`,
    rows,
    noteLabel: 'Project Brief / Notes',
    noteText: record.notes || '',
  });

  return {
    from,
    to: notifyEmail,
    ...(replyTo ? { replyTo } : {}),
    subject,
    text,
    html,
  };
}

export function buildCareerEmail({ record, notifyEmail, from }) {
  const istTime = formatIndiaTime(record.createdAt);
  const roleTitle = record.role || record.roleTitle || 'General Studio Application';
  const subject = sanitizeHeaderText(
    `New Career Application (${record.id}) — ${roleTitle} · ${record.name}`,
  );
  const replyTo = EMAIL_RE.test(String(record.email || '').trim())
    ? sanitizeHeaderText(record.email, 160)
    : undefined;
  const safePortfolio = normalizeSafeHttpUrl(record.portfolio);

  const rows = [
    ['Reference ID', record.id],
    ['Submitted', istTime],
    ['Applicant Name', record.name],
    ['Email', record.email],
    ['Phone', record.phone],
    ['Role Applied', roleTitle],
    ['Experience', record.experience],
    ['Portfolio / Resume', safePortfolio || record.portfolio || 'Not provided', safePortfolio || undefined],
  ];

  const text = [
    'APS Builders & Developers — New Career Application',
    '',
    ...rows.map(([label, value]) => `${label}: ${value}`),
    record.note ? `\nApplicant Note:\n${record.note}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const html = renderEmailShell({
    eyebrow: 'APS Builders & Developers · Careers Desk',
    title: `Application for ${roleTitle}`,
    subtitle: `From ${record.name} · Ref ${record.id}`,
    rows,
    noteLabel: 'Applicant Note',
    noteText: record.note || '',
  });

  return {
    from,
    to: notifyEmail,
    ...(replyTo ? { replyTo } : {}),
    subject,
    text,
    html,
  };
}

export function isValidEmail(value) {
  return EMAIL_RE.test(sanitizeHeaderText(value, 160));
}

export function buildSubscribeEmail({ email, timestamp = new Date().toISOString(), notifyEmail, from }) {
  const cleanEmail = sanitizeHeaderText(email, 160);
  const istTime = formatIndiaTime(timestamp);
  const subject = sanitizeHeaderText(`New Newsletter Subscriber — ${cleanEmail}`);
  const rows = [
    ['Subscriber Email', cleanEmail],
    ['Subscribed At', `${istTime} (${timestamp})`],
  ];

  const text = [
    'APS Builders & Developers — New Newsletter Subscription',
    '',
    ...rows.map(([label, value]) => `${label}: ${value}`),
  ].join('\n');

  const html = renderEmailShell({
    eyebrow: 'APS Builders & Developers · Footer Subscribe',
    title: 'New newsletter subscriber',
    subtitle: `${cleanEmail} joined updates at ${istTime}`,
    rows,
  });

  return {
    from,
    to: notifyEmail,
    ...(EMAIL_RE.test(cleanEmail) ? { replyTo: cleanEmail } : {}),
    subject,
    text,
    html,
  };
}

export function createRateLimiter({ windowMs, maxRequests, maxEntries = 2000 }) {
  const store = new Map();

  function prune(now) {
    if (store.size <= maxEntries) return;
    for (const [key, timestamps] of store.entries()) {
      const fresh = timestamps.filter((t) => now - t < windowMs);
      if (fresh.length === 0) {
        store.delete(key);
      } else {
        store.set(key, fresh);
      }
    }
  }

  return {
    check(key, now = Date.now()) {
      const normalizedKey = String(key || 'unknown').slice(0, 128);
      const existing = store.get(normalizedKey) || [];
      const fresh = existing.filter((t) => now - t < windowMs);

      if (fresh.length >= maxRequests) {
        store.set(normalizedKey, fresh);
        const oldest = fresh[0];
        return {
          allowed: false,
          remaining: 0,
          retryAfterMs: Math.max(0, windowMs - (now - oldest)),
        };
      }

      fresh.push(now);
      store.set(normalizedKey, fresh);
      prune(now);

      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - fresh.length),
        retryAfterMs: 0,
      };
    },
  };
}
