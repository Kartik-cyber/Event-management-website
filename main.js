/* ═══════════════════════════════════════════════════════════
   EventX — Main Dashboard Logic  (main.js)
   Features: CRUD events, search, filter, sort, gallery,
             localStorage persistence, session management
════════════════════════════════════════════════════════════*/

'use strict';

// ─────────────────────────────────────────────
//  0. AUTH GUARD — redirect if not logged in
// ─────────────────────────────────────────────
const session = JSON.parse(localStorage.getItem('eventx_session') || 'null');
if (!session || !session.loggedIn) {
  window.location.replace('login.html');
}

// ─────────────────────────────────────────────
//  1. CONSTANTS & STATE
// ─────────────────────────────────────────────
const STORAGE_KEY  = 'eventx_events';
const CATEGORIES   = ['Music','Tech','Business','Art','Sports','Education','Food','Other'];
const EMOJI_MAP    = { Music:'🎵', Tech:'💻', Business:'💼', Art:'🎨', Sports:'⚽', Education:'📚', Food:'🍕', Other:'🎉' };

let events          = [];
let editingId       = null;
let activeCategory  = 'All';
let pendingDeleteId = null;

// ─────────────────────────────────────────────
//  2. DOM REFS
// ─────────────────────────────────────────────
const eventsGrid       = document.getElementById('eventsGrid');
const galleryGrid      = document.getElementById('galleryGrid');
const searchInput      = document.getElementById('searchInput');
const sortSelect       = document.getElementById('sortSelect');
const filterPills      = document.getElementById('filterPills');
const statsTotal       = document.getElementById('statsTotal');
const statsUpcoming    = document.getElementById('statsUpcoming');
const statsPast        = document.getElementById('statsPast');
const userNameEl       = document.getElementById('userName');

// Modal
const modalOverlay     = document.getElementById('modalOverlay');
const modalTitle       = document.getElementById('modalTitle');
const eventForm        = document.getElementById('eventForm');
const imgPreviewWrap   = document.getElementById('imgPreviewWrap');
const imgInput         = document.getElementById('eventImage');
const imgPreview       = document.getElementById('imgPreview');

// Confirm dialog
const confirmOverlay   = document.getElementById('confirmOverlay');
const confirmYesBtn    = document.getElementById('confirmYes');
const confirmNoBtn     = document.getElementById('confirmNo');

// Lightbox
const lightbox         = document.getElementById('lightbox');
const lightboxImg      = document.getElementById('lightboxImg');

// ─────────────────────────────────────────────
//  3. TOAST NOTIFICATIONS
// ─────────────────────────────────────────────
function toast(msg, type = 'success') {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  const icon = type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️';
  el.innerHTML = `<span>${icon}</span><span>${msg}</span>`;
  container.appendChild(el);
  setTimeout(() => {
    el.classList.add('removing');
    el.addEventListener('animationend', () => el.remove());
  }, 3500);
}

// ─────────────────────────────────────────────
//  4. LOCAL STORAGE HELPERS
// ─────────────────────────────────────────────
function loadEvents() {
  try {
    events = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    events = [];
  }
}

function saveEvents() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
}

