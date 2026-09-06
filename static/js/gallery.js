/*
  Gestor de Galería Multimedia para Aléha
  Categorías: personajes | juegos | destacados | todos
*/

const API_URL = '/api/media';
const PER_PAGE = 40;

let page = 1;
const urlParams = new URLSearchParams(window.location.search);
let category = urlParams.get('category') || 'personajes';
let searchQuery = (urlParams.get('q') || '').trim();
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

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, m => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[m]);
}

function actualizarEncabezado() {
  if (descEl) {
    if (searchQuery) {
      descEl.innerHTML = `Resultados para «<strong>${escapeHtml(searchQuery)}</strong>» en categoría <em>${category}</em>.`;
    } else if (descripciones[category]) {
      descEl.textContent = descripciones[category];
    }
  }
  if (counterEl) {
    if (loading && totalLoaded === 0) {
      counterEl.textContent = searchQuery ? 'Buscando...' : 'Cargando elementos...';
    } else {
      counterEl.textContent = searchQuery
        ? `Encontrados ${totalServer} (mostrando ${totalLoaded})`
        : `Mostrando ${totalLoaded} de ${totalServer}`;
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
  const isJuego = item.category === 'juegos';
  div.className = `g-item ${isJuego ? 'is-juego' : ''}`;

  const isVideo = item.type === 'video';
  const mediaTag = isVideo
    ? `<video src="${item.thumbnail_url}" muted preload="metadata" playsinline></video><span class="g-play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>`
    : `<img loading="lazy" src="${item.thumbnail_url}" alt="${item.title || ''}" onerror="this.onerror=null;this.src='/imagenes/retratos/default.png';">`;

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

  if (isJuego) {
    // Vista dedicada para juegos (Landscape 16:9 sin recortes + datos visibles)
    const calif = (item.calificacion !== null && item.calificacion !== undefined) ? Number(item.calificacion).toFixed(1) : null;
    const ratingBadge = calif ? `
      <div class="g-rating-badge">
        <svg viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
        <span>${calif}</span>
      </div>
    ` : '';

    const puntosVal = item.puntos || '-';

    div.innerHTML = `
      <div class="g-media-wrap">
        ${mediaTag}
        ${puestoBadge}
        ${ratingBadge}
      </div>
      <div class="g-game-info">
        <h4 class="g-game-title" title="${item.title || ''}">${item.title || 'Sin título'}</h4>
        <div class="g-game-meta">
          <span class="g-game-score">
            Calificación: <strong>${calif ? calif + '/5' : '-'}</strong>
          </span>
          <span class="g-game-puntos">
            <strong>${puntosVal}</strong> pts
          </span>
        </div>
      </div>
    `;
  } else {
    // Vista estándar para personajes y destacados
    const badgeHtml = item.badge
      ? `<span class="g-tag" title="${item.badge}">${item.badge}</span>`
      : '';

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
  }

  div.addEventListener('click', () => openLightbox(item.url, item.type));
  return div;
}

async function loadNextPage() {
  if (loading || !hasMore) return;
  loading = true;
  showSkeletons(8);
  actualizarEncabezado();

  try {
    const qParam = searchQuery ? `&q=${encodeURIComponent(searchQuery)}` : '';
    const res = await fetch(`${API_URL}?page=${page}&per_page=${PER_PAGE}&category=${encodeURIComponent(category)}${qParam}`);
    const data = await res.json();
    clearSkeletons();

    totalServer = data.total || 0;

    if (page === 1 && (!data.items || data.items.length === 0)) {
      totalLoaded = 0;
      if (searchQuery) {
        grid.innerHTML = `
          <div class="g-empty" style="grid-column: 1 / -1; padding: 50px 20px;">
            <p style="font-size:14px; margin-bottom:14px;">No se encontraron resultados para «<strong>${escapeHtml(searchQuery)}</strong>» en ${category}.</p>
            <button class="btn btn-ghost" onclick="limpiarBusqueda()">Limpiar búsqueda</button>
          </div>
        `;
      } else {
        grid.innerHTML = '<div class="g-empty" style="grid-column: 1 / -1;">No se encontraron elementos en esta categoría.</div>';
      }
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
      grid.innerHTML = '<div class="g-empty" style="grid-column: 1 / -1;">Ocurrió un error al conectar con el servidor.</div>';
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
  if (grid) {
    grid.classList.toggle('mode-juegos', category === 'juegos');
    grid.classList.toggle('mode-destacados', category === 'destacados');
  }
  loadNextPage();
}

// Scroll infinito
const observer = new IntersectionObserver(entries => {
  if (entries[0].isIntersecting) {
    loadNextPage();
  }
}, { rootMargin: '400px' });

if (sentinel) observer.observe(sentinel);

// Sincronizar estado visual de los botones de categoría inicial
document.querySelectorAll('.chip-row .chip').forEach(c => {
  c.classList.toggle('on', c.dataset.value === category);
});

// Manejador del cambio de categoría (Personajes / Juegos / Destacados / Todos)
document.querySelectorAll('.chip-row').forEach(row => {
  row.addEventListener('chip-change', e => {
    category = e.detail;
    resetAndLoad();
  });
});

// -----------------------------------------------------------------------------
// Control del Buscador en Vivo
// -----------------------------------------------------------------------------
const searchInput = document.getElementById('gallery-search');
const searchClear = document.getElementById('gallery-search-clear');
let debounceTimer = null;

function limpiarBusqueda() {
  if (searchInput) searchInput.value = '';
  if (searchClear) searchClear.style.display = 'none';
  searchQuery = '';
  resetAndLoad();
}

window.limpiarBusqueda = limpiarBusqueda;

if (searchInput) {
  if (searchQuery) {
    searchInput.value = searchQuery;
    if (searchClear) searchClear.style.display = 'flex';
  }

  searchInput.addEventListener('input', e => {
    const val = e.target.value;
    if (searchClear) {
      searchClear.style.display = val.trim() ? 'flex' : 'none';
    }
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      searchQuery = val.trim();
      resetAndLoad();
    }, 280);
  });

  searchInput.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      limpiarBusqueda();
    }
  });
}

if (searchClear) {
  searchClear.addEventListener('click', () => {
    limpiarBusqueda();
    if (searchInput) searchInput.focus();
  });
}

// Carga inicial
resetAndLoad();
