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

// Appointment Form Handler (contact.html)
const appointmentForm = document.getElementById('appointment-form');
const formStatus = document.getElementById('form-status');

if (appointmentForm && formStatus) {
  appointmentForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('patient-name').value.trim();
    const visitType = document.getElementById('visit-type') ? document.getElementById('visit-type').value : 'Clinic Visit';
    const branch = document.getElementById('branch').value;
    const phone = branch.includes('Priyadarshini') ? '077140 66573' : '088178 32221';
    formStatus.style.display = 'block';
    formStatus.innerHTML = `<strong>Thank you, ${name}.</strong> Your <strong>${visitType}</strong> request for <strong>${branch}</strong> has been recorded. For immediate confirmation, please call <a href="tel:${phone.replace(/\s+/g, '')}" style="text-decoration:underline;font-weight:700;">${phone}</a>.`;
    appointmentForm.reset();
  });
}