// ─────────────────────────────────────────────
//  5. SAMPLE SEED DATA (shown on first visit)
// ─────────────────────────────────────────────
const SEED_EVENTS = [
  {
    id: 'seed-1',
    title: 'Neon Music Festival',
    date: getFutureDate(7),
    time: '18:00',
    location: 'MG Road Arena, Bhopal',
    category: 'Music',
    description: 'An electrifying night of live music, DJs, and laser shows. Experience music like never before under the stars.',
    image: 'https://images.unsplash.com/photo-1506157786151-b8491531f063?w=600&q=80',
    createdAt: new Date().toISOString()
  },
  {
    id: 'seed-2',
    title: 'TechConnect 2026',
    date: getFutureDate(14),
    time: '09:00',
    location: 'Innovation Hub, Indore',
    category: 'Tech',
    description: 'Connect with top developers, AI researchers, and startup founders. Workshops, talks, and networking sessions throughout the day.',
    image: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=600&q=80',
    createdAt: new Date().toISOString()
  },
  {
    id: 'seed-3',
    title: 'Business Summit 2026',
    date: getFutureDate(21),
    time: '10:00',
    location: 'Grand Hyatt, Bhopal',
    category: 'Business',
    description: 'Premier networking event bringing together entrepreneurs, investors, and business leaders from across Central India.',
    image: 'https://images.unsplash.com/photo-1503428593586-e225b39bddfe?w=600&q=80',
    createdAt: new Date().toISOString()
  },
  {
    id: 'seed-4',
    title: 'Art & Culture Expo',
    date: getFutureDate(5),
    time: '11:00',
    location: 'State Museum, Bhopal',
    category: 'Art',
    description: 'Celebrate creativity and heritage with exhibitions from 50+ local and national artists. Interactive workshops included.',
    image: 'https://images.unsplash.com/photo-1460661419201-fd4cecdf8a8b?w=600&q=80',
    createdAt: new Date().toISOString()
  }
];

function getFutureDate(daysAhead) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().split('T')[0];
}

// ─────────────────────────────────────────────
//  6. RENDER HELPERS
// ─────────────────────────────────────────────
function categoryClass(cat) {
  return 'cat-' + (cat || 'other').toLowerCase();
}

function formatDate(dateStr) {
  if (!dateStr) return 'TBA';
  try {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
  } catch { return dateStr; }
}

function isUpcoming(dateStr) {
  if (!dateStr) return false;
  return new Date(dateStr + 'T23:59:59') >= new Date();
}

function updateStats() {
  const upcoming = events.filter(e => isUpcoming(e.date)).length;
  statsTotal.textContent    = events.length;
  statsUpcoming.textContent = upcoming;
  statsPast.textContent     = events.length - upcoming;
}

// ─────────────────────────────────────────────
//  7. RENDER EVENTS GRID
// ─────────────────────────────────────────────
function getFilteredEvents() {
  const query = (searchInput.value || '').toLowerCase().trim();
  const sort  = sortSelect.value;

  let list = events.filter(ev => {
    const matchCat  = activeCategory === 'All' || ev.category === activeCategory;
    const matchQ    = !query ||
      (ev.title      || '').toLowerCase().includes(query) ||
      (ev.location   || '').toLowerCase().includes(query) ||
      (ev.category   || '').toLowerCase().includes(query) ||
      (ev.description|| '').toLowerCase().includes(query);
    return matchCat && matchQ;
  });

  list.sort((a, b) => {
    if (sort === 'date-asc')    return new Date(a.date) - new Date(b.date);
    if (sort === 'date-desc')   return new Date(b.date) - new Date(a.date);
    if (sort === 'title-asc')   return a.title.localeCompare(b.title);
    if (sort === 'title-desc')  return b.title.localeCompare(a.title);
    if (sort === 'newest')      return new Date(b.createdAt) - new Date(a.createdAt);
    return 0;
  });

  return list;
}

