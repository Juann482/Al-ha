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
  div.dataset.type = isVideo ? 'video' : 'image';
  const audioBtnHtml = isVideo
    ? `<button class="g-audio-btn" type="button" title="Activar/Silenciar sonido" aria-label="Audio"><i class="fa-solid fa-volume-xmark"></i></button>`
    : '';
  const mediaTag = isVideo
    ? `<video src="${item.thumbnail_url}" muted preload="none" playsinline></video><span class="g-play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>${audioBtnHtml}`
    : `<img loading="lazy" src="${item.thumbnail_url}" alt="${item.title || ''}" onerror="this.onerror=null;this.src='/imagenes/retratos/default.png';">`;

  // Puesto y clasificación según puntaje (>=80 oro, >=60 plata, >=40 bronce)
  const puestoNum = (item.puesto !== null && item.puesto !== undefined && item.puesto !== '') ? item.puesto : null;
  let rankClass = 'top-other';

  // Obtener puntos numéricos
  let pts = null;
  if (item.puntos !== undefined && item.puntos !== null && item.puntos !== '' && item.puntos !== '-') {
    const parsed = parseFloat(item.puntos);
    if (!isNaN(parsed)) pts = parsed;
  }
  if (pts === null && item.subtitle) {
    const m = item.subtitle.match(/Puntos:\s*([\d.]+)/i);
    if (m) {
      const parsed = parseFloat(m[1]);
      if (!isNaN(parsed)) pts = parsed;
    }
  }

  // Regla de medallas:
  // >= 80 puntos: Dorada (top-1)
  // >= 60 puntos: Plata (top-2)
  // >= 40 puntos: Bronce (top-3)
  if (pts !== null) {
    if (pts >= 80) rankClass = 'top-1';
    else if (pts >= 60) rankClass = 'top-2';
    else if (pts >= 40) rankClass = 'top-3';
    else rankClass = 'top-other';
  } else if (puestoNum !== null) {
    const num = Number(puestoNum);
    if (num === 1) rankClass = 'top-1';
    else if (num === 2) rankClass = 'top-2';
    else if (num === 3) rankClass = 'top-3';
  }

  let puestoBadge = '';
  if (puestoNum !== null) {
    const titleTooltip = pts !== null ? `Puesto #${puestoNum} · ${pts} pts` : `Puesto #${puestoNum}`;
    puestoBadge = `<span class="g-puesto-badge ${rankClass}" title="${titleTooltip}">${MEDAL_SVG}<span>#${puestoNum}</span></span>`;
  }

  div.className = `g-item ${isJuego ? 'is-juego' : ''} ${rankClass}`;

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
    const hasEmail = item.correo && item.correo !== 'Sin correo' && item.correo.trim() !== '';
    const emailVal = hasEmail ? item.correo.trim() : 'Sin correo';
    const cantPersonajes = (item.cant_personajes !== undefined && item.cant_personajes !== null) ? Number(item.cant_personajes) : 0;
    const topPersonajeName = item.top_personaje || '';
    const topPersonajePts = item.top_puntos && item.top_puntos !== '-' ? `${item.top_puntos} pts` : '';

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
        <div class="g-game-extra">
          <div class="g-game-info-line ${!hasEmail ? 'is-muted' : ''}" title="${hasEmail ? 'Correo: ' + escapeHtml(emailVal) : 'Sin correo asignado'}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect width="20" height="16" x="2" y="4" rx="2"/>
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
            </svg>
            <span class="g-game-email-val">${escapeHtml(emailVal)}</span>
          </div>
          <div class="g-game-stats-row">
            <span class="g-game-pill" title="Total de personajes: ${cantPersonajes}">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
                <path d="M22 21v-2a4 4 0 0 0-3-3.87"/>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
              </svg>
              <strong>${cantPersonajes}</strong> ${cantPersonajes === 1 ? 'personaje' : 'personajes'}
            </span>
            ${topPersonajeName ? `
              <span class="g-game-pill top-char-pill" title="Mejor personaje: ${escapeHtml(topPersonajeName)}${topPersonajePts ? ' (' + topPersonajePts + ')' : ''}">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                </svg>
                <span>Top: <strong>${escapeHtml(topPersonajeName)}</strong> ${topPersonajePts ? '<small>(' + topPersonajePts + ')</small>' : ''}</span>
              </span>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  } else {
    // Vista estándar para personajes y destacados
    const badgeHtml = item.badge
      ? `<span class="g-tag ${rankClass}" title="${item.badge}">${item.badge}</span>`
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

  div.addEventListener('click', () => openLightbox(item.url, item.type, item));

  // Vista previa automática y control de audio al pasar el cursor (Hover Preview)
  if (isVideo) {
    const vid = div.querySelector('video');
    const audioBtn = div.querySelector('.g-audio-btn');
    if (vid) {
      if (audioBtn) {
        audioBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          vid.muted = !vid.muted;
          if (!vid.muted) {
            audioBtn.classList.add('is-unmuted');
            audioBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
          } else {
            audioBtn.classList.remove('is-unmuted');
            audioBtn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
          }
        });
      }
      let hoverTimer = null;
      div.addEventListener('mouseenter', () => {
        clearTimeout(hoverTimer);
        // Debounce de 120ms: si el usuario solo pasa el cursor de largo no descarga nada
        hoverTimer = setTimeout(() => {
          vid.loop = true;
          const p = vid.play();
          if (p !== undefined) p.catch(() => {});
        }, 120);
      });
      div.addEventListener('mouseleave', () => {
        clearTimeout(hoverTimer);
        vid.pause();
        vid.muted = true;
        if (audioBtn) {
          audioBtn.classList.remove('is-unmuted');
          audioBtn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
        }
        // Reseteo suave solo si el video ya avanzó para no bloquear el decodificador
        if (vid.currentTime > 0.4) {
          try { vid.currentTime = 0; } catch (_) {}
        }
      });
    }
  }

  return div;
}

async function loadNextPage() {
  if (loading || !hasMore) return;
  loading = true;
  showSkeletons(8);
  actualizarEncabezado();

  try {
    const qParam = searchQuery ? `&q=${encodeURIComponent(searchQuery)}` : '';
    const res = await fetch(`${API_URL}?page=${page}&per_page=${PER_PAGE}&category=${encodeURIComponent(category)}${qParam}&_t=${Date.now()}`, {
      cache: 'no-store'
    });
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
    aplicarFiltroMedio();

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

// -----------------------------------------------------------------------------
// Filtro de Formato / Tipo de Medio (Todos, Videos, Fotos)
// -----------------------------------------------------------------------------
let mediaFilter = 'all';

function aplicarFiltroMedio() {
  if (!grid) return;
  grid.querySelectorAll('.g-item').forEach(card => {
    const type = card.dataset.type || 'image';
    if (mediaFilter === 'all' || type === mediaFilter) {
      card.style.display = '';
    } else {
      card.style.display = 'none';
    }
  });
}

document.querySelectorAll('#gallery-media-types .media-filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#gallery-media-types .media-filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    mediaFilter = btn.dataset.media || 'all';
    aplicarFiltroMedio();
  });
});

// Carga inicial
resetAndLoad();

// -----------------------------------------------------------------------------
// Control Avanzado del Visor (Lightbox) con Destacados a la Derecha
// -----------------------------------------------------------------------------
const destacadosCache = new Map();

async function fetchDestacadosPersonaje(personajeId) {
  if (!personajeId) return [];
  if (destacadosCache.has(personajeId)) {
    return destacadosCache.get(personajeId);
  }
  try {
    const res = await fetch(`/destacados/personaje/${personajeId}`, { cache: 'no-store' });
    if (!res.ok) return [];
    const data = await res.json();
    const list = Array.isArray(data) ? data : [];
    destacadosCache.set(personajeId, list);
    return list;
  } catch (err) {
    console.error(`Error al cargar destacados del personaje ${personajeId}:`, err);
    return [];
  }
}

function setLightboxMainMedia(holder, mediaUrl, isVideo) {
  if (!holder) return;
  if (isVideo) {
    holder.innerHTML = `
      <div class="lightbox-video-wrapper">
        <video src="${mediaUrl}" autoplay loop muted playsinline></video>
        <button class="lightbox-fs-btn" type="button" title="Pantalla completa" aria-label="Pantalla completa">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>
          </svg>
        </button>
      </div>
    `;
  } else {
    holder.innerHTML = `
      <div class="lightbox-image-wrapper">
        <img src="${mediaUrl}" alt="" style="cursor:pointer;">
        <button class="lightbox-fs-btn" type="button" title="Pantalla completa" aria-label="Pantalla completa">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>
          </svg>
        </button>
      </div>
    `;
  }

  const wrap = holder.querySelector('.lightbox-video-wrapper') || holder.querySelector('.lightbox-image-wrapper');
  const vid = wrap ? wrap.querySelector('video') : null;
  const img = wrap ? wrap.querySelector('img') : null;
  const fsBtn = wrap ? wrap.querySelector('.lightbox-fs-btn') : null;
  const activeClass = isVideo ? 'video-fullscreen-active' : 'image-fullscreen-active';

  if (wrap && fsBtn) {
    let fsTimer = null;
    const resetFsControls = () => {
      fsBtn.style.opacity = '1';
      clearTimeout(fsTimer);
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        fsTimer = setTimeout(() => {
          fsBtn.style.opacity = '0.25';
        }, 2800);
      }
    };

    wrap.addEventListener('mousemove', resetFsControls);
    wrap.addEventListener('touchstart', resetFsControls, { passive: true });

    const onFsChange = () => {
      const box = document.getElementById('lightbox');
      const hasNativeFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
      if (!hasNativeFs && box) {
        box.classList.remove('video-fullscreen-active', 'image-fullscreen-active');
      } else if (hasNativeFs && box) {
        box.classList.add(activeClass);
      }
      const isFs = hasNativeFs || (box && (box.classList.contains('video-fullscreen-active') || box.classList.contains('image-fullscreen-active')));
      fsBtn.innerHTML = isFs
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
             <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/>
           </svg>`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
             <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>
           </svg>`;
      const fsTooltipText = isFs ? "Salir de pantalla completa" : "Pantalla completa";
      fsBtn.setAttribute('data-tooltip', fsTooltipText);
      fsBtn.setAttribute('aria-label', fsTooltipText);
      fsBtn.removeAttribute('title');
      resetFsControls();
    };

    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);

    const toggleFs = () => {
      const box = document.getElementById('lightbox');
      const isFs = (document.fullscreenElement || document.webkitFullscreenElement || (box && (box.classList.contains('video-fullscreen-active') || box.classList.contains('image-fullscreen-active'))));

      if (isFs) {
        if (box) box.classList.remove('video-fullscreen-active', 'image-fullscreen-active');
        if (document.fullscreenElement || document.webkitFullscreenElement) {
          if (document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
          } else if (document.webkitExitFullscreen) {
            document.webkitExitFullscreen();
          }
        }
      } else {
        if (box) box.classList.add(activeClass);
        const target = wrap || vid || img;
        if (target && target.requestFullscreen) {
          target.requestFullscreen().catch(() => {});
        } else if (target && target.webkitRequestFullscreen) {
          target.webkitRequestFullscreen();
        } else if (target && target.msRequestFullscreen) {
          target.msRequestFullscreen();
        }
      }
    };

    fsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFs();
    });

    if (vid) {
      vid.addEventListener('click', (e) => {
        e.stopPropagation();
        if (vid.paused) {
          vid.play();
        } else {
          vid.pause();
        }
        resetFsControls();
      });
    }

    if (img) {
      img.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFs();
      });
    }
  }
}

let activeLightboxToken = 0;

async function openLightbox(url, type, context = null) {
  const box = document.getElementById('lightbox');
  const holder = document.getElementById('lightbox-media');
  const caption = document.getElementById('lightbox-caption');
  const sidebar = document.getElementById('lightbox-sidebar');
  const countEl = document.getElementById('lightbox-destacados-count');
  const charNameEl = document.getElementById('lightbox-char-name');
  const listEl = document.getElementById('lightbox-destacados-list');

  if (!box || !holder) return;

  const currentToken = ++activeLightboxToken;

  // Estado inicial limpio
  box.classList.remove('has-sidebar');
  if (caption) caption.textContent = '';
  if (listEl) listEl.innerHTML = '';
  if (countEl) countEl.textContent = '0';
  if (charNameEl) charNameEl.textContent = '';

  // Visualizar elemento principal
  const isVideo = type === 'video';
  setLightboxMainMedia(holder, url, isVideo);

  if (caption && context && context.title) {
    caption.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:space-between; width:100%; gap:12px; flex-wrap:wrap;">
        <div>
          <strong>${escapeHtml(context.title)}</strong> ${context.subtitle ? '<span>· ' + escapeHtml(context.subtitle) + '</span>' : ''}
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <button type="button" class="lightbox-action-pill" onclick="copiarEnlaceDirecto('${url}')" title="Copiar enlace al portapapeles">
            <i class="fa-solid fa-link"></i> Copiar enlace
          </button>
          <button type="button" class="lightbox-action-pill" onclick="descargarArchivoDirecto('${url}')" title="Descargar archivo">
            <i class="fa-solid fa-download"></i> Descargar
          </button>
        </div>
      </div>
    `;
  }

  box.classList.add('open');

  // Si es un personaje y tiene ID, consultar si tiene destacados
  const isPersonaje = context && (context.category === 'personajes' || context.personaje_id);
  const personajeId = context ? context.personaje_id : null;

  if (isPersonaje && personajeId && sidebar && listEl) {
    listEl.innerHTML = `<div class="lightbox-sidebar-loading">Buscando destacados...</div>`;

    const destacados = await fetchDestacadosPersonaje(personajeId);

    // Si el usuario ya cerró el visor o abrió otro, no continuar
    if (currentToken !== activeLightboxToken || !box.classList.contains('open')) {
      return;
    }

    if (destacados && destacados.length > 0) {
      box.classList.add('has-sidebar');
      if (countEl) countEl.textContent = destacados.length;
      if (charNameEl) charNameEl.textContent = context.title || 'Personaje';

      listEl.innerHTML = '';

      // 1. Tarjeta para volver al retrato principal del personaje
      const portraitCard = document.createElement('div');
      portraitCard.className = 'lightbox-thumb-card is-active';
      portraitCard.title = 'Retrato principal';
      portraitCard.innerHTML = `
        <img src="${url}" alt="Retrato principal">
        <span class="lightbox-thumb-tag">Retrato</span>
      `;
      portraitCard.addEventListener('click', () => {
        listEl.querySelectorAll('.lightbox-thumb-card').forEach(c => c.classList.remove('is-active'));
        portraitCard.classList.add('is-active');
        setLightboxMainMedia(holder, url, isVideo);
        if (caption) {
          caption.innerHTML = `<strong>${escapeHtml(context.title || '')}</strong> ${context.subtitle ? '<span>· ' + escapeHtml(context.subtitle) + '</span>' : ''}`;
        }
      });
      listEl.appendChild(portraitCard);

      // 2. Tarjetas para cada destacado del personaje
      destacados.forEach(d => {
        const card = document.createElement('div');
        const isVid = (d.tipo === 'video') || (d.imagen && d.imagen.toLowerCase().match(/\.(webm|mp4|mov|mkv|ogv|ogg|avi|wmv|flv)$/));
        const mediaUrl = d.imagen_url || `/imagenes/destacados/${d.imagen}`;
        const catLabel = (d.categoria && d.categoria.trim()) ? d.categoria.trim() : (isVid ? 'Video' : 'Destacado');

        card.className = 'lightbox-thumb-card';
        card.title = `${catLabel} (${isVid ? 'Video' : 'Imagen'})`;
        card.innerHTML = `
          ${isVid 
            ? `<video src="${mediaUrl}" muted preload="metadata"></video><span class="lightbox-thumb-video-icon"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>` 
            : `<img src="${mediaUrl}" loading="lazy" alt="">`}
          <span class="lightbox-thumb-tag">${escapeHtml(catLabel)}</span>
        `;

        card.addEventListener('click', () => {
          listEl.querySelectorAll('.lightbox-thumb-card').forEach(c => c.classList.remove('is-active'));
          card.classList.add('is-active');
          setLightboxMainMedia(holder, mediaUrl, isVid);
          if (caption) {
            caption.innerHTML = `<strong>${escapeHtml(context.title || '')}</strong> <span>· ${escapeHtml(catLabel)}</span>`;
          }
        });

        if (isVid) {
          const sideVid = card.querySelector('video');
          if (sideVid) {
            let sideHoverTimer = null;
            card.addEventListener('mouseenter', () => {
              clearTimeout(sideHoverTimer);
              sideHoverTimer = setTimeout(() => {
                sideVid.loop = true;
                const p = sideVid.play();
                if (p !== undefined) p.catch(() => {});
              }, 120);
            });
            card.addEventListener('mouseleave', () => {
              clearTimeout(sideHoverTimer);
              sideVid.pause();
              if (sideVid.currentTime > 0.4) {
                try { sideVid.currentTime = 0; } catch (_) {}
              }
            });
          }
        }

        listEl.appendChild(card);
      });
    } else {
      // Sin destacados: se mantiene centrado elegante sin barra lateral
      box.classList.remove('has-sidebar');
      listEl.innerHTML = '';
    }
  }
}

function closeLightbox(e, force = false) {
  if (!force && e && e.target.closest('#lightbox-container')) return;
  const box = document.getElementById('lightbox');
  const holder = document.getElementById('lightbox-media');
  const listEl = document.getElementById('lightbox-destacados-list');
  activeLightboxToken++;
  if (document.fullscreenElement || document.webkitFullscreenElement) {
    try {
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } catch (_) {}
  }
  if (!box) return;
  box.classList.remove('open', 'has-sidebar', 'video-fullscreen-active');
  if (holder) {
    const vid = holder.querySelector('video');
    if (vid) {
      try { vid.pause(); vid.src = ''; } catch (_) {}
    }
    holder.innerHTML = '';
  }
  if (listEl) listEl.innerHTML = '';
}

window.openLightbox = openLightbox;
window.closeLightbox = closeLightbox;

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    const box = document.getElementById('lightbox');
    if (box && box.classList.contains('video-fullscreen-active')) {
      box.classList.remove('video-fullscreen-active');
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        try {
          if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        } catch (_) {}
      }
      return;
    }
    closeLightbox(null, true);
  }
});
