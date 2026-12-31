// Mobile Navigation Toggle
const menuToggle = document.querySelector('.menu-toggle');
const navLinks = document.querySelector('.nav-links');

if (menuToggle && navLinks) {
  menuToggle.addEventListener('click', () => {
    navLinks.classList.toggle('open');
  });
}

// Language Toggle (EN / हिन्दी)
const langToggle = document.getElementById('lang-toggle');
let currentLang = localStorage.getItem('navkar_lang') || 'en';

function applyLanguage(lang) {
  document.querySelectorAll('[data-en][data-hi]').forEach((el) => {
    el.textContent = lang === 'hi' ? el.dataset.hi : el.dataset.en;
  });
  if (langToggle) {
    langToggle.textContent = lang === 'hi' ? 'English' : 'हिन्दी';
  }
  localStorage.setItem('navkar_lang', lang);
}

if (langToggle) {
  applyLanguage(currentLang);
  langToggle.addEventListener('click', () => {
    currentLang = currentLang === 'en' ? 'hi' : 'en';
    applyLanguage(currentLang);
  });
}

// =========================================================
// Real-Time Clinic Backend State (SQLite API + localStorage fallback)
// =========================================================
const LIVE_STORAGE_KEY = 'navkar_live_state_v4';
const liveChannel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('navkar_live_channel') : null;

const defaultLiveState = {
  branch1: {
    name: 'Priyadarshini Nagar Centre',
    doctor: 'Dr. Akash Chopra',
    status: 'open',
    statusText: 'Doctor Reached — In Clinic',
    arrivesAt: '5:30 PM',
    leavesAt: '8:30 PM',
    maxAppointments: 10,
    currentToken: 4,
    lastIssuedToken: 6,
    waitMins: 15,
    notice: 'Morning & evening OPD running on schedule. Bring prior MRI/X-Ray reports.',
    updatedAt: 'Just now'
  },
  branch2: {
    name: 'Shailendra Nagar Neurorehab',
    doctor: 'Dr. Pooja Chopra Jain',
    status: 'open',
    statusText: 'Doctor Reached — In Clinic',
    arrivesAt: '5:00 PM',
    leavesAt: '8:00 PM',
    maxAppointments: 8,
    currentToken: 2,
    lastIssuedToken: 4,
    waitMins: 10,
    notice: 'Robotic hand & gait sessions active. Evening slot closes at 8:00 PM.',
    updatedAt: 'Just now'
  },
  branch3: {
    name: 'Navkar Hospital (Brain & Spine OPD)',
    doctor: 'Dr. Rajesh Jain',
    status: 'late',
    statusText: 'Doctor Not Reached Yet',
    arrivesAt: '6:00 PM',
    leavesAt: '8:00 PM',
    maxAppointments: 6,
    currentToken: 3,
    lastIssuedToken: 5,
    waitMins: 20,
    notice: 'Doctor arriving shortly for evening Brain & Spine OPD.',
    updatedAt: 'Just now'
  },
  bookings: [],
  logs: []
};

let cachedState = JSON.parse(JSON.stringify(defaultLiveState));
let backendAvailable = true;

function getLiveState() {
  try {
    const raw = localStorage.getItem(LIVE_STORAGE_KEY);
    if (!raw) return cachedState;
    const parsed = JSON.parse(raw);
    return {
      branch1: parsed.branch1 || cachedState.branch1,
      branch2: parsed.branch2 || cachedState.branch2,
      branch3: parsed.branch3 || cachedState.branch3,
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : cachedState.bookings,
      logs: Array.isArray(parsed.logs) ? parsed.logs : cachedState.logs
    };
  } catch {
    return cachedState;
  }
}

function applyNewState(state) {
  cachedState = state;
  localStorage.setItem(LIVE_STORAGE_KEY, JSON.stringify(state));
  if (liveChannel) liveChannel.postMessage(state);
  renderLiveStrip();
  renderLiveDashboard();
  renderAdminPanel();
}

