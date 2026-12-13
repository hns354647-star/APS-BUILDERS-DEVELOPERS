import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTO_EMAIL_CONFIG,
  OWNER_EMAIL,
  FORMSUBMIT_ENDPOINT,
  sanitizeField,
  buildVisitEmailPayload,
  buildBookingEmailPayload,
  buildCareerEmailPayload,
  buildSubscribeEmailPayload,
  sendAutoEmail,
} from './auto-email.js';

test('AUTO_EMAIL_CONFIG saves hns354647@gmail.com directly in code for GitHub Pages', () => {
  assert.equal(AUTO_EMAIL_CONFIG.accountEmail, 'hns354647@gmail.com');
  assert.equal(OWNER_EMAIL, 'hns354647@gmail.com');
  assert.equal(FORMSUBMIT_ENDPOINT, 'https://formsubmit.co/ajax/hns354647@gmail.com');
});

test('sanitizeField strips newlines and trims excess whitespace', () => {
  assert.equal(sanitizeField('  Hello\r\n  World\t! '), 'Hello World !');
});

test('buildVisitEmailPayload includes FormSubmit name, email, and _honey fields', () => {
  const payload = buildVisitEmailPayload(
    {
      path: '/#contact',
      url: 'https://example.github.io/aps/#contact',
      referrer: '',
      screen: '1440x900',
      timezone: 'Asia/Kolkata',
      language: 'en-IN',
    },
    '2026-12-13T10:00:00.000Z',
  );
  assert.equal(payload.email, OWNER_EMAIL);
  assert.equal(payload._honey, '');
  assert.equal(payload._captcha, 'false');
  assert.equal(payload._template, 'table');
  assert.match(payload._subject, /New Website Visit/);
  assert.equal(payload.Page, 'https://example.github.io/aps/#contact');
  assert.equal(payload.Referrer, 'Direct / Typed URL');
});

test('buildBookingEmailPayload includes name, email, _replyto and Alappuzha booking fields', () => {
  const payload = buildBookingEmailPayload({
    id: 'APS-BK-10203',
    name: 'Meera Menon',
    phone: '+91 98470 22334',
    email: 'meera@example.com',
    visitType: 'On-site plot visit (Alappuzha)',
    projectType: 'Courtyard Residence',
    district: 'Alappuzha Town / Kalarcode',
    date: '2026-12-20',
    timeSlot: '10:00 AM',
    notes: '10 cent plot near Kalarcode.',
  });
  assert.equal(payload.name, 'Meera Menon');
  assert.equal(payload.email, 'meera@example.com');
  assert.equal(payload._replyto, 'meera@example.com');
  assert.equal(payload['Reference ID'], 'APS-BK-10203');
  assert.equal(payload['Location in Alappuzha'], 'Alappuzha Town / Kalarcode');
});

test('buildCareerEmailPayload and buildSubscribeEmailPayload format fields cleanly', () => {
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
  assert.equal(career.name, 'Devika Nair');
  assert.equal(career.email, 'devika@example.com');
  assert.equal(career._replyto, 'devika@example.com');

  const sub = buildSubscribeEmailPayload('reader@example.com', '2026-12-13T10:05:00.000Z');
  assert.equal(sub.email, 'reader@example.com');
  assert.equal(sub._replyto, 'reader@example.com');
});

test('sendAutoEmail posts CORS JSON to FormSubmit and handles success, activation, and errors', async () => {
  let capturedUrl = '';
  let capturedOptions = null;

  const okRes = await sendAutoEmail(
    { _subject: 'Test', Event: 'Website Opened' },
    {
      fetchImpl: async (url, opts) => {
        capturedUrl = url;
        capturedOptions = opts;
        return {
          ok: true,
          json: async () => ({ success: 'true', message: 'The form was submitted successfully.' }),
        };
      },
    },
  );
  assert.equal(capturedUrl, FORMSUBMIT_ENDPOINT);
  assert.equal(capturedOptions.method, 'POST');
  assert.equal(capturedOptions.mode, 'cors');
  assert.equal(okRes.ok, true);
  assert.equal(okRes.needsActivation, false);

  const actRes = await sendAutoEmail(
    { _subject: 'Test' },
    {
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({
          success: 'false',
          message: 'This form needs Activation. We have sent you an email.',
        }),
      }),
    },
  );
  assert.equal(actRes.ok, false);
  assert.equal(actRes.needsActivation, true);

  const errRes = await sendAutoEmail(
    { _subject: 'Test' },
    {
      fetchImpl: async () => {
        throw new Error('offline');
      },
    },
  );
  assert.equal(errRes.ok, false);
  assert.equal(errRes.message, 'Network error');
});
