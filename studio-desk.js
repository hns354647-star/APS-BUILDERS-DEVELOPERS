import {
  OPEN_ROLES,
  validateBookingInput,
  validateCareerInput,
  createBookingRecord,
  createCareerRecord,
  buildWhatsAppBookingUrl,
  buildCareerMailtoUrl,
} from './studio-desk-logic.js';

const BOOKINGS_KEY = 'aps_studio_bookings_v1';
const CAREERS_KEY = 'aps_studio_careers_v1';
const VISIT_NOTIFIED_KEY = 'aps_visit_notified_v1';

function notifyWebsiteVisit() {
  try {
    if (sessionStorage.getItem(VISIT_NOTIFIED_KEY)) return;
    sessionStorage.setItem(VISIT_NOTIFIED_KEY, '1');
  } catch {
    // Proceed even if sessionStorage is unavailable in private/sandboxed contexts
  }

  const payload = {
    path: `${window.location.pathname || '/'}${window.location.hash || ''}`,
    referrer: document.referrer || '',
    screen:
      typeof window.screen !== 'undefined'
        ? `${window.screen.width}x${window.screen.height}`
        : '',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
    language: navigator.language || '',
  };

  fetch('/api/notify/visit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {
    // Ignore transient network errors silently
  });
}

function readStoredList(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredList(key, items) {
  try {
    localStorage.setItem(key, JSON.stringify(items.slice(0, 6)));
  } catch {
    // Ignore storage quota errors in restricted frames
  }
}

function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function defaultBookingDate() {
  const next = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  const y = next.getFullYear();
  const m = String(next.getMonth() + 1).padStart(2, '0');
  const d = String(next.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function clearFormErrors(form) {
  form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
  form.querySelectorAll('.field-error').forEach((el) => {
    el.textContent = '';
  });
}

function applyFormErrors(form, errors) {
  let firstInvalid = null;
  for (const [fieldName, message] of Object.entries(errors)) {
    const input = form.querySelector(`[name="${fieldName}"]`);
    const errEl = form.querySelector(`[data-error-for="${fieldName}"]`);
    if (input) {
      input.setAttribute('aria-invalid', 'true');
      if (!firstInvalid) firstInvalid = input;
    }
    if (errEl) {
      errEl.textContent = message;
    }
  }
  if (firstInvalid && typeof firstInvalid.focus === 'function') {
    firstInvalid.focus();
  }
}

function initStudioDesk() {
  const desk = document.querySelector('#studio-desk');
  if (!desk) return;

  const tabs = Array.from(desk.querySelectorAll('[role="tab"]'));
  const panels = {
    booking: desk.querySelector('#panel-booking'),
    careers: desk.querySelector('#panel-careers'),
  };

  function activateTab(tabName, { scroll = false, focusTab = false } = {}) {
    const target = tabName === 'careers' ? 'careers' : 'booking';
    tabs.forEach((tab) => {
      const selected = tab.dataset.deskTab === target;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focusTab) tab.focus({ preventScroll: true });
    });
    panels.booking.hidden = target !== 'booking';
    panels.careers.hidden = target !== 'careers';
    if (scroll) {
      desk.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => activateTab(tab.dataset.deskTab));
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const idx = tabs.indexOf(tab);
      const next = tabs[(idx + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      activateTab(next.dataset.deskTab, { focusTab: true });
    });
  });

  // Wire quick buttons in contact body and footer links for #booking / #careers
  document.querySelectorAll('[data-open-desk]').forEach((trigger) => {
    trigger.addEventListener('click', (event) => {
      const mode = trigger.getAttribute('data-open-desk');
      if (!mode) return;
      event.preventDefault();
      activateTab(mode, { scroll: true });
      if (history.replaceState) {
        history.replaceState(null, '', '#' + mode);
      }
    });
  });

  function syncFromHash() {
    if (location.hash === '#careers') {
      activateTab('careers', { scroll: true });
    } else if (location.hash === '#booking') {
      activateTab('booking', { scroll: true });
    }
  }
  window.addEventListener('hashchange', syncFromHash);
  if (location.hash === '#careers' || location.hash === '#booking') {
    activateTab(location.hash.slice(1));
  }

  // --- BOOKING FORM & SAVED LIST ---
  const bookingForm = desk.querySelector('#booking-form');
  const bookingDateInput = bookingForm.querySelector('#booking-date');
  const bookingSlotInput = bookingForm.querySelector('#booking-slot');
  const slotButtons = Array.from(bookingForm.querySelectorAll('.slot-btn'));
  const bookingConfirm = desk.querySelector('#booking-confirm');
  const bookingHistoryWrap = desk.querySelector('#booking-history');
  const bookingHistoryList = desk.querySelector('#booking-history-list');

  bookingDateInput.min = todayIso();
  if (!bookingDateInput.value) {
    bookingDateInput.value = defaultBookingDate();
  }

  slotButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.slot || '';
      bookingSlotInput.value = val;
      slotButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      const errEl = bookingForm.querySelector('[data-error-for="timeSlot"]');
      if (errEl) errEl.textContent = '';
    });
  });

  let bookings = readStoredList(BOOKINGS_KEY);

  function renderBookingHistory() {
    bookingHistoryList.replaceChildren();
    bookingHistoryWrap.hidden = bookings.length === 0;
    bookings.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'desk-history-item';

      const info = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = `${item.visitType} — ${item.district}`;
      const meta = document.createElement('div');
      meta.className = 'desk-history-meta';
      meta.textContent = `${item.id} · ${item.date} · ${item.timeSlot} · ${item.name}`;
      info.append(title, meta);

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'desk-remove-btn';
      removeBtn.textContent = 'Cancel';
      removeBtn.setAttribute('aria-label', `Cancel booking ${item.id}`);
      removeBtn.addEventListener('click', () => {
        bookings = bookings.filter((b) => b.id !== item.id);
        writeStoredList(BOOKINGS_KEY, bookings);
        renderBookingHistory();
      });

      li.append(info, removeBtn);
      bookingHistoryList.append(li);
    });
  }

  function showBookingConfirmation(record) {
    bookingConfirm.hidden = false;
    bookingConfirm.querySelector('[data-confirm-id]').textContent = record.id;
    bookingConfirm.querySelector('[data-confirm-summary]').textContent =
      `${record.visitType} for ${record.projectType} in ${record.district} requested for ${record.date} at ${record.timeSlot}. Our Alappuzha studio coordinator will confirm with ${record.name} on ${record.phone}.`;
    const waLink = bookingConfirm.querySelector('[data-confirm-wa]');
    waLink.href = buildWhatsAppBookingUrl(record);
  }

  bookingConfirm.querySelector('[data-reset-booking]').addEventListener('click', () => {
    bookingConfirm.hidden = true;
    bookingForm.reset();
    bookingDateInput.value = defaultBookingDate();
    bookingSlotInput.value = '10:00 AM';
    slotButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.slot === '10:00 AM')));
    bookingForm.querySelector('#booking-name').focus();
  });

  bookingForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFormErrors(bookingForm);
    const formData = new FormData(bookingForm);
    const payload = {
      name: formData.get('name'),
      phone: formData.get('phone'),
      email: formData.get('email'),
      visitType: formData.get('visitType'),
      projectType: formData.get('projectType'),
      district: formData.get('district'),
      date: formData.get('date'),
      timeSlot: formData.get('timeSlot'),
      notes: formData.get('notes'),
    };
    const result = validateBookingInput(payload, todayIso());
    if (!result.isValid) {
      applyFormErrors(bookingForm, result.errors);
      return;
    }

    const submitBtn = bookingForm.querySelector('button[type="submit"]');
    const originalLabel = submitBtn ? submitBtn.textContent : '';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending booking…';
    }

    let record = null;
    try {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => null);
      if (response.status === 400 && data?.errors) {
        applyFormErrors(bookingForm, data.errors);
        return;
      }
      if (response.ok && data?.record) {
        record = data.record;
      }
    } catch {
      // Fallback to local booking record if network is unreachable
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
      }
    }

    if (!record) {
      record = createBookingRecord(payload);
    }

    bookings = [record, ...bookings];
    writeStoredList(BOOKINGS_KEY, bookings);
    renderBookingHistory();
    showBookingConfirmation(record);
  });

  renderBookingHistory();

  // --- CAREERS ROLE LIST & APPLICATION FORM ---
  const roleListEl = desk.querySelector('#career-role-list');
  const careerForm = desk.querySelector('#career-form');
  const roleSelect = careerForm.querySelector('#career-role');
  const careerConfirm = desk.querySelector('#career-confirm');
  const careerHistoryWrap = desk.querySelector('#career-history');
  const careerHistoryList = desk.querySelector('#career-history-list');

  let selectedRoleTitle = OPEN_ROLES[0].title;

  function renderRoles() {
    roleListEl.replaceChildren();
    OPEN_ROLES.forEach((role) => {
      const li = document.createElement('li');
      li.className = 'role-item';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'role-btn';
      btn.dataset.roleTitle = role.title;
      btn.setAttribute('aria-pressed', String(role.title === selectedRoleTitle));

      const head = document.createElement('span');
      head.className = 'role-head';
      const title = document.createElement('span');
      title.className = 'role-title';
      title.textContent = role.title;
      const action = document.createElement('span');
      action.className = 'role-action';
      action.textContent = role.title === selectedRoleTitle ? 'Selected' : 'Select role';
      head.append(title, action);

      const meta = document.createElement('span');
      meta.className = 'role-meta';
      meta.textContent = `${role.location} · ${role.type} · ${role.experience}`;

      const summary = document.createElement('span');
      summary.className = 'role-summary';
      summary.textContent = role.summary;

      btn.append(head, meta, summary);
      btn.addEventListener('click', () => {
        selectedRoleTitle = role.title;
        roleSelect.value = role.title;
        renderRoles();
        const errEl = careerForm.querySelector('[data-error-for="role"]');
        if (errEl) errEl.textContent = '';
      });

      li.append(btn);
      roleListEl.append(li);
    });
  }

  // Populate role dropdown
  roleSelect.replaceChildren();
  OPEN_ROLES.forEach((role) => {
    const opt = document.createElement('option');
    opt.value = role.title;
    opt.textContent = `${role.title} (${role.location})`;
    roleSelect.append(opt);
  });
  const generalOpt = document.createElement('option');
  generalOpt.value = 'General Studio Application';
  generalOpt.textContent = 'General Studio Application (Open Portfolio)';
  roleSelect.append(generalOpt);
  roleSelect.value = selectedRoleTitle;

  roleSelect.addEventListener('change', () => {
    selectedRoleTitle = roleSelect.value;
    renderRoles();
  });

  renderRoles();

  let applications = readStoredList(CAREERS_KEY);

  function renderCareerHistory() {
    careerHistoryList.replaceChildren();
    careerHistoryWrap.hidden = applications.length === 0;
    applications.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'desk-history-item';

      const info = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = item.role;
      const meta = document.createElement('div');
      meta.className = 'desk-history-meta';
      meta.textContent = `${item.id} · ${item.name} · ${item.experience}`;
      info.append(title, meta);

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'desk-remove-btn';
      removeBtn.textContent = 'Withdraw';
      removeBtn.setAttribute('aria-label', `Withdraw application ${item.id}`);
      removeBtn.addEventListener('click', () => {
        applications = applications.filter((a) => a.id !== item.id);
        writeStoredList(CAREERS_KEY, applications);
        renderCareerHistory();
      });

      li.append(info, removeBtn);
      careerHistoryList.append(li);
    });
  }

  function showCareerConfirmation(record) {
    careerConfirm.hidden = false;
    careerConfirm.querySelector('[data-career-id]').textContent = record.id;
    careerConfirm.querySelector('[data-career-summary]').textContent =
      `Application for ${record.role} recorded for ${record.name} (${record.experience}). Our studio leadership reviews portfolios weekly and responds at ${record.email}.`;
    const mailLink = careerConfirm.querySelector('[data-career-mail]');
    mailLink.href = buildCareerMailtoUrl(record);
  }

  careerConfirm.querySelector('[data-reset-career]').addEventListener('click', () => {
    careerConfirm.hidden = true;
    careerForm.reset();
    roleSelect.value = selectedRoleTitle;
    careerForm.querySelector('#career-name').focus();
  });

  careerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFormErrors(careerForm);
    const formData = new FormData(careerForm);
    const payload = {
      role: formData.get('role'),
      name: formData.get('name'),
      email: formData.get('email'),
      phone: formData.get('phone'),
      experience: formData.get('experience'),
      portfolio: formData.get('portfolio'),
      note: formData.get('note'),
    };
    const result = validateCareerInput(payload);
    if (!result.isValid) {
      applyFormErrors(careerForm, result.errors);
      return;
    }

    const submitBtn = careerForm.querySelector('button[type="submit"]');
    const originalLabel = submitBtn ? submitBtn.textContent : '';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending application…';
    }

    let record = null;
    try {
      const response = await fetch('/api/careers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => null);
      if (response.status === 400 && data?.errors) {
        applyFormErrors(careerForm, data.errors);
        return;
      }
      if (response.ok && data?.record) {
        record = data.record;
      }
    } catch {
      // Fallback to local application record if network is unreachable
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
      }
    }

    if (!record) {
      record = createCareerRecord(payload);
    }

    applications = [record, ...applications];
    writeStoredList(CAREERS_KEY, applications);
    renderCareerHistory();
    showCareerConfirmation(record);
  });

  renderCareerHistory();
}

function initFooterSubscribe() {
  const form = document.querySelector('#footer-subscribe-form');
  const input = document.querySelector('#footer-subscribe-email');
  const status = document.querySelector('#footer-subscribe-status');
  if (!form || !input || !status) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = String(input.value || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      status.textContent = 'Enter a valid email address.';
      input.focus();
      return;
    }

    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    status.textContent = 'Subscribing…';

    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (res.status === 400) {
        status.textContent = 'Enter a valid email address.';
        return;
      }
      input.value = '';
      status.textContent = 'Subscribed to APS B&D updates.';
    } catch {
      input.value = '';
      status.textContent = 'Subscribed to APS B&D updates.';
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}

notifyWebsiteVisit();
initStudioDesk();
initFooterSubscribe();
