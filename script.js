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
// Real-Time Clinic Status & Live Queue Engine
// =========================================================
const LIVE_STORAGE_KEY = 'navkar_live_state_v1';
const liveChannel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('navkar_live_channel') : null;

const defaultLiveState = {
  branch1: {
    name: 'Priyadarshini Nagar Centre',
    doctor: 'Dr. Akash Chopra',
    status: 'open', // open | late | closed
    statusText: 'In Clinic — Seeing Patients',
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
    statusText: 'In Clinic — Seeing Patients',
    currentToken: 2,
    lastIssuedToken: 4,
    waitMins: 10,
    notice: 'Robotic hand & gait sessions active. Evening slot closes at 8:00 PM.',
    updatedAt: 'Just now'
  },
  branch3: {
    name: 'Navkar Hospital (Brain & Spine OPD)',
    doctor: 'Dr. Rajesh Jain',
    status: 'open',
    statusText: 'In Clinic — Seeing Patients',
    currentToken: 3,
    lastIssuedToken: 5,
    waitMins: 20,
    notice: 'Neurosurgery & spine consultation OPD running on schedule.',
    updatedAt: 'Just now'
  },
  bookings: [
    { token: 5, branch: 'branch1', name: 'Ramesh Verma', phone: '9826100001', type: 'Clinic Visit', time: '6:15 PM' },
    { token: 6, branch: 'branch1', name: 'Sunita Sahu', phone: '9826100002', type: 'Phone Booking', time: '6:30 PM' },
    { token: 3, branch: 'branch2', name: 'Anil Deshmukh', phone: '9826100003', type: 'Clinic Visit', time: '6:00 PM' },
    { token: 4, branch: 'branch2', name: 'Meena Tiwari', phone: '9826100004', type: 'Clinic Visit', time: '6:20 PM' }
  ]
};

function getLiveState() {
  const base = JSON.parse(JSON.stringify(defaultLiveState));
  try {
    const raw = localStorage.getItem(LIVE_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    return {
      branch1: parsed.branch1 || base.branch1,
      branch2: parsed.branch2 || base.branch2,
      branch3: parsed.branch3 || base.branch3,
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : base.bookings
    };
  } catch {
    return base;
  }
}

function saveLiveState(state) {
  localStorage.setItem(LIVE_STORAGE_KEY, JSON.stringify(state));
  if (liveChannel) liveChannel.postMessage(state);
  renderLiveStrip();
  renderLiveDashboard();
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

function renderLiveStrip() {
  const strip = document.getElementById('live-status-strip');
  if (!strip) return;
  const s = getLiveState();
  const b1 = s.branch1;
  const b2 = s.branch2;
  strip.innerHTML = `
    <div class="container live-strip-inner">
      <div class="live-strip-items">
        <span class="live-pill">
          <span class="${getDotClass(b1.status)}"></span>
          <span><strong>Priyadarshini Nagar:</strong> ${b1.statusText} (Token #${b1.currentToken} &bull; ~${b1.waitMins}m wait)</span>
        </span>
        <span class="live-pill">
          <span class="${getDotClass(b2.status)}"></span>
          <span><strong>Shailendra Nagar:</strong> ${b2.statusText} (Token #${b2.currentToken} &bull; ~${b2.waitMins}m wait)</span>
        </span>
      </div>
      <a href="live-status.html" class="live-strip-link">Live Queue &amp; Charges &rarr;</a>
    </div>
  `;
}

function renderLiveDashboard() {
  const dash = document.getElementById('live-dashboard');
  if (!dash) return;
  const s = getLiveState();

  ['branch1', 'branch2', 'branch3'].forEach((key) => {
    const b = s[key];
    if (!b) return;
    const badge = document.getElementById(`${key}-badge`);
    const tokenEl = document.getElementById(`${key}-token`);
    const nextEl = document.getElementById(`${key}-next`);
    const waitEl = document.getElementById(`${key}-wait`);
    const noticeEl = document.getElementById(`${key}-notice`);
    const updatedEl = document.getElementById(`${key}-updated`);
    if (badge) {
      badge.className = getBadgeClass(b.status);
      badge.innerHTML = `<span class="${getDotClass(b.status)}"></span> ${b.statusText}`;
    }
    if (tokenEl) tokenEl.textContent = `#${b.currentToken}`;
    if (nextEl) nextEl.textContent = `#${b.lastIssuedToken + 1}`;
    if (waitEl) waitEl.textContent = b.status === 'closed' ? 'Closed' : `~${b.waitMins} min`;
    if (noticeEl) noticeEl.textContent = b.notice;
    if (updatedEl) updatedEl.textContent = `Last updated: ${b.updatedAt}`;
  });
}

// Listen for cross-tab live updates
if (liveChannel) {
  liveChannel.onmessage = () => {
    renderLiveStrip();
    renderLiveDashboard();
  };
}
window.addEventListener('storage', (e) => {
  if (e.key === LIVE_STORAGE_KEY) {
    renderLiveStrip();
    renderLiveDashboard();
  }
});

// Initial render
renderLiveStrip();
renderLiveDashboard();

// Patient Token / Phone Lookup (live-status.html)
const lookupForm = document.getElementById('token-lookup-form');
const lookupResult = document.getElementById('token-lookup-result');
if (lookupForm && lookupResult) {
  lookupForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = document.getElementById('lookup-query').value.trim().replace(/^#/, '');
    const s = getLiveState();
    const match = s.bookings.find(
      (b) => String(b.token) === q || b.phone.endsWith(q) || b.name.toLowerCase().includes(q.toLowerCase())
    );
    lookupResult.style.display = 'block';
    if (!match) {
      lookupResult.innerHTML = `No active token found for <strong>"${q}"</strong>. Call <a href="tel:07714066573" style="text-decoration:underline;">077140 66573</a> or <a href="contact.html" style="text-decoration:underline;">book a new slot</a>.`;
      return;
    }
    const branch = s[match.branch];
    const ahead = Math.max(0, match.token - branch.currentToken);
    const estWait = branch.status === 'closed' ? 'Doctor closed for today — please reschedule' : `~${ahead * branch.waitMins} mins (${ahead} patient${ahead === 1 ? '' : 's'} ahead)`;
    lookupResult.innerHTML = `
      <strong>Token #${match.token} — ${match.name}</strong> (${match.type})<br>
      Centre: <strong>${branch.name}</strong> (${branch.doctor})<br>
      Live Status: <strong>${branch.statusText}</strong> &bull; Now Serving: <strong>#${branch.currentToken}</strong><br>
      Estimated Turn: <strong>${estWait}</strong>
    `;
  });
}

// Staff PIN & Live Control Panel (live-status.html)
const staffUnlockForm = document.getElementById('staff-unlock-form');
const staffPanel = document.getElementById('staff-panel');
const staffPinError = document.getElementById('staff-pin-error');

if (staffUnlockForm && staffPanel) {
  staffUnlockForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const pin = document.getElementById('staff-pin').value.trim();
    if (pin === '1234') {
      staffUnlockForm.style.display = 'none';
      staffPanel.style.display = 'block';
      if (staffPinError) staffPinError.style.display = 'none';
    } else if (staffPinError) {
      staffPinError.style.display = 'block';
    }
  });
}

