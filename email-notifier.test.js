import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_NOTIFY_EMAIL,
  escapeHtml,
  sanitizeHeaderText,
  normalizeSafeHttpUrl,
  parseSmtpConfig,
  sanitizeVisitPayload,
  buildVisitEmail,
  buildBookingEmail,
  buildCareerEmail,
  isValidEmail,
  buildSubscribeEmail,
  createRateLimiter,
} from './email-notifier.js';

test('escapeHtml neutralizes HTML and attribute injection characters', () => {
  const unsafe = `<script>alert("xss")</script> & 'quoted'`;
  assert.equal(
    escapeHtml(unsafe),
    '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;quoted&#39;',
  );
});

test('sanitizeHeaderText strips CRLF header injection attempts', () => {
  const injected = "Hello\r\nBcc: attacker@evil.com\nSubject: Hijacked";
  const cleaned = sanitizeHeaderText(injected);
  assert.equal(cleaned.includes('\r'), false);
  assert.equal(cleaned.includes('\n'), false);
  assert.equal(cleaned, 'Hello Bcc: attacker@evil.com Subject: Hijacked');
});

test('normalizeSafeHttpUrl allows only http/https schemes', () => {
  assert.equal(normalizeSafeHttpUrl('https://example.com/portfolio'), 'https://example.com/portfolio');
  assert.equal(normalizeSafeHttpUrl('javascript:alert(1)'), '');
  assert.equal(normalizeSafeHttpUrl('data:text/html,<h1>x</h1>'), '');
});

test('parseSmtpConfig defaults notifyEmail and flags unconfigured state when credentials missing', () => {
  const unconfigured = parseSmtpConfig({});
  assert.equal(unconfigured.notifyEmail, DEFAULT_NOTIFY_EMAIL);
  assert.equal(unconfigured.configured, false);
  assert.equal(unconfigured.host, 'smtp.gmail.com');
  assert.equal(unconfigured.port, 465);
  assert.equal(unconfigured.secure, true);

  const configured = parseSmtpConfig({
    NOTIFY_EMAIL: 'owner@example.com',
    SMTP_USER: 'owner@example.com',
    SMTP_PASS: 'app-password-token',
    SMTP_PORT: '587',
    SMTP_SECURE: 'false',
  });
  assert.equal(configured.configured, true);
  assert.equal(configured.notifyEmail, 'owner@example.com');
  assert.equal(configured.port, 587);
  assert.equal(configured.secure, false);
});

test('buildVisitEmail escapes visitor fields and sanitizes referrer', () => {
  const visit = sanitizeVisitPayload(
    {
      path: '/#contact',
      referrer: 'javascript:alert(1)',
      screen: '1440x900',
      timezone: 'Asia/Kolkata',
    },
    {
      ip: '203.0.113.10',
      userAgent: 'Mozilla/5.0 <img src=x onerror=alert(1)>',
      timestamp: '2026-12-12T06:00:00.000Z',
    },
  );
  assert.equal(visit.referrer, 'Direct');

  const email = buildVisitEmail({
    visit,
    notifyEmail: DEFAULT_NOTIFY_EMAIL,
    from: 'APS Builders <noreply@example.com>',
  });

  assert.equal(email.to, DEFAULT_NOTIFY_EMAIL);
  assert.match(email.subject, /APS Website Opened/);
  assert.equal(email.html.includes('<img src=x'), false);
  assert.equal(email.html.includes('&lt;img src=x'), true);
});

test('buildBookingEmail and buildCareerEmail format escaped records with safe replyTo and links', () => {
  const bookingEmail = buildBookingEmail({
    record: {
      id: 'APS-BK-1234',
      createdAt: '2026-12-12T07:30:00.000Z',
      name: 'Arjun <b>Nair</b>',
      phone: '+91 98470 12345',
      email: 'arjun@example.com',
      district: 'Alappuzha Town / Kalarcode',
      projectType: 'New Residence',
      visitType: 'Alappuzha Studio Consultation',
      date: '2026-12-20',
      timeSlot: '10:00 AM',
      notes: '12 cents plot <script>bad()</script>',
    },
    notifyEmail: DEFAULT_NOTIFY_EMAIL,
    from: 'APS <sender@example.com>',
  });

  assert.equal(bookingEmail.replyTo, 'arjun@example.com');
  assert.equal(bookingEmail.html.includes('<script>'), false);
  assert.equal(bookingEmail.html.includes('&lt;script&gt;bad()&lt;/script&gt;'), true);
  assert.match(bookingEmail.text, /District \/ Site Location: Alappuzha Town \/ Kalarcode/);
  assert.match(bookingEmail.text, /Preferred Time Slot: 10:00 AM/);

  const careerEmail = buildCareerEmail({
    record: {
      id: 'APS-CR-9988',
      createdAt: '2026-12-12T08:00:00.000Z',
      name: 'Meera Menon',
      email: 'meera@example.com',
      phone: '+91 98470 54321',
      role: 'Senior Project Architect',
      experience: '4 years',
      portfolio: 'https://meera.design/work',
      note: 'Interested in tropical residences.',
    },
    notifyEmail: DEFAULT_NOTIFY_EMAIL,
    from: 'APS <sender@example.com>',
  });

  assert.equal(careerEmail.replyTo, 'meera@example.com');
  assert.match(careerEmail.subject, /Senior Project Architect/);
  assert.match(careerEmail.html, /href="https:\/\/meera\.design\/work"/);
});

test('createRateLimiter enforces sliding window limits per key', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2 });
  assert.equal(limiter.check('1.2.3.4', 1000).allowed, true);
  assert.equal(limiter.check('1.2.3.4', 2000).allowed, true);
  const blocked = limiter.check('1.2.3.4', 3000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterMs > 0);
  // Different IP is unaffected
  assert.equal(limiter.check('5.6.7.8', 3000).allowed, true);
  // Window expires
  assert.equal(limiter.check('1.2.3.4', 65_000).allowed, true);
});

test('buildSubscribeEmail validates and formats subscriber alert cleanly', () => {
  assert.equal(isValidEmail('client@example.com'), true);
  assert.equal(isValidEmail('not-an-email'), false);
  const mail = buildSubscribeEmail({
    email: 'client@example.com',
    timestamp: '2026-12-12T09:00:00.000Z',
    notifyEmail: DEFAULT_NOTIFY_EMAIL,
    from: 'APS <sender@example.com>',
  });
  assert.equal(mail.to, DEFAULT_NOTIFY_EMAIL);
  assert.equal(mail.replyTo, 'client@example.com');
  assert.match(mail.subject, /New Newsletter Subscriber/);
  assert.match(mail.html, /client@example\.com/);
});
