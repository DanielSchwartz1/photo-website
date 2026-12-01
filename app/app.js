function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

function buildPhoto(file, caption) {
  const alt = caption && caption.headline ? escapeHtml(caption.headline) : '';
  let captionHtml = '';
  if (caption && (caption.headline || caption.location)) {
    const headline = caption.headline
      ? `<span class="headline">${escapeHtml(caption.headline)}</span>`
      : '';
    const location = caption.location
      ? `<span class="location">${escapeHtml(caption.location)}</span>`
      : '';
    captionHtml = `<div class="photo-caption">${headline}${location}</div>`;
  }
  return `<div class="photo"><div class="photo-inner"><img src="images/${file}" loading="lazy" alt="${alt}">${captionHtml}</div></div>`;
}

async function initCarousel() {
  const gallery = document.getElementById('gallery');
  const template = document.getElementById('gallery-template');
  if (!gallery || !template) return; // not on the main page

  let files = [];
  try {
    const res = await fetch('images/images.json', { cache: 'no-store' });
    if (res.ok) files = await res.json();
  } catch (err) {
    files = [];
  }

  if (!Array.isArray(files) || files.length === 0) {
    template.innerHTML = '<p class="empty-state">No photos yet — drop images into <code>app/images/</code> and rebuild.</p>';
    return;
  }

  // Optional, hand-maintained: images/captions.json — { "file.jpg": { "headline": "...", "location": "..." } }
  let captions = {};
  try {
    const res = await fetch('images/captions.json', { cache: 'no-store' });
    if (res.ok) captions = await res.json();
  } catch (err) {
    captions = {};
  }

  template.innerHTML = files.map((f) => buildPhoto(f, captions[f])).join('');

  const before = template.cloneNode(true);
  const after = template.cloneNode(true);
  before.removeAttribute('id');
  after.removeAttribute('id');
  gallery.insertBefore(before, template);
  gallery.appendChild(after);

  // Remap vertical wheel/trackpad input to horizontal scroll, since a
  // mouse wheel naturally produces deltaY, not deltaX.
  gallery.addEventListener(
    'wheel',
    (event) => {
      if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
        event.preventDefault();
        gallery.scrollLeft += event.deltaY;
      }
    },
    { passive: false }
  );

  requestAnimationFrame(() => {
    gallery.scrollLeft = template.offsetWidth;

    let ticking = false;
    gallery.addEventListener(
      'scroll',
      () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          const setWidth = template.offsetWidth;
          const max = gallery.scrollWidth - gallery.clientWidth;
          if (gallery.scrollLeft <= 0) {
            gallery.scrollLeft += setWidth;
          } else if (gallery.scrollLeft >= max) {
            gallery.scrollLeft -= setWidth;
          }
          ticking = false;
        });
      },
      { passive: true }
    );
  });
}

async function initArchive() {
  const grid = document.getElementById('archive-grid');
  if (!grid) return;

  let files = [];
  try {
    const res = await fetch('archive/images.json', { cache: 'no-store' });
    if (res.ok) files = await res.json();
  } catch (err) {
    files = [];
  }

  if (!Array.isArray(files) || files.length === 0) {
    // No archive photos: hide the whole section (heading included) so
    // visitors never see an empty "from the archive" block.
    const section = grid.closest('.archive-section');
    if (section) section.hidden = true;
    return;
  }

  grid.innerHTML = files
    .map((f) => `<div class="archive-photo"><img src="archive/${f}" loading="lazy" alt=""></div>`)
    .join('');
}

// Deter casual right-click / drag "save image" — not a real download block,
// just removes the obvious path (dev tools / view-source still work).
document.addEventListener('contextmenu', (event) => {
  if (event.target.tagName === 'IMG') event.preventDefault();
});
document.addEventListener('dragstart', (event) => {
  if (event.target.tagName === 'IMG') event.preventDefault();
});

document.addEventListener('DOMContentLoaded', () => {
  initCarousel();
  initArchive();
});