window.updateClinicStatus = function (branchKey, status, statusText, waitMins) {
  const s = getLiveState();
  s[branchKey].status = status;
  s[branchKey].statusText = statusText;
  if (typeof waitMins === 'number') s[branchKey].waitMins = waitMins;
  s[branchKey].updatedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  saveLiveState(s);
};

window.advanceToken = function (branchKey, delta) {
  const s = getLiveState();
  const next = Math.max(1, s[branchKey].currentToken + delta);
  s[branchKey].currentToken = next;
  if (next > s[branchKey].lastIssuedToken) s[branchKey].lastIssuedToken = next;
  s[branchKey].updatedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  saveLiveState(s);
};

const staffNoticeForm = document.getElementById('staff-notice-form');
if (staffNoticeForm) {
  staffNoticeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const branchKey = document.getElementById('staff-branch').value;
    const notice = document.getElementById('staff-notice-text').value.trim();
    if (!notice) return;
    const s = getLiveState();
    s[branchKey].notice = notice;
    s[branchKey].updatedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    saveLiveState(s);
    document.getElementById('staff-notice-text').value = '';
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

// Appointment Form Handler with Live Status Check & Token Issue (contact.html)
const appointmentForm = document.getElementById('appointment-form');
const formStatus = document.getElementById('form-status');

if (appointmentForm && formStatus) {
  appointmentForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('patient-name').value.trim();
    const phoneInput = document.getElementById('patient-phone').value.trim();
    const visitType = document.getElementById('visit-type') ? document.getElementById('visit-type').value : 'Clinic Visit';
    const branchText = document.getElementById('branch').value;
    const branchKey = branchText.includes('Priyadarshini') ? 'branch1' : 'branch2';
    const phone = branchKey === 'branch1' ? '077140 66573' : '088178 32221';

    const s = getLiveState();
    const branchState = s[branchKey];

    if (branchState.status === 'closed') {
      formStatus.style.display = 'block';
      formStatus.innerHTML = `<strong>Notice for ${name}:</strong> <strong>${branchState.doctor}</strong> at <strong>${branchState.name}</strong> is currently marked <strong>"${branchState.statusText}"</strong>. Your request has been queued for the next open session. Please confirm by calling <a href="tel:${phone.replace(/\s+/g, '')}" style="text-decoration:underline;font-weight:700;">${phone}</a> before traveling.`;
      return;
    }

    branchState.lastIssuedToken += 1;
    const assignedToken = branchState.lastIssuedToken;
    branchState.updatedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    s.bookings.push({
      token: assignedToken,
      branch: branchKey,
      name,
      phone: phoneInput,
      type: visitType,
      time: 'Upcoming'
    });
    saveLiveState(s);

    const ahead = Math.max(0, assignedToken - branchState.currentToken);
    formStatus.style.display = 'block';
    formStatus.innerHTML = `
      <strong>Confirmed, ${name}!</strong> Your <strong>${visitType}</strong> at <strong>${branchState.name}</strong> is assigned <strong>Live Token #${assignedToken}</strong>.<br>
      Current Status: <strong>${branchState.statusText}</strong> (Now Serving #${branchState.currentToken}, ~${ahead * branchState.waitMins} min wait).<br>
      <a href="live-status.html" style="text-decoration:underline;font-weight:700;">Track your live turn here &rarr;</a>
    `;
    appointmentForm.reset();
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
