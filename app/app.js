// All markup is built with DOM methods (createElement / textContent /
// setAttribute) — never innerHTML — so file names and caption text are
// always treated as plain text, never as HTML (no XSS possible).
function el(tag, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

function buildImg(folder, file, alt) {
  const img = el('img');
  img.src = `${folder}/${encodeURIComponent(file)}`;
  img.loading = 'lazy';
  img.decoding = 'async'; // decode off the main thread — smoother scrolling
  img.alt = alt || '';
  return img;
}

// Carousel photo with two sizes: the browser picks images/m/ (1200px) on
// phones and the full 2400px on desktops. `sizes` approximates how wide a
// (3:2 landscape) photo is drawn: ~96vw on phones; on desktop 58vh tall
// x 1.5 x 1.35 hover zoom ≈ 120vh.
function buildCarouselImg(file, alt) {
  const img = buildImg('images', file, alt);
  const name = encodeURIComponent(file);
  img.sizes = '(max-width: 640px) 96vw, 120vh';
  img.srcset = `images/m/${name} 1200w, images/${name} 2400w`;
  // No phone copy (e.g. local preview without a build): drop srcset so the
  // browser loads the full-size `src` instead of showing a broken image.
  img.addEventListener('error', () => img.removeAttribute('srcset'), { once: true });
  return img;
}

// Above this caption-area brightness (0 = black, 1 = white, measured at
// build time into images/tones.json), white text becomes hard to read.
const BRIGHT_THRESHOLD = 0.6;

// Dark caption text? A manual "text": "dark" | "light" in captions.json
// always wins; otherwise use the measured brightness. Default: light text.
function wantsDarkText(caption, tone) {
  if (caption && caption.text === 'dark') return true;
  if (caption && caption.text === 'light') return false;
  return typeof tone === 'number' && tone > BRIGHT_THRESHOLD;
}

function buildPhoto(file, caption, tone) {
  const photo = el('div', 'photo');
  const inner = el('div', 'photo-inner');
  inner.appendChild(buildCarouselImg(file, caption && caption.headline));

  if (caption && (caption.headline || caption.location)) {
    const box = el('div', 'photo-caption');
    if (wantsDarkText(caption, tone)) box.classList.add('dark-text');
    if (caption.headline) {
      const headline = el('span', 'headline');
      headline.textContent = caption.headline;
      box.appendChild(headline);
    }
    if (caption.location) {
      const location = el('span', 'location');
      location.textContent = caption.location;
      box.appendChild(location);
    }
    inner.appendChild(box);
  }

  photo.appendChild(inner);
  return photo;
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

  // No photos: leave the carousel empty rather than show a message.
  if (!Array.isArray(files) || files.length === 0) return;

  // Optional, hand-maintained: images/captions.json —
  // { "file.jpg": { "headline": "...", "location": "...", "text": "dark" } }
  // ("text" is an optional override of the automatic caption colour)
  let captions = {};
  try {
    const res = await fetch('images/captions.json', { cache: 'no-store' });
    if (res.ok) captions = await res.json();
  } catch (err) {
    captions = {};
  }

  // Generated at build time by the Dockerfile; missing locally = white text.
  let tones = {};
  try {
    const res = await fetch('images/tones.json', { cache: 'no-store' });
    if (res.ok) tones = await res.json();
  } catch (err) {
    tones = {};
  }

  template.replaceChildren(...files.map((f) => buildPhoto(f, captions[f], tones[f])));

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

  grid.replaceChildren(
    ...files.map((f) => {
      const item = el('div', 'archive-photo');
      item.appendChild(buildImg('archive', f, ''));
      return item;
    })
  );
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