async function syncFromBackend() {
  try {
    const res = await fetch('/api/state', { cache: 'no-store' });
    if (!res.ok) throw new Error('API unavailable');
    const data = await res.json();
    backendAvailable = true;
    applyNewState(data);
  } catch {
    backendAvailable = false;
    renderLiveStrip();
    renderLiveDashboard();
    renderAdminPanel();
  }
}

async function apiPost(url, method, payload) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: payload ? JSON.stringify(payload) : undefined
  });
  const data = await res.json();
  if (!res.ok) {
    if (data.state) applyNewState(data.state);
    throw { status: res.status, data };
  }
  const nextState = data.state || data;
  if (nextState.branch1) applyNewState(nextState);
  return data;
}

function getDotClass(status) {
  if (status === 'late') return 'live-dot live-dot--late';
  if (status === 'closed') return 'live-dot live-dot--closed';
  return 'live-dot';
}

function getBadgeClass(status) {
  if (status === 'late') return 'status-badge status-badge--late';
  if (status === 'closed') return 'status-badge status-badge--closed';
  return 'status-badge status-badge--open';
}

function getBookingPill(state) {
  if (state === 'ongoing') return '<span class="pill-ongoing">Ongoing</span>';
  if (state === 'done') return '<span class="pill-done">Completed</span>';
  return '<span class="pill-next">Next</span>';
}

function renderLiveStrip() {
  const strip = document.getElementById('live-status-strip');
  if (!strip) return;
  const s = getLiveState();
  const b1 = s.branch1;
  const b2 = s.branch2;
  const b1Ongoing = s.bookings.filter((x) => x.branch === 'branch1' && x.state === 'ongoing').length;
  const b2Ongoing = s.bookings.filter((x) => x.branch === 'branch2' && x.state === 'ongoing').length;
  strip.innerHTML = `
    <div class="container live-strip-inner">
      <div class="live-strip-items">
        <span class="live-pill">
          <span class="${getDotClass(b1.status)}"></span>
          <span><strong>Priyadarshini Nagar:</strong> ${b1.statusText} (${b1Ongoing} ongoing &bull; ${b1.arrivesAt}–${b1.leavesAt})</span>
        </span>
        <span class="live-pill">
          <span class="${getDotClass(b2.status)}"></span>
          <span><strong>Shailendra Nagar:</strong> ${b2.statusText} (${b2Ongoing} ongoing &bull; ${b2.arrivesAt}–${b2.leavesAt})</span>
        </span>
      </div>
      <a href="live-status.html" class="live-strip-link">Today's Dashboard &rarr;</a>
    </div>
  `;
}