function renderEvents() {
  const list = getFilteredEvents();
  updateStats();

  eventsGrid.innerHTML = '';

  if (list.length === 0) {
    eventsGrid.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🗓️</div>
        <h3>${events.length === 0 ? 'No Events Yet' : 'No Matching Events'}</h3>
        <p>${events.length === 0
          ? 'Click <strong>+ Create Event</strong> to add your first event!'
          : 'Try adjusting your search or filters.'}</p>
      </div>`;
    return;
  }

  list.forEach((ev, i) => {
    const upcoming = isUpcoming(ev.date);
    const card = document.createElement('div');
    card.className = 'event-card';
    card.style.animationDelay = `${i * 0.06}s`;

    const imageHTML = ev.image
      ? `<img class="event-card-img" src="${ev.image}" alt="${ev.title}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
         <div class="event-card-img-placeholder" style="display:none">${EMOJI_MAP[ev.category] || '🎉'}</div>`
      : `<div class="event-card-img-placeholder">${EMOJI_MAP[ev.category] || '🎉'}</div>`;

    card.innerHTML = `
      ${imageHTML}
      <div class="event-card-body">
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <span class="event-category-badge ${categoryClass(ev.category)}">${ev.category || 'Other'}</span>
          <span class="upcoming-badge ${upcoming ? '' : 'past'}">
            ${upcoming ? '⏳ Upcoming' : '✓ Past'}
          </span>
        </div>
        <div class="event-title">${ev.title}</div>
        <div class="event-meta">
          <span class="event-meta-item"><i class="fas fa-calendar"></i>${formatDate(ev.date)}</span>
          ${ev.time ? `<span class="event-meta-item"><i class="fas fa-clock"></i>${formatTime(ev.time)}</span>` : ''}
          ${ev.location ? `<span class="event-meta-item"><i class="fas fa-map-marker-alt"></i>${ev.location}</span>` : ''}
        </div>
        ${ev.description ? `<p class="event-desc">${ev.description}</p>` : ''}
      </div>
      <div class="event-card-footer">
        <button class="btn-icon btn-edit"   onclick="openEditModal('${ev.id}')" title="Edit"><i class="fas fa-pen"></i></button>
        <button class="btn-icon btn-delete" onclick="confirmDelete('${ev.id}')" title="Delete"><i class="fas fa-trash"></i></button>
      </div>`;
    eventsGrid.appendChild(card);
  });
}

function formatTime(timeStr) {
  if (!timeStr) return '';
  try {
    const [h, m] = timeStr.split(':');
    const hour = parseInt(h);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour % 12 || 12;
    return `${hour12}:${m} ${ampm}`;
  } catch { return timeStr; }
}

// ─────────────────────────────────────────────
//  8. RENDER GALLERY
// ─────────────────────────────────────────────
function renderGallery() {
  const withImages = events.filter(e => e.image);
  galleryGrid.innerHTML = '';

  if (withImages.length === 0) {
    galleryGrid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <div class="empty-icon">🖼️</div>
        <h3>Gallery is Empty</h3>
        <p>Add event images when creating events — they'll appear here.</p>
      </div>`;
    return;
  }

  withImages.forEach((ev, i) => {
    const item = document.createElement('div');
    item.className = 'gallery-item';
    item.style.animationDelay = `${i * 0.05}s`;
    item.innerHTML = `
      <img src="${ev.image}" alt="${ev.title}" onerror="this.parentElement.style.display='none'">
      <div class="gallery-item-overlay">
        <span class="gallery-item-label">${ev.title}</span>
      </div>`;
    item.addEventListener('click', () => openLightbox(ev.image, ev.title));
    galleryGrid.appendChild(item);
  });
}

// ─────────────────────────────────────────────
//  9. FILTER PILLS
// ─────────────────────────────────────────────
function buildFilterPills() {
  filterPills.innerHTML = '';
  ['All', ...CATEGORIES].forEach(cat => {
    const pill = document.createElement('button');
    pill.className = 'pill' + (cat === activeCategory ? ' active' : '');
    pill.textContent = cat === 'All' ? '✨ All' : `${EMOJI_MAP[cat] || ''} ${cat}`;
    pill.addEventListener('click', () => {
      activeCategory = cat;
      buildFilterPills();
      renderEvents();
    });
    filterPills.appendChild(pill);
  });
}

// ─────────────────────────────────────────────
//  10. CREATE / EDIT MODAL
// ─────────────────────────────────────────────
function openCreateModal() {
  editingId = null;
  modalTitle.textContent = '✨ Create New Event';
  eventForm.reset();
  clearImgPreview();
  openModal();
}

