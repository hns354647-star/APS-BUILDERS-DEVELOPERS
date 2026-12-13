export const OPEN_ROLES = [
  {
    id: 'senior-project-architect',
    title: 'Senior Project Architect',
    location: 'Alappuzha Studio',
    type: 'Full-time',
    experience: '5+ yrs',
    summary: 'Lead residential courtyard homes and commercial design development from concept through working drawings.',
  },
  {
    id: 'structural-site-engineer',
    title: 'Structural Site Engineer',
    location: 'Alappuzha Sites',
    type: 'Full-time',
    experience: '3+ yrs',
    summary: 'Coordinate RCC execution, site surveys, reinforcement QA, and contractor scheduling across Alappuzha sites.',
  },
  {
    id: 'interior-design-lead',
    title: 'Interior Design Lead',
    location: 'Alappuzha Studio',
    type: 'Full-time',
    experience: '4+ yrs',
    summary: 'Direct interior spatial layouts, bespoke timber joinery, stone finishes, and architectural lighting.',
  },
  {
    id: 'bim-cad-draftsperson',
    title: 'BIM & CAD Draftsperson',
    location: 'Alappuzha Studio',
    type: 'Full-time',
    experience: '2+ yrs',
    summary: 'Produce municipal submission drawings, detail sheets, and 3D architectural models for residential builds.',
  },
  {
    id: 'architectural-intern',
    title: 'Architectural Intern',
    location: 'Alappuzha Studio',
    type: '6-month fellowship',
    experience: 'Final-year B.Arch',
    summary: 'Assist studio architects with physical/digital study models, elevation drafting, and site documentation.',
  },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeDigits(value) {
  return String(value || '').replace(/[^0-9]/g, '');
}

export function validateBookingInput(input, todayIso = new Date().toISOString().slice(0, 10)) {
  const data = input || {};
  const errors = {};

  if (!String(data.name || '').trim() || String(data.name || '').trim().length < 2) {
    errors.name = 'Enter your full name (at least 2 characters).';
  }
  if (normalizeDigits(data.phone).length < 8) {
    errors.phone = 'Enter a valid phone or WhatsApp number (at least 8 digits).';
  }
  if (!EMAIL_RE.test(String(data.email || '').trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (!String(data.visitType || '').trim()) {
    errors.visitType = 'Select a consultation format.';
  }
  if (!String(data.projectType || '').trim()) {
    errors.projectType = 'Select a project type.';
  }
  if (!String(data.district || '').trim()) {
    errors.district = 'Select a district or site location.';
  }

  const dateStr = String(data.date || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    errors.date = 'Choose a preferred appointment date.';
  } else if (dateStr < todayIso) {
    errors.date = 'Preferred date cannot be in the past.';
  }

  if (!String(data.timeSlot || '').trim()) {
    errors.timeSlot = 'Select a preferred time slot.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateCareerInput(input) {
  const data = input || {};
  const errors = {};

  if (!String(data.role || '').trim()) {
    errors.role = 'Choose a position to apply for.';
  }
  if (!String(data.name || '').trim() || String(data.name || '').trim().length < 2) {
    errors.name = 'Enter your full name (at least 2 characters).';
  }
  if (!EMAIL_RE.test(String(data.email || '').trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (normalizeDigits(data.phone).length < 8) {
    errors.phone = 'Enter a valid contact number (at least 8 digits).';
  }
  if (!String(data.experience || '').trim()) {
    errors.experience = 'Select your experience level.';
  }

  const portfolio = String(data.portfolio || '').trim();
  if (portfolio) {
    try {
      const parsed = new URL(portfolio);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        errors.portfolio = 'Portfolio link must start with https:// or http://.';
      }
    } catch {
      errors.portfolio = 'Enter a valid URL starting with https:// (or leave blank).';
    }
  }

  if (String(data.note || '').trim().length < 10) {
    errors.note = 'Add a brief note about your work (at least 10 characters).';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function createBookingRecord(input, now = Date.now()) {
  const suffix = String(now % 100000).padStart(5, '0');
  return {
    id: `APS-BK-${suffix}`,
    name: String(input.name).trim(),
    phone: String(input.phone).trim(),
    email: String(input.email).trim(),
    visitType: String(input.visitType).trim(),
    projectType: String(input.projectType).trim(),
    district: String(input.district).trim(),
    date: String(input.date).trim(),
    timeSlot: String(input.timeSlot).trim(),
    notes: String(input.notes || '').trim(),
    createdAt: new Date(now).toISOString(),
  };
}

export function createCareerRecord(input, now = Date.now()) {
  const suffix = String(now % 100000).padStart(5, '0');
  return {
    id: `APS-CR-${suffix}`,
    role: String(input.role).trim(),
    name: String(input.name).trim(),
    email: String(input.email).trim(),
    phone: String(input.phone).trim(),
    experience: String(input.experience).trim(),
    portfolio: String(input.portfolio || '').trim(),
    note: String(input.note).trim(),
    createdAt: new Date(now).toISOString(),
  };
}

export function buildWhatsAppBookingUrl(record) {
  const lines = [
    `Hello APS, I booked a consultation (${record.id}).`,
    `Name: ${record.name}`,
    `Format: ${record.visitType}`,
    `Project: ${record.projectType} in ${record.district}`,
    `Preferred slot: ${record.date} at ${record.timeSlot}`,
  ];
  if (record.notes) lines.push(`Notes: ${record.notes}`);
  return 'https://wa.me/917907656700?text=' + encodeURIComponent(lines.join('\n'));
}

export function buildCareerMailtoUrl(record) {
  const subject = `Career Application (${record.id}) — ${record.role} — ${record.name}`;
  const lines = [
    `Application Reference: ${record.id}`,
    `Role: ${record.role}`,
    `Name: ${record.name}`,
    `Phone: ${record.phone}`,
    `Experience: ${record.experience}`,
  ];
  if (record.portfolio) lines.push(`Portfolio: ${record.portfolio}`);
  lines.push('', record.note);
  return (
    'mailto:apsbuilders@gmail.com?subject=' +
    encodeURIComponent(subject) +
    '&body=' +
    encodeURIComponent(lines.join('\n'))
  );
}