function renderLiveDashboard() {
  const dash = document.getElementById('live-dashboard');
  if (!dash) return;
  const s = getLiveState();

  let totalToday = 0;
  let totalOngoing = 0;
  let totalNext = 0;
  let totalDone = 0;
  let reachedCount = 0;

  ['branch1', 'branch2', 'branch3'].forEach((key) => {
    const b = s[key];
    if (!b) return;
    const docAppts = s.bookings.filter((item) => item.branch === key).sort((a, c) => a.token - c.token);
    const ongoing = docAppts.filter((item) => item.state === 'ongoing').length;
    const nextCount = docAppts.filter((item) => item.state === 'next').length;
    const doneCount = docAppts.filter((item) => item.state === 'done').length;

    totalToday += docAppts.length;
    totalOngoing += ongoing;
    totalNext += nextCount;
    totalDone += doneCount;
    if (b.status === 'open') reachedCount++;

    const maxAppt = b.maxAppointments || 10;
    const slotsLeft = Math.max(0, maxAppt - docAppts.length);
    const pct = Math.min(100, Math.round((docAppts.length / maxAppt) * 100));

    const badge = document.getElementById(`${key}-badge`);
    const tokenEl = document.getElementById(`${key}-token`);
    const ongoingEl = document.getElementById(`${key}-ongoing`);
    const nextCountEl = document.getElementById(`${key}-next-count`);
    const timingEl = document.getElementById(`${key}-timing`);
    const capEl = document.getElementById(`${key}-cap`);
    const barEl = document.getElementById(`${key}-bar`);
    const noticeEl = document.getElementById(`${key}-notice`);
    const updatedEl = document.getElementById(`${key}-updated`);
    const listEl = document.getElementById(`${key}-today-list`);

    if (badge) {
      badge.className = getBadgeClass(b.status);
      badge.innerHTML = `<span class="${getDotClass(b.status)}"></span> ${b.statusText}`;
    }
    if (tokenEl) tokenEl.textContent = `#${b.currentToken}`;
    if (ongoingEl) ongoingEl.textContent = `${ongoing}`;
    if (nextCountEl) nextCountEl.textContent = `${nextCount}`;
    if (timingEl) timingEl.textContent = `Comes: ${b.arrivesAt} • Goes: ${b.leavesAt}`;
    if (capEl) {
      capEl.innerHTML = slotsLeft > 0
        ? `Today's Capacity: <strong>${docAppts.length} / ${maxAppt}</strong> (${slotsLeft} slots left)`
        : `<span style="color:#b91c1c;font-weight:700;">Session Full (${docAppts.length} / ${maxAppt} max)</span>`;
    }
    if (barEl) {
      barEl.style.width = `${pct}%`;
      barEl.className = slotsLeft === 0 ? 'cap-bar-fill cap-bar-fill--full' : 'cap-bar-fill';
    }
    if (noticeEl) noticeEl.textContent = b.notice;
    if (updatedEl) updatedEl.textContent = `Last updated: ${b.updatedAt}`;
    if (listEl) {
      listEl.innerHTML = docAppts.length
        ? docAppts
            .map(
              (item) => `
          <li class="doc-today-item doc-today-item--${item.state || 'next'}">
            <span><strong>#${item.token}</strong> ${item.name} <span style="color:var(--text-muted);">(${item.time})</span></span>
            ${getBookingPill(item.state)}
          </li>`
            )
            .join('')
        : '<li class="doc-today-item"><span>No appointments booked today.</span></li>';
    }
  });

  const sumToday = document.getElementById('summary-today');
  const sumOngoing = document.getElementById('summary-ongoing');
  const sumNext = document.getElementById('summary-next');
  const sumDone = document.getElementById('summary-done');
  const sumReached = document.getElementById('summary-reached');
  if (sumToday) sumToday.textContent = totalToday;
  if (sumOngoing) sumOngoing.textContent = totalOngoing;
  if (sumNext) sumNext.textContent = totalNext;
  if (sumDone) sumDone.textContent = totalDone;
  if (sumReached) sumReached.textContent = `${reachedCount} / 3`;

  const queueBody = document.getElementById('live-queue-tbody');
  if (queueBody) {
    const activeFilter = document.querySelector('.queue-filter-btn.active')?.dataset.branch || 'all';
    const rows = [];
    ['branch1', 'branch2', 'branch3'].forEach((key) => {
      if (activeFilter !== 'all' && activeFilter !== key) return;
      const b = s[key];
      s.bookings
        .filter((item) => item.branch === key)
        .sort((a, c) => a.token - c.token)
        .forEach((item) => {
          rows.push(`
            <tr>
              <td><strong>#${item.token}</strong></td>
              <td>${item.name}</td>
              <td>${b.doctor}<br><span style="font-size:0.78rem;color:var(--text-muted);">${b.name}</span></td>
              <td>${item.type}</td>
              <td>${item.time}</td>
              <td>${getBookingPill(item.state)}</td>
            </tr>
          `);
        });
    });
    queueBody.innerHTML = rows.length
      ? rows.join('')
      : `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);">No appointments for this filter.</td></tr>`;
  }
}

