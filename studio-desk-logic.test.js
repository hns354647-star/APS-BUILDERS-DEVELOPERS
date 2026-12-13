import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OPEN_ROLES,
  validateBookingInput,
  validateCareerInput,
  createBookingRecord,
  createCareerRecord,
  buildWhatsAppBookingUrl,
  buildCareerMailtoUrl,
} from './studio-desk-logic.js';

test('OPEN_ROLES provides at least 4 Alappuzha architectural/engineering roles', () => {
  assert.ok(OPEN_ROLES.length >= 4);
  for (const role of OPEN_ROLES) {
    assert.ok(role.id && role.title && role.location && role.type);
    assert.match(role.location, /Alappuzha/);
  }
});

test('validateBookingInput rejects empty fields and past dates', () => {
  const res = validateBookingInput(
    {
      name: 'A',
      phone: '123',
      email: 'not-an-email',
      visitType: '',
      projectType: '',
      district: '',
      date: '2026-01-01',
      timeSlot: '',
    },
    '2026-12-12'
  );
  assert.equal(res.isValid, false);
  assert.ok(res.errors.name);
  assert.ok(res.errors.phone);
  assert.ok(res.errors.email);
  assert.ok(res.errors.date);
  assert.ok(res.errors.timeSlot);
});

test('validateBookingInput accepts complete future booking', () => {
  const res = validateBookingInput(
    {
      name: 'Meera Nair',
      phone: '+91 98470 12345',
      email: 'meera.nair@example.com',
      visitType: 'On-site plot visit (Alappuzha)',
      projectType: 'Residential villa',
      district: 'Alappuzha Town / Kalarcode',
      date: '2026-12-20',
      timeSlot: '10:00 AM',
    },
    '2026-12-12'
  );
  assert.equal(res.isValid, true);
  assert.deepEqual(res.errors, {});
});

test('validateCareerInput catches invalid portfolio URL and short note', () => {
  const res = validateCareerInput({
    role: 'Senior Project Architect',
    name: 'Arjun Menon',
    email: 'arjun@example.com',
    phone: '+91 98470 54321',
    experience: '5+ years',
    portfolio: 'javascript:alert(1)',
    note: 'Hi',
  });
  assert.equal(res.isValid, false);
  assert.ok(res.errors.portfolio);
  assert.ok(res.errors.note);
});

test('validateCareerInput accepts valid application with https portfolio', () => {
  const res = validateCareerInput({
    role: 'Interior Design Lead',
    name: 'Devika Varma',
    email: 'devika@studio.in',
    phone: '+91 98470 98765',
    experience: '3–5 years',
    portfolio: 'https://devikavarma.design',
    note: 'Experienced in Kerala timber joinery and daylight-led courtyard interiors.',
  });
  assert.equal(res.isValid, true);
  assert.deepEqual(res.errors, {});
});

test('createBookingRecord and createCareerRecord produce formatted IDs and valid handoff links', () => {
  const fixedNow = 1797062412345;
  const booking = createBookingRecord(
    {
      name: 'Meera Nair',
      phone: '+91 98470 12345',
      email: 'meera@example.com',
      visitType: 'Alappuzha studio consultation',
      projectType: 'Residential villa',
      district: 'Paravur / Pazhaveedu',
      date: '2026-12-22',
      timeSlot: '02:30 PM',
      notes: '12-cent plot near Kalarcode, Alappuzha',
    },
    fixedNow
  );
  assert.equal(booking.id, 'APS-BK-12345');
  const waUrl = buildWhatsAppBookingUrl(booking);
  assert.ok(waUrl.startsWith('https://wa.me/917907656700?text='));
  assert.ok(decodeURIComponent(waUrl).includes('APS-BK-12345'));

  const career = createCareerRecord(
    {
      role: 'Structural Site Engineer',
      name: 'Rahul Krishnan',
      email: 'rahul@example.com',
      phone: '+91 94470 55555',
      experience: '3–5 years',
      portfolio: '',
      note: 'Four years supervising residential RCC structures in Alappuzha.',
    },
    fixedNow
  );
  assert.equal(career.id, 'APS-CR-12345');
  const mailUrl = buildCareerMailtoUrl(career);
  assert.ok(mailUrl.startsWith('mailto:apsbuilders@gmail.com?subject='));
  assert.ok(decodeURIComponent(mailUrl).includes('Structural Site Engineer'));
});
