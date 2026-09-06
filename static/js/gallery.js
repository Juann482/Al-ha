/*
  Gestor de Galería Multimedia para Aléha
  Categorías: personajes | juegos | destacados | todos
*/

const API_URL = '/api/media';
const PER_PAGE = 40;

let page = 1;
let category = 'personajes';
let loading = false;
let hasMore = true;
let totalLoaded = 0;
let totalServer = 0;

const grid = document.getElementById('gallery-grid');
const sentinel = document.getElementById('gallery-sentinel');
const counterEl = document.getElementById('gallery-counter');
const descEl = document.getElementById('gallery-desc');

const descripciones = {
  personajes: 'Mostrando todos los personajes con sus retratos y puntajes.',
  juegos: 'Mostrando todos los juegos con sus portadas y calificaciones.',
  destacados: 'Mostrando fotos, poses y videos destacados de personajes.',
  todos: 'Mostrando toda la colección multimedia combinada.'
};

function actualizarEncabezado() {
  if (descEl && descripciones[category]) {
    descEl.textContent = descripciones[category];
  }
  if (counterEl) {
    if (loading && totalLoaded === 0) {
      counterEl.textContent = 'Cargando elementos...';
    } else {
      counterEl.textContent = `Mostrando ${totalLoaded} de ${totalServer}`;
    }
  }
}

function skeletonCard() {
  const div = document.createElement('div');
  div.className = 'g-skel';
  return div;
}

function showSkeletons(n) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < n; i++) frag.appendChild(skeletonCard());
  grid.appendChild(frag);
}

function clearSkeletons() {
  grid.querySelectorAll('.g-skel').forEach(s => s.remove());
}

const MEDAL_SVG = `<svg class="g-medal-icon" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="5"/><path d="M8.2 12.5L6 21.5l6-3.2 6 3.2-2.2-9" opacity="0.9"/></svg>`;

function renderItem(item) {
  const div = document.createElement('div');
  div.className = 'g-item';

  const isVideo = item.type === 'video';
  const mediaTag = isVideo
    ? `<video src="${item.thumbnail_url}" muted preload="metadata" playsinline></video><span class="g-play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>`
    : `<img loading="lazy" src="${item.thumbnail_url}" alt="${item.title || ''}" onerror="this.onerror=null;this.src='/imagenes/retratos/default.png';">`;

  // Juego al que pertenece o etiqueta
  const badgeHtml = item.badge
    ? `<span class="g-tag" title="${item.badge}">${item.badge}</span>`
    : '';

  // Puesto con icono de medalla sutil y pintado en hover
  const puestoNum = (item.puesto !== null && item.puesto !== undefined && item.puesto !== '') ? item.puesto : null;
  let puestoBadge = '';
  if (puestoNum !== null) {
    const num = Number(puestoNum);
    let rankClass = 'top-other';
    if (num === 1) rankClass = 'top-1';
    else if (num === 2) rankClass = 'top-2';
    else if (num === 3) rankClass = 'top-3';

    puestoBadge = `<span class="g-puesto-badge ${rankClass}">${MEDAL_SVG}<span>#${puestoNum}</span></span>`;
  }

  div.innerHTML = `
    ${mediaTag}
    ${puestoBadge}
    <div class="g-overlay">
      <div>
        ${badgeHtml}
        <div class="g-title">${item.title || ''}</div>
        <div class="g-sub">${item.subtitle || ''}</div>
      </div>
    </div>
  `;

  div.addEventListener('click', () => openLightbox(item.url, item.type));
  return div;
}

async function loadNextPage() {
  if (loading || !hasMore) return;
  loading = true;
  showSkeletons(8);
  actualizarEncabezado();

  try {
    const res = await fetch(`${API_URL}?page=${page}&per_page=${PER_PAGE}&category=${encodeURIComponent(category)}`);
    const data = await res.json();
    clearSkeletons();

    totalServer = data.total || 0;

    if (page === 1 && (!data.items || data.items.length === 0)) {
      totalLoaded = 0;
      grid.innerHTML = '<div class="g-empty">No se encontraron elementos en esta categoría.</div>';
      hasMore = false;
      actualizarEncabezado();
      return;
    }

    const frag = document.createDocumentFragment();
    (data.items || []).forEach(item => frag.appendChild(renderItem(item)));
    grid.appendChild(frag);

    totalLoaded += (data.items || []).length;
    hasMore = !!data.has_more;
    page += 1;
  } catch (err) {
    clearSkeletons();
    console.error('Error al cargar elementos de la galería:', err);
    if (page === 1) {
      grid.innerHTML = '<div class="g-empty">Ocurrió un error al conectar con el servidor.</div>';
    }
  } finally {
    loading = false;
    actualizarEncabezado();
  }
}

function resetAndLoad() {
  page = 1;
  hasMore = true;
  totalLoaded = 0;
  grid.innerHTML = '';
  loadNextPage();
}

// Scroll infinito
const observer = new IntersectionObserver(entries => {
  if (entries[0].isIntersecting) {
    loadNextPage();
  }
}, { rootMargin: '400px' });

if (sentinel) observer.observe(sentinel);

// Manejador del cambio de categoría (Personajes / Juegos / Destacados / Todos)
document.querySelectorAll('.chip-row').forEach(row => {
  row.addEventListener('chip-change', e => {
    category = e.detail;
    resetAndLoad();
  });
});

// Carga inicial por defecto con Personajes
resetAndLoad();