function renderAdminPanel() {
  const adminRoot = document.getElementById('admin-dashboard-root');
  if (!adminRoot) return;
  const s = getLiveState();

  ['branch1', 'branch2', 'branch3'].forEach((key) => {
    const b = s[key];
    if (!b) return;
    const badge = document.getElementById(`admin-${key}-badge`);
    if (badge) {
      badge.className = getBadgeClass(b.status);
      badge.innerHTML = `<span class="${getDotClass(b.status)}"></span> ${b.statusText}`;
    }
    const inArr = document.getElementById(`${key}-arrives-input`);
    const inDep = document.getElementById(`${key}-leaves-input`);
    const inMax = document.getElementById(`${key}-max-input`);
    if (inArr && document.activeElement !== inArr) inArr.value = b.arrivesAt || '';
    if (inDep && document.activeElement !== inDep) inDep.value = b.leavesAt || '';
    if (inMax && document.activeElement !== inMax) inMax.value = b.maxAppointments || 10;
  });

  const adminTbody = document.getElementById('admin-bookings-tbody');
  if (adminTbody) {
    const rows = [];
    ['branch1', 'branch2', 'branch3'].forEach((key) => {
      const b = s[key];
      s.bookings
        .filter((item) => item.branch === key)
        .sort((a, c) => a.token - c.token)
        .forEach((item) => {
          const rowId = item.id || item.token;
          rows.push(`
            <tr>
              <td><strong>#${item.token}</strong></td>
              <td>${item.name}<br><span style="font-size:0.78rem;color:var(--text-muted);">${item.phone}</span></td>
              <td>${b.doctor}</td>
              <td>${item.type} (${item.time})</td>
              <td>${getBookingPill(item.state)}</td>
              <td style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-outline btn-sm" onclick="setBookingState(${rowId},'ongoing')">Ongoing</button>
                <button type="button" class="btn btn-outline btn-sm" onclick="setBookingState(${rowId},'done')">Done</button>
                <button type="button" class="btn btn-danger btn-sm" onclick="removeBooking(${rowId})">Remove</button>
              </td>
            </tr>
          `);
        });
    });
    adminTbody.innerHTML = rows.join('');
  }

  const logsTbody = document.getElementById('admin-logs-tbody');
  if (logsTbody && Array.isArray(s.logs)) {
    logsTbody.innerHTML = s.logs.length
      ? s.logs
          .map(
            (lg) => `
          <tr>
            <td style="white-space:nowrap;font-size:0.8rem;">${lg.createdAt}</td>
            <td><strong>${lg.actor}</strong></td>
            <td>${lg.action}</td>
            <td>${lg.details}</td>
          </tr>`
          )
          .join('')
      : '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);">No recorded events yet.</td></tr>';
  }
}

document.querySelectorAll('.queue-filter-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.queue-filter-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    renderLiveDashboard();
  });
});

if (liveChannel) {
  liveChannel.onmessage = () => {
    renderLiveStrip();
    renderLiveDashboard();
    renderAdminPanel();
  };
}
window.addEventListener('storage', (e) => {
  if (e.key === LIVE_STORAGE_KEY) {
    renderLiveStrip();
    renderLiveDashboard();
    renderAdminPanel();
  }
});

// Initial backend sync + live 3s polling
syncFromBackend();
setInterval(() => {
  if (backendAvailable) syncFromBackend();
}, 3000);

// Admin Unlock & Backend Actions (admin.html)
const staffUnlockForm = document.getElementById('staff-unlock-form');
const staffPanel = document.getElementById('staff-panel');
const staffPinError = document.getElementById('staff-pin-error');

