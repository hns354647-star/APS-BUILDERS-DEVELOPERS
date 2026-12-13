import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WEB3FORMS_CONFIG,
  sanitizeField,
  formatIstTimestamp,
  describeDeviceBrowser,
  buildVisitEmailPayload,
  buildBookingEmailPayload,
  buildCareerEmailPayload,
  buildSubscribeEmailPayload,
  sendAutoEmail,
} from './auto-email.js';

test('WEB3FORMS_CONFIG uses the Web3Forms endpoint and provided access key', () => {
  assert.equal(WEB3FORMS_CONFIG.endpoint, 'https://api.web3forms.com/submit');
  assert.equal(WEB3FORMS_CONFIG.accessKey, '88892ac6-c3d4-4246-b9c7-7473d2922268');
});

test('sanitizeField strips control characters and extra whitespace', () => {
  assert.equal(sanitizeField('  Alappuzha\r\n  Plot\t#1 '), 'Alappuzha Plot #1');
});

test('formatIstTimestamp formats UTC dates into IST cleanly', () => {
  const formatted = formatIstTimestamp(new Date('2026-12-13T10:30:00.000Z'));
  assert.match(formatted, /IST$/);
  assert.match(formatted, /2026/);
  assert.match(formatted, /04:00:00/i);
});

test('describeDeviceBrowser identifies desktop, mobile, OS, browser, and screen size', () => {
  const desktop = describeDeviceBrowser(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/128.0.0.0 Safari/537.36',
    '1440x900',
  );
  assert.equal(desktop, 'Desktop (Windows) · Chrome · 1440x900');

  const mobile = describeDeviceBrowser(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1',
    '390x844',
  );
  assert.equal(mobile, 'Mobile (iOS) · Safari · 390x844');
});

test('buildVisitEmailPayload sets exact Web3Forms fields for website open alert', () => {
  const payload = buildVisitEmailPayload(
    {
      url: 'https://apsbuilders.github.io/site/#contact',
      referrer: 'https://google.com/',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/128.0 Safari/537.36',
      screen: '1512x982',
    },
    new Date('2026-12-13T06:00:00.000Z'),
  );
  assert.equal(payload.access_key, '88892ac6-c3d4-4246-b9c7-7473d2922268');
  assert.equal(payload.subject, 'New Visitor on APS Builders Website');
  assert.equal(payload['Page URL'], 'https://apsbuilders.github.io/site/#contact');
  assert.equal(payload.Referrer, 'https://google.com/');
  assert.match(payload['Date & Time (IST)'], /IST$/);
  assert.equal(payload['Device / Browser'], 'Desktop (macOS) · Chrome · 1512x982');
});

test('buildBookingEmailPayload includes exact subject and all booking fields', () => {
  const payload = buildBookingEmailPayload({
    id: 'APS-BK-10203',
    name: 'Meera Menon',
    phone: '+91 98470 22334',
    email: 'meera@example.com',
    visitType: 'On-site plot visit (Alappuzha)',
    projectType: 'Residential villa',
    district: 'Alappuzha Town / Kalarcode',
    date: '2026-12-20',
    timeSlot: '10:00 AM',
    notes: '10 cent plot near Kalarcode.',
  });
  assert.equal(payload.access_key, '88892ac6-c3d4-4246-b9c7-7473d2922268');
  assert.equal(payload.subject, 'New Site Visit Booking - APS-BK-10203');
  assert.equal(payload.replyto, 'meera@example.com');
  assert.equal(payload['Booking Reference ID'], 'APS-BK-10203');
  assert.equal(payload['Full Name'], 'Meera Menon');
  assert.equal(payload['Phone / WhatsApp'], '+91 98470 22334');
  assert.equal(payload.Email, 'meera@example.com');
  assert.equal(payload['Appointment Format'], 'On-site plot visit (Alappuzha)');
  assert.equal(payload['Project Type'], 'Residential villa');
  assert.equal(payload['Location in Alappuzha'], 'Alappuzha Town / Kalarcode');
  assert.equal(payload['Preferred Date'], '2026-12-20');
  assert.equal(payload['Preferred Time Slot'], '10:00 AM');
  assert.equal(payload['Plot Area & Project Brief'], '10 cent plot near Kalarcode.');
});

test('buildCareerEmailPayload and buildSubscribeEmailPayload use Web3Forms access_key', () => {
  const career = buildCareerEmailPayload({
    id: 'APS-CR-44556',
    role: 'Senior Project Architect',
    name: 'Devika Nair',
    email: 'devika@example.com',
    phone: '9847011223',
    experience: '5+ years',
    portfolio: 'https://devika.arch',
    note: 'Courtyard homes portfolio in coastal Alappuzha.',
  });
  assert.equal(career.access_key, WEB3FORMS_CONFIG.accessKey);
  assert.equal(career.replyto, 'devika@example.com');
  assert.match(career.subject, /APS-CR-44556/);

  const sub = buildSubscribeEmailPayload('reader@example.com', new Date('2026-12-13T10:05:00.000Z'));
  assert.equal(sub.access_key, WEB3FORMS_CONFIG.accessKey);
  assert.equal(sub['Subscriber Email'], 'reader@example.com');
  assert.match(sub['Subscribed At (IST)'], /IST$/);
});

test('sendAutoEmail posts CORS JSON to Web3Forms and handles errors gracefully', async () => {
  let capturedUrl = '';
  let capturedOptions = null;

  const okRes = await sendAutoEmail(
    { access_key: WEB3FORMS_CONFIG.accessKey, subject: 'Test' },
    {
      fetchImpl: async (url, opts) => {
        capturedUrl = url;
        capturedOptions = opts;
        return {
          ok: true,
          json: async () => ({ success: true, message: 'Email sent successfully!' }),
        };
      },
    },
  );
  assert.equal(capturedUrl, 'https://api.web3forms.com/submit');
  assert.equal(capturedOptions.method, 'POST');
  assert.equal(capturedOptions.mode, 'cors');
  assert.equal(okRes.ok, true);

  const failRes = await sendAutoEmail(
    { access_key: WEB3FORMS_CONFIG.accessKey, subject: 'Test' },
    {
      fetchImpl: async () => ({
        ok: false,
        json: async () => ({ success: false, message: 'Bad request' }),
      }),
    },
  );
  assert.equal(failRes.ok, false);

  const netErr = await sendAutoEmail(
    { access_key: WEB3FORMS_CONFIG.accessKey, subject: 'Test' },
    {
      fetchImpl: async () => {
        throw new Error('offline');
      },
    },
  );
  assert.equal(netErr.ok, false);
  assert.equal(netErr.message, 'Network error');
});