function openEditModal(id) {
  editingId = id;
  const ev  = events.find(e => e.id === id);
  if (!ev) return;

  modalTitle.textContent = '✏️ Edit Event';
  document.getElementById('eventTitle').value       = ev.title || '';
  document.getElementById('eventDate').value        = ev.date  || '';
  document.getElementById('eventTime').value        = ev.time  || '';
  document.getElementById('eventLocation').value   = ev.location || '';
  document.getElementById('eventCategory').value   = ev.category || 'Other';
  document.getElementById('eventDesc').value        = ev.description || '';
  document.getElementById('eventImageUrl').value   = ev.image && !ev.image.startsWith('data:') ? ev.image : '';

  // Show preview
  if (ev.image) {
    imgPreviewWrap.innerHTML = `<img src="${ev.image}" alt="preview">`;
  } else {
    clearImgPreview();
  }

  openModal();
}

function openModal() {
  modalOverlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  modalOverlay.classList.remove('open');
  document.body.style.overflow = '';
  editingId = null;
  clearImgPreview();
}

function clearImgPreview() {
  imgPreviewWrap.innerHTML = `
    <span style="display:flex;flex-direction:column;align-items:center;gap:6px;color:#555;">
      <i class="fas fa-image" style="font-size:28px"></i>
      Click to upload image or use URL below
    </span>`;
}

// Image file upload
imgPreviewWrap.addEventListener('click', () => imgInput.click());
imgInput.addEventListener('change', function () {
  const file = this.files[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) { toast('Please select an image file.', 'error'); return; }
  if (file.size > 3 * 1024 * 1024) { toast('Image must be under 3 MB.', 'error'); return; }
  const reader = new FileReader();
  reader.onload = e => {
    imgPreviewWrap.innerHTML = `<img src="${e.target.result}" alt="preview">`;
  };
  reader.readAsDataURL(file);
});

// URL input live preview
document.getElementById('eventImageUrl').addEventListener('input', function () {
  const url = this.value.trim();
  if (url) {
    imgPreviewWrap.innerHTML = `<img src="${url}" alt="preview" onerror="clearImgPreview()">`;
  } else if (!imgInput.files[0]) {
    clearImgPreview();
  }
});

// ─────────────────────────────────────────────
//  11. FORM SUBMIT (Create / Update)
// ─────────────────────────────────────────────
eventForm.addEventListener('submit', async function (e) {
  e.preventDefault();

  const title     = document.getElementById('eventTitle').value.trim();
  const date      = document.getElementById('eventDate').value;
  const time      = document.getElementById('eventTime').value;
  const location  = document.getElementById('eventLocation').value.trim();
  const category  = document.getElementById('eventCategory').value;
  const desc      = document.getElementById('eventDesc').value.trim();
  const imageUrl  = document.getElementById('eventImageUrl').value.trim();

  // Validation
  if (!title) { toast('Event title is required.', 'error'); return; }
  if (!date)  { toast('Event date is required.', 'error'); return; }

  // Resolve image
  let imageData = '';
  if (imgInput.files[0]) {
    imageData = await fileToBase64(imgInput.files[0]);
  } else if (imageUrl) {
    imageData = imageUrl;
  } else if (editingId) {
    // Keep existing image
    const existing = events.find(e => e.id === editingId);
    if (existing) imageData = existing.image || '';
  }

  if (editingId) {
    // UPDATE
    const idx = events.findIndex(e => e.id === editingId);
    if (idx > -1) {
      events[idx] = { ...events[idx], title, date, time, location, category, description: desc, image: imageData };
      saveEvents();
      toast('Event updated successfully! 🎉');
    }
  } else {
    // CREATE
    const newEv = {
      id         : 'ev-' + Date.now(),
      title, date, time, location, category,
      description: desc,
      image      : imageData,
      createdAt  : new Date().toISOString()
    };
    events.unshift(newEv);
    saveEvents();
    toast('Event created successfully! 🎉');
  }

  closeModal();
  renderEvents();
  renderGallery();
}); 

function fileToBase64(file) {
  return new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onload  = e => res(e.target.result);
    reader.onerror = rej;
    reader.readAsDataURL(file);
  });
}