if (staffUnlockForm && staffPanel) {
  staffUnlockForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pin = document.getElementById('staff-pin').value.trim();
    try {
      await apiPost('/api/admin/unlock', 'POST', { pin });
      staffUnlockForm.style.display = 'none';
      staffPanel.style.display = 'block';
      if (staffPinError) staffPinError.style.display = 'none';
      await syncFromBackend();
    } catch {
      if (staffPinError) staffPinError.style.display = 'block';
    }
  });
}

window.updateClinicStatus = async function (branchKey, status, statusText, waitMins) {
  await apiPost('/api/admin/doctor-status', 'POST', { branch: branchKey, status, statusText, waitMins });
};

window.advanceToken = async function (branchKey) {
  await apiPost('/api/admin/advance-token', 'POST', { branch: branchKey });
};

window.saveDoctorSchedule = async function (branchKey) {
  const arrivesAt = document.getElementById(`${branchKey}-arrives-input`)?.value.trim();
  const leavesAt = document.getElementById(`${branchKey}-leaves-input`)?.value.trim();
  const maxAppointments = parseInt(document.getElementById(`${branchKey}-max-input`)?.value, 10);
  await apiPost('/api/admin/doctor-schedule', 'POST', { branch: branchKey, arrivesAt, leavesAt, maxAppointments });
};

window.setBookingState = async function (id, state) {
  await apiPost(`/api/bookings/${id}`, 'PATCH', { state });
};

window.removeBooking = async function (id) {
  await apiPost(`/api/bookings/${id}`, 'DELETE');
};

window.resetDemoData = async function () {
  await apiPost('/api/admin/reset', 'POST', {});
};

const staffNoticeForm = document.getElementById('staff-notice-form');
if (staffNoticeForm) {
  staffNoticeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const branch = document.getElementById('staff-branch').value;
    const notice = document.getElementById('staff-notice-text').value.trim();
    if (!notice) return;
    await apiPost('/api/admin/notice', 'POST', { branch, notice });
    document.getElementById('staff-notice-text').value = '';
  });
}

const adminAddForm = document.getElementById('admin-add-booking-form');
if (adminAddForm) {
  adminAddForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const branch = document.getElementById('admin-bk-branch').value;
    const name = document.getElementById('admin-bk-name').value.trim();
    const phone = document.getElementById('admin-bk-phone').value.trim();
    const type = document.getElementById('admin-bk-type').value;
    const time = document.getElementById('admin-bk-time').value.trim() || 'Upcoming';
    await apiPost('/api/bookings', 'POST', { branch, name, phone, type, time, adminOverride: true });
    adminAddForm.reset();
  });
}

// Gallery Filter & Lightbox (gallery.html)
const filterBtns = document.querySelectorAll('.filter-btn');
const galleryItems = document.querySelectorAll('.gallery-item');

if (filterBtns.length && galleryItems.length) {
  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.dataset.filter;
      galleryItems.forEach((item) => {
        if (filter === 'all' || item.dataset.branch === filter) {
          item.style.display = 'block';
        } else {
          item.style.display = 'none';
        }
      });
    });
  });
}

const lightbox = document.getElementById('lightbox');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxCaption = document.getElementById('lightbox-caption');
const lightboxClose = document.getElementById('lightbox-close');

if (lightbox && galleryItems.length) {
  galleryItems.forEach((item) => {
    item.addEventListener('click', () => {
      const img = item.querySelector('img');
      const caption = item.querySelector('.gallery-caption');
      lightboxImg.src = img.src;
      lightboxImg.alt = img.alt;
      lightboxCaption.textContent = caption ? caption.innerText.replace(/\n/g, ' — ') : img.alt;
      lightbox.classList.add('open');
    });
  });

  const closeLightbox = () => lightbox.classList.remove('open');
  if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) closeLightbox();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLightbox();
  });
}

// FAQ Accordion (about.html)
document.querySelectorAll('.faq-question').forEach((btn) => {
  btn.addEventListener('click', () => {
    const item = btn.closest('.faq-item');
    item.classList.toggle('open');
  });
});

// Appointment Form Handler backed by SQLite API (contact.html)
const appointmentForm = document.getElementById('appointment-form');
const formStatus = document.getElementById('form-status');

if (appointmentForm && formStatus) {
  appointmentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('patient-name').value.trim();
    const phoneInput = document.getElementById('patient-phone').value.trim();
    const visitType = document.getElementById('visit-type') ? document.getElementById('visit-type').value : 'Clinic Visit';
    const branchText = document.getElementById('branch').value;
    const treatment = document.getElementById('concern') ? document.getElementById('concern').value : '';
    const notes = document.getElementById('notes') ? document.getElementById('notes').value.trim() : '';
    const branchKey = branchText.includes('Priyadarshini') ? 'branch1' : 'branch2';
    const phone = branchKey === 'branch1' ? '077140 66573' : '088178 32221';

    try {
      const res = await apiPost('/api/bookings', 'POST', {
        branch: branchKey,
        name,
        phone: phoneInput,
        type: visitType,
        treatment,
        notes,
        time: 'Upcoming'
      });
      const branchState = res.state[branchKey];
      const ahead = res.state.bookings.filter((x) => x.branch === branchKey && x.token < res.token && x.state !== 'done').length;
      formStatus.style.display = 'block';
      formStatus.innerHTML = `
        <strong>Confirmed &amp; Saved, ${name}!</strong> Your <strong>${visitType}</strong> at <strong>${branchState.name}</strong> is recorded in our database with <strong>Live Token #${res.token}</strong>.<br>
        Current Status: <strong>${branchState.statusText}</strong> (~${ahead * branchState.waitMins} min wait).<br>
        <a href="live-status.html" style="text-decoration:underline;font-weight:700;">View Today's Dashboard &rarr;</a>
      `;
      appointmentForm.reset();
    } catch (err) {
      const s = getLiveState();
      const branchState = s[branchKey];
      formStatus.style.display = 'block';
      if (err && err.data && err.data.error === 'DOCTOR_CLOSED') {
        formStatus.innerHTML = `<strong>Notice for ${name}:</strong> <strong>${branchState.doctor}</strong> at <strong>${branchState.name}</strong> is currently marked <strong>"${branchState.statusText}"</strong>. Please confirm by calling <a href="tel:${phone.replace(/\s+/g, '')}" style="text-decoration:underline;font-weight:700;">${phone}</a> before traveling.`;
      } else if (err && err.data && err.data.error === 'SESSION_FULL') {
        formStatus.innerHTML = `<strong>Session Full for ${name}:</strong> <strong>${branchState.doctor}</strong> has reached the fixed limit of <strong>${branchState.maxAppointments} appointments</strong> (${branchState.arrivesAt} – ${branchState.leavesAt}). Please call <a href="tel:${phone.replace(/\s+/g, '')}" style="text-decoration:underline;font-weight:700;">${phone}</a> for tomorrow's slot.`;
      } else {
        formStatus.innerHTML = `Could not save booking. Please call <a href="tel:${phone.replace(/\s+/g, '')}" style="text-decoration:underline;font-weight:700;">${phone}</a>.`;
      }
    }
  });
}

// Floating Scroll-to-Top & Scroll-to-Bottom Controls
(function initScrollControls() {
  const wrap = document.createElement('div');
  wrap.className = 'scroll-controls';
  wrap.innerHTML = `
    <button type="button" class="scroll-btn" id="scroll-top-btn" title="Scroll to Top" aria-label="Scroll to Top">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
    </button>
    <button type="button" class="scroll-btn" id="scroll-bottom-btn" title="Scroll to Bottom" aria-label="Scroll to Bottom">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
    </button>
  `;
  document.body.appendChild(wrap);

  document.getElementById('scroll-top-btn').addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  document.getElementById('scroll-bottom-btn').addEventListener('click', () => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
  });
})();