// ─────────────────────────────────────────────
//  12. DELETE (with confirm dialog)
// ─────────────────────────────────────────────
function confirmDelete(id) {
  pendingDeleteId = id;
  confirmOverlay.classList.add('open');
}

confirmYesBtn.addEventListener('click', () => {
  if (!pendingDeleteId) return;
  const title = events.find(e => e.id === pendingDeleteId)?.title || 'Event';
  events = events.filter(e => e.id !== pendingDeleteId);
  saveEvents();
  renderEvents();
  renderGallery();
  toast(`"${title}" deleted.`, 'info');
  confirmOverlay.classList.remove('open');
  pendingDeleteId = null;
});

confirmNoBtn.addEventListener('click', () => {
  confirmOverlay.classList.remove('open');
  pendingDeleteId = null;
});

// ─────────────────────────────────────────────
//  13. LIGHTBOX
// ─────────────────────────────────────────────
function openLightbox(src, alt) {
  lightboxImg.src = src;
  lightboxImg.alt = alt || '';
  lightbox.classList.add('open');
  document.body.style.overflow = 'hidden';
}

document.getElementById('lightboxClose').addEventListener('click', () => {
  lightbox.classList.remove('open');
  document.body.style.overflow = '';
});
lightbox.addEventListener('click', e => {
  if (e.target === lightbox) {
    lightbox.classList.remove('open');
    document.body.style.overflow = '';
  }
});

// ─────────────────────────────────────────────
//  14. LOGOUT
// ─────────────────────────────────────────────
document.getElementById('logoutBtn').addEventListener('click', () => {
  localStorage.removeItem('eventx_session');
  toast('Logged out. See you soon! 👋', 'info');
  setTimeout(() => window.location.replace('login.html'), 1200);
});

// ─────────────────────────────────────────────
//  15. NAVBAR — HAMBURGER
// ─────────────────────────────────────────────
const hamburger = document.getElementById('hamburger');
const mobileNav = document.getElementById('mobileNav');

hamburger.addEventListener('click', () => {
  mobileNav.classList.toggle('open');
});

// ─────────────────────────────────────────────
//  16. CLOSE MODAL ON BACKDROP
// ─────────────────────────────────────────────
modalOverlay.addEventListener('click', e => {
  if (e.target === modalOverlay) closeModal();
});
document.getElementById('modalClose').addEventListener('click', closeModal);
document.getElementById('cancelBtn').addEventListener('click', closeModal);

// ─────────────────────────────────────────────
//  17. SEARCH & SORT — debounced
// ─────────────────────────────────────────────
let searchTimer;
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(renderEvents, 250);
});
sortSelect.addEventListener('change', renderEvents);

// ─────────────────────────────────────────────
//  18. KEYBOARD SHORTCUTS
// ─────────────────────────────────────────────
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeModal();
    confirmOverlay.classList.remove('open');
    lightbox.classList.remove('open');
    document.body.style.overflow = '';
  }
  // Ctrl/Cmd + N = create event
  if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
    e.preventDefault();
    openCreateModal();
  }
});

// ─────────────────────────────────────────────
//  19. CONTACT FORM
// ─────────────────────────────────────────────
const contactForm = document.getElementById('contactForm');
if (contactForm) {
  contactForm.addEventListener('submit', e => {
    e.preventDefault();
    toast('Message sent! We\'ll get back to you soon. 📩');
    contactForm.reset();
  });
}

// ─────────────────────────────────────────────
//  20. INIT
// ─────────────────────────────────────────────
function init() {
  // Set username in navbar
  if (session && session.name) {
    userNameEl.textContent = `👋 ${session.name}`;
  }

  // Load events
  loadEvents();

  // Seed on first visit
  if (events.length === 0) {
    events = SEED_EVENTS;
    saveEvents();
  }

  // Build UI
  buildFilterPills();
  renderEvents();
  renderGallery();
}

init();
