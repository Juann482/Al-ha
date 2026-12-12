/*
  Gestor de Galería Multimedia para Aléha
  Categorías: personajes | juegos | destacados | todos
*/

const API_URL = '/api/media';
const PER_PAGE = 24;

function resolveVideoThumbUrl(item) {
  const thumb = (item && item.thumbnail_url) ? String(item.thumbnail_url) : '';
  if (thumb && (thumb.includes('/api/thumb/video/') || thumb.includes('/imagenes/thumbs/') || /\.(webp|jpg|jpeg|png)(\?|$)/i.test(thumb))) {
    return thumb;
  }
  const rawUrl = (item && (item.url || item.imagen_url || thumb)) ? String(item.url || item.imagen_url || thumb) : '';
  const fname = rawUrl.split('/').pop().split('?')[0].split('#')[0];
  return fname ? `/api/thumb/video/${encodeURIComponent(fname)}` : '/imagenes/retratos/default.png';
}

function destroyHoverVideo(vid) {
  if (!vid) return;
  try { vid.pause(); } catch (_) {}
  try { vid.removeAttribute('src'); vid.load(); } catch (_) {}
  try { vid.remove(); } catch (_) {}
}

let page = 1;
const urlParams = new URLSearchParams(window.location.search);
let category = urlParams.get('category') || 'personajes';
let searchQuery = (urlParams.get('q') || '').trim();
let loading = false;
let hasMore = true;
let totalLoaded = 0;
let totalServer = 0;
let destacadosSeed = Math.floor(Math.random() * 1000000);

// Filtros avanzados para la categoría de personajes
const charFilters = {
  juego_id: '',
  cuerpo: '',
  cabello: '',
  piel: '',
  tamano: '',
  sex: '',
  tam_tetas: '',
  tam_culo: '',
};

function getCharFilterParams() {
  if (category !== 'personajes') return '';
  const params = [];
  for (const [k, v] of Object.entries(charFilters)) {
    if (v !== null && v !== undefined && String(v).trim() !== '') {
      params.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v).trim())}`);
    }
  }
  return params.length > 0 ? `&${params.join('&')}` : '';
}

function contarFiltrosActivos() {
  let count = 0;
  for (const k in charFilters) {
    if (charFilters[k]) count++;
  }
  return count;
}

const grid = document.getElementById('gallery-grid');
const sentinel = document.getElementById('gallery-sentinel');
const counterEl = document.getElementById('gallery-counter');
const descEl = document.getElementById('gallery-desc');

// -----------------------------------------------------------------------------
// Gestor de Favoritos Sincronizados con MySQL y Caché Local
// -----------------------------------------------------------------------------
const FAVORITOS_KEY = 'aleha_galeria_favoritos_v1';
const favoritosCache = new Map();

function getFavoritosLocales() {
  try {
    const raw = localStorage.getItem(FAVORITOS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function saveFavoritosLocales(favs) {
  try {
    localStorage.setItem(FAVORITOS_KEY, JSON.stringify(favs));
  } catch (_) {}
}

// Inicializar de inmediato en memoria desde localStorage para evitar parpadeos visuales
try {
  const localInit = getFavoritosLocales();
  for (const k in localInit) {
    favoritosCache.set(k, localInit[k]);
  }
} catch (_) {}

function isFavorito(id) {
  if (!id) return false;
  return favoritosCache.has(id);
}

function updateFavCounters() {
  const count = favoritosCache.size;
  const pill = document.getElementById('gallery-fav-count');
  if (pill) {
    if (count > 0) {
      pill.textContent = count;
      pill.style.display = 'inline-flex';
    } else {
      pill.style.display = 'none';
    }
  }
}

function updateFavoriteVisuals(itemId, isFav) {
  document.querySelectorAll(`.g-fav-btn[data-fav-id="${itemId}"]`).forEach(btn => {
    btn.classList.toggle('is-favorite', isFav);
    btn.innerHTML = `<i class="fa-${isFav ? 'solid' : 'regular'} fa-heart"></i>`;
    btn.title = isFav ? 'Quitar de favoritos' : 'Guardar en mis favoritos';
  });
  updateFavCounters();
}

// Sincronizar favoritos con MySQL en el servidor
async function sincronizarFavoritosConBD() {
  try {
    // 1. Migrar favoritos previos de localStorage a MySQL si aún no se han subido
    const locales = getFavoritosLocales();
    const itemsLocales = Object.values(locales);

    let res;
    if (itemsLocales.length > 0 && !localStorage.getItem('aleha_favoritos_migrados_mysql_v2')) {
      res = await fetch('/api/favoritos/sincronizar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(itemsLocales)
      });
      localStorage.setItem('aleha_favoritos_migrados_mysql_v2', 'true');
    } else {
      res = await fetch('/api/favoritos', { cache: 'no-store' });
    }

    if (!res.ok) return;
    const data = await res.json();
    const items = data.items || [];

    // 2. Actualizar caché en memoria y respaldo local con los datos de MySQL
    favoritosCache.clear();
    const nuevoLocal = {};
    for (const it of items) {
      favoritosCache.set(it.id, it);
      nuevoLocal[it.id] = it;
    }
    saveFavoritosLocales(nuevoLocal);

    // 3. Refrescar corazones y contadores en la interfaz
    updateFavCounters();
    document.querySelectorAll('.g-fav-btn').forEach(btn => {
      const fid = btn.dataset.favId;
      if (fid) {
        const isFav = favoritosCache.has(fid);
        btn.classList.toggle('is-favorite', isFav);
        btn.innerHTML = `<i class="fa-${isFav ? 'solid' : 'regular'} fa-heart"></i>`;
        btn.title = isFav ? 'Quitar de favoritos' : 'Guardar en mis favoritos';
      }
    });

    if (category === 'favoritos') {
      loadNextPage();
    }
  } catch (err) {
    console.warn('[FAVORITOS] Usando caché local offline:', err);
  }
}

async function toggleFavorito(item) {
  if (!item || !item.id) return false;
  const id = item.id;
  const yaEsFav = favoritosCache.has(id);
  const nowFav = !yaEsFav;

  // Actualización optimista instantánea en UI
  if (nowFav) {
    const itemData = {
      id: item.id,
      url: item.url || item.thumbnail_url,
      thumbnail_url: item.thumbnail_url || item.url,
      type: item.type || 'image',
      title: item.title || '',
      subtitle: item.subtitle || '',
      meta: item.meta || '',
      category: item.category || 'destacados',
      badge: item.badge || '',
      puesto: item.puesto || null,
      puntos: item.puntos || null,
      calificacion: item.calificacion || null,
      correo: item.correo || null,
      cant_personajes: item.cant_personajes || null,
      top_personaje: item.top_personaje || null,
      top_puntos: item.top_puntos || null,
      personaje_id: item.personaje_id || null,
      saved_at: Date.now()
    };
    favoritosCache.set(id, itemData);
  } else {
    favoritosCache.delete(id);
  }

  // Guardar en almacenamiento local como respaldo
  const objLocal = {};
  for (const [k, v] of favoritosCache.entries()) {
    objLocal[k] = v;
  }
  saveFavoritosLocales(objLocal);
  updateFavoriteVisuals(id, nowFav);

  // Sincronizar en base de datos MySQL en segundo plano
  try {
    fetch('/api/favoritos/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item)
    }).then(r => r.json()).then(res => {
      if (res && res.total !== undefined) {
        updateFavCounters();
      }
    }).catch(err => {
      console.warn('[FAVORITOS] Error al persistir en MySQL:', err);
    });
  } catch (_) {}

  return nowFav;
}

window.isFavorito = isFavorito;
window.toggleFavorito = toggleFavorito;
window.updateFavCounters = updateFavCounters;
window.sincronizarFavoritosConBD = sincronizarFavoritosConBD;

const descripciones = {
  personajes: 'Mostrando todos los personajes con sus retratos y puntajes.',
  juegos: 'Mostrando todos los juegos con sus portadas y calificaciones.',
  destacados: 'Mostrando fotos, poses y videos destacados de personajes.',
  todos: 'Mostrando toda la colección multimedia combinada.',
  favoritos: 'Tus personajes, juegos y momentos destacados guardados.'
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
  const tieneFiltros = (category === 'personajes' && contarFiltrosActivos() > 0);
  if (descEl) {
    if (searchQuery && tieneFiltros) {
      descEl.innerHTML = `Resultados para «<strong>${escapeHtml(searchQuery)}</strong>» con filtros activos en personajes.`;
    } else if (searchQuery) {
      descEl.innerHTML = `Resultados para «<strong>${escapeHtml(searchQuery)}</strong>» en categoría <em>${category === 'favoritos' ? 'Mis Favoritos' : category}</em>.`;
    } else if (tieneFiltros) {
      descEl.innerHTML = `Explorando personajes con <strong>${contarFiltrosActivos()} ${contarFiltrosActivos() === 1 ? 'filtro activo' : 'filtros activos'}</strong>.`;
    } else if (descripciones[category]) {
      descEl.textContent = descripciones[category];
    }
  }
  if (counterEl) {
    if (category === 'favoritos') {
      counterEl.textContent = `${totalLoaded} ${totalLoaded === 1 ? 'favorito guardado' : 'favoritos guardados'}`;
    } else if (loading && totalLoaded === 0) {
      counterEl.textContent = (searchQuery || tieneFiltros) ? 'Buscando...' : 'Cargando elementos...';
    } else {
      const extraLabel = tieneFiltros ? ' (filtrados)' : '';
      counterEl.textContent = searchQuery
        ? `Encontrados ${totalServer} (mostrando ${totalLoaded})${extraLabel}`
        : `Mostrando ${totalLoaded} de ${totalServer}${extraLabel}`;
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
  const videoUrl = item.url || '';
  const posterUrl = isVideo ? resolveVideoThumbUrl(item) : (item.thumbnail_url || '/imagenes/retratos/default.png');
  const mediaTag = isVideo
    ? `<img class="g-video-poster" loading="lazy" decoding="async" src="${posterUrl}" alt="${item.title || ''}" onerror="this.onerror=null;this.src='/imagenes/retratos/default.png';">
       <span class="g-play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>
       <div class="g-video-loader" aria-hidden="true">
         <span class="g-video-spinner"></span>
         <span class="g-video-loader-text">Cargando...</span>
       </div>
       ${audioBtnHtml}`
    : `<img loading="lazy" decoding="async" src="${posterUrl}" alt="${item.title || ''}" onerror="this.onerror=null;this.src='/imagenes/retratos/default.png';">`;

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

  // Identificador único y estado de favorito
  const itemId = item.id || `item-${Math.random().toString(36).substring(2, 9)}`;
  item.id = itemId;
  const isFav = isFavorito(itemId);
  const favBtnHtml = `
    <button type="button" class="g-fav-btn ${isFav ? 'is-favorite' : ''}" data-fav-id="${escapeHtml(itemId)}" title="${isFav ? 'Quitar de favoritos' : 'Guardar en mis favoritos'}" aria-label="Favorito">
      <i class="fa-${isFav ? 'solid' : 'regular'} fa-heart"></i>
    </button>
  `;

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
        ${favBtnHtml}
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
      ${favBtnHtml}
      <div class="g-overlay">
        <div>
          ${badgeHtml}
          <div class="g-title">${item.title || ''}</div>
          <div class="g-sub">${item.subtitle || ''}</div>
        </div>
      </div>
    `;
  }

  // Manejador del botón de favorito en la tarjeta
  const favBtn = div.querySelector('.g-fav-btn');
  if (favBtn) {
    favBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const nowFav = toggleFavorito(item);
      updateFavoriteVisuals(itemId, nowFav);
      if (category === 'favoritos' && !nowFav) {
        div.style.transition = 'all 0.25s ease';
        div.style.transform = 'scale(0.85)';
        div.style.opacity = '0';
        setTimeout(() => {
          div.remove();
          checkFavoritosEmptyState();
        }, 250);
      }
    });
  }

  div.addEventListener('click', () => {
    const allItems = Array.from(grid.querySelectorAll('.g-item'));
    window._activeGalleryIndex = allItems.indexOf(div);
    openLightbox(item.url, item.type, item);
  });

  // Vista previa bajo demanda: crea el <video> SOLO en hover y lo destruye al salir para liberar RAM/VRAM
  if (isVideo && videoUrl) {
    const audioBtn = div.querySelector('.g-audio-btn');
    const loader = div.querySelector('.g-video-loader');
    let activeVid = null;
    let hoverTimer = null;
    let isHovered = false;
    let wantUnmuted = false;

    const showLoader = () => {
      if (loader && isHovered) loader.classList.add('is-visible');
    };
    const hideLoader = () => {
      if (loader) loader.classList.remove('is-visible');
    };

    const cleanupVideo = () => {
      hideLoader();
      if (activeVid) {
        destroyHoverVideo(activeVid);
        activeVid = null;
      }
      wantUnmuted = false;
      if (audioBtn) {
        audioBtn.classList.remove('is-unmuted');
        audioBtn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
      }
    };

    if (audioBtn) {
      audioBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        wantUnmuted = !wantUnmuted;
        if (activeVid) activeVid.muted = !wantUnmuted;
        if (wantUnmuted) {
          audioBtn.classList.add('is-unmuted');
          audioBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
        } else {
          audioBtn.classList.remove('is-unmuted');
          audioBtn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
        }
      });
    }

    div.addEventListener('mouseenter', () => {
      isHovered = true;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => {
        if (!isHovered) return;
        cleanupVideo();
        showLoader();

        const vid = document.createElement('video');
        vid.className = 'g-hover-video';
        vid.src = videoUrl;
        vid.muted = !wantUnmuted;
        vid.loop = true;
        vid.playsInline = true;
        vid.preload = 'auto';

        const reveal = () => {
          if (!isHovered || activeVid !== vid) return;
          hideLoader();
          vid.classList.add('is-ready');
        };
        vid.addEventListener('playing', reveal, { once: true });
        vid.addEventListener('timeupdate', () => {
          if (vid.currentTime > 0.02) reveal();
        }, { once: true });
        vid.addEventListener('error', () => {
          hideLoader();
        }, { once: true });

        div.insertBefore(vid, div.firstChild ? div.firstChild.nextSibling : null);
        activeVid = vid;
        const p = vid.play();
        if (p !== undefined) p.catch(() => {});
      }, 150);
    });

    div.addEventListener('mouseleave', () => {
      isHovered = false;
      clearTimeout(hoverTimer);
      cleanupVideo();
    });

    div.addEventListener('click', () => {
      isHovered = false;
      clearTimeout(hoverTimer);
      cleanupVideo();
    });
  }

  return div;
}

function checkFavoritosEmptyState() {
  if (category !== 'favoritos') return;
  const items = grid.querySelectorAll('.g-item');
  if (items.length === 0) {
    totalLoaded = 0;
    totalServer = 0;
    hasMore = false;
    grid.innerHTML = `
      <div class="g-empty" style="grid-column: 1 / -1; padding: 60px 20px; text-align:center;">
        <div style="font-size: 38px; color: #f43f5e; margin-bottom: 12px; opacity: 0.85;">
          <i class="fa-regular fa-heart"></i>
        </div>
        <h3 style="font-size: 17px; margin-bottom: 6px; color: var(--text-1); font-weight: 700;">Aún no tienes favoritos</h3>
        <p style="font-size: 13px; color: var(--text-3); max-width: 400px; margin: 0 auto 16px;">
          Toca el icono de corazón en cualquier personaje, juego o momento destacado para guardarlo aquí y acceder rápidamente.
        </p>
      </div>
    `;
    actualizarEncabezado();
  } else {
    totalLoaded = items.length;
    totalServer = items.length;
    actualizarEncabezado();
  }
}

async function loadNextPage() {
  if (category === 'favoritos') {
    loading = false;
    clearSkeletons();
    let list = Array.from(favoritosCache.values());

    // Filtrar por búsqueda si hay texto en input
    if (searchQuery) {
      const qLower = searchQuery.toLowerCase();
      list = list.filter(item => {
        const title = (item.title || '').toLowerCase();
        const subtitle = (item.subtitle || '').toLowerCase();
        const meta = (item.meta || '').toLowerCase();
        const badge = (item.badge || '').toLowerCase();
        return title.includes(qLower) || subtitle.includes(qLower) || meta.includes(qLower) || badge.includes(qLower);
      });
    }

    // Filtrar por formato (Todos, Video, Imágenes)
    if (mediaFilter === 'video') {
      list = list.filter(item => item.type === 'video');
    } else if (mediaFilter === 'image') {
      list = list.filter(item => item.type === 'image');
    }

    totalServer = list.length;
    totalLoaded = list.length;
    hasMore = false;

    if (list.length === 0) {
      if (searchQuery) {
        grid.innerHTML = `
          <div class="g-empty" style="grid-column: 1 / -1; padding: 50px 20px; text-align:center;">
            <p style="font-size:14px; margin-bottom:14px;">No se encontraron favoritos coincidentes con «<strong>${escapeHtml(searchQuery)}</strong>».</p>
            <button class="btn btn-ghost" onclick="limpiarBusqueda()">Limpiar búsqueda</button>
          </div>
        `;
      } else {
        checkFavoritosEmptyState();
      }
    } else {
      grid.innerHTML = '';
      const frag = document.createDocumentFragment();
      list.forEach(item => frag.appendChild(renderItem(item)));
      grid.appendChild(frag);
    }

    actualizarEncabezado();
    return;
  }

  if (loading || !hasMore) return;
  loading = true;
  showSkeletons(8);
  actualizarEncabezado();

  try {
    const qParam = searchQuery ? `&q=${encodeURIComponent(searchQuery)}` : '';
    const seedParam = category === 'destacados' ? `&seed=${destacadosSeed}` : '';
    const filterParam = getCharFilterParams();
    const res = await fetch(`${API_URL}?page=${page}&per_page=${PER_PAGE}&category=${encodeURIComponent(category)}${qParam}${seedParam}${filterParam}&_t=${Date.now()}`, {
      cache: 'no-store'
    });
    const data = await res.json();
    clearSkeletons();

    totalServer = data.total || 0;

    if (page === 1 && (!data.items || data.items.length === 0)) {
      totalLoaded = 0;
      const tieneFiltros = (category === 'personajes' && contarFiltrosActivos() > 0);
      if (searchQuery || tieneFiltros) {
        let motivo = searchQuery ? `«<strong>${escapeHtml(searchQuery)}</strong>»` : 'los filtros seleccionados';
        if (searchQuery && tieneFiltros) {
          motivo = `«<strong>${escapeHtml(searchQuery)}</strong>» y los filtros aplicados`;
        }
        grid.innerHTML = `
          <div class="g-empty" style="grid-column: 1 / -1; padding: 50px 20px; text-align:center;">
            <p style="font-size:14px; margin-bottom:14px;">No se encontraron personajes que coincidan con ${motivo}.</p>
            <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
              ${searchQuery ? '<button class="btn btn-ghost" onclick="limpiarBusqueda()">Limpiar búsqueda</button>' : ''}
              ${tieneFiltros ? '<button class="btn btn-ghost" onclick="limpiarFiltrosPersonaje()">Limpiar filtros</button>' : ''}
            </div>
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
  if (category === 'destacados') {
    destacadosSeed = Math.floor(Math.random() * 1000000);
  }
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
    actualizarVisibilidadPanelFiltros();
    resetAndLoad();
  });
});

// -----------------------------------------------------------------------------
// Control del Panel de Filtros para Personajes
// -----------------------------------------------------------------------------
const charFiltersPanel = document.getElementById('gallery-char-filters-panel');
const charFiltersResetBtn = document.getElementById('char-filters-reset-btn');
const charFiltersToggleBtn = document.getElementById('char-filters-toggle-btn');
const charFiltersToggleIcon = document.getElementById('char-filters-toggle-icon');
const charFiltersActiveBadge = document.getElementById('char-filters-active-badge');
const charActiveTagsRow = document.getElementById('char-active-tags-row');
const charActiveTagsList = document.getElementById('char-active-tags-list');
const charFilterSelects = document.querySelectorAll('.char-filter-select');

const filterLabelsMap = {
  juego_id: 'Juego',
  cuerpo: 'Cuerpo',
  cabello: 'Cabello',
  piel: 'Piel',
  tamano: 'Estatura',
  sex: 'Sexo',
  tam_tetas: 'Tetas',
  tam_culo: 'Culo',
};

function actualizarVisibilidadPanelFiltros() {
  if (!charFiltersPanel) return;
  if (category === 'personajes') {
    charFiltersPanel.classList.remove('is-hidden');
  } else {
    charFiltersPanel.classList.add('is-hidden');
  }
}

function actualizarUIFiltrosPersonaje() {
  const activeCount = contarFiltrosActivos();

  // Actualizar badge de activos
  if (charFiltersActiveBadge) {
    if (activeCount > 0) {
      charFiltersActiveBadge.textContent = `${activeCount} ${activeCount === 1 ? 'activo' : 'activos'}`;
      charFiltersActiveBadge.style.display = 'inline-block';
    } else {
      charFiltersActiveBadge.style.display = 'none';
    }
  }

  // Mostrar / Ocultar botón de limpiar
  if (charFiltersResetBtn) {
    charFiltersResetBtn.style.display = activeCount > 0 ? 'inline-flex' : 'none';
  }

  // Resaltar selects activos
  charFilterSelects.forEach(sel => {
    const key = sel.dataset.filter;
    sel.classList.toggle('is-active', !!charFilters[key]);
  });

  // Renderizar tags de filtros activos
  if (charActiveTagsRow && charActiveTagsList) {
    if (activeCount > 0) {
      charActiveTagsRow.style.display = 'flex';
      charActiveTagsList.innerHTML = '';

      for (const [key, val] of Object.entries(charFilters)) {
        if (!val) continue;

        let valText = val;
        const sel = document.querySelector(`.char-filter-select[data-filter="${key}"]`);
        if (sel && sel.selectedOptions && sel.selectedOptions[0]) {
          valText = sel.selectedOptions[0].textContent.trim();
        }

        const tag = document.createElement('span');
        tag.className = 'char-active-tag';
        tag.innerHTML = `
          <strong>${filterLabelsMap[key] || key}:</strong> ${escapeHtml(valText)}
          <button type="button" class="char-active-tag-remove" title="Quitar filtro" aria-label="Quitar filtro ${filterLabelsMap[key] || key}">
            <i class="fa-solid fa-xmark"></i>
          </button>
        `;

        const removeBtn = tag.querySelector('.char-active-tag-remove');
        if (removeBtn) {
          removeBtn.addEventListener('click', () => {
            quitarFiltroPersonaje(key);
          });
        }

        charActiveTagsList.appendChild(tag);
      }
    } else {
      charActiveTagsRow.style.display = 'none';
      charActiveTagsList.innerHTML = '';
    }
  }
}

function aplicarFiltroPersonaje(key, value) {
  charFilters[key] = (value || '').trim();
  actualizarUIFiltrosPersonaje();
  resetAndLoad();
}

function quitarFiltroPersonaje(key) {
  charFilters[key] = '';
  const sel = document.querySelector(`.char-filter-select[data-filter="${key}"]`);
  if (sel) sel.value = '';
  actualizarUIFiltrosPersonaje();
  resetAndLoad();
}

function limpiarFiltrosPersonaje() {
  for (const k in charFilters) {
    charFilters[k] = '';
  }
  charFilterSelects.forEach(sel => {
    sel.value = '';
  });
  actualizarUIFiltrosPersonaje();
  resetAndLoad();
}

window.limpiarFiltrosPersonaje = limpiarFiltrosPersonaje;
window.quitarFiltroPersonaje = quitarFiltroPersonaje;

function toggleCollapseFiltrosPersonaje() {
  if (!charFiltersPanel) return;
  const isCollapsed = charFiltersPanel.classList.toggle('is-collapsed');
  if (charFiltersToggleIcon) {
    if (isCollapsed) {
      charFiltersToggleIcon.classList.remove('fa-chevron-up');
      charFiltersToggleIcon.classList.add('fa-chevron-down');
    } else {
      charFiltersToggleIcon.classList.remove('fa-chevron-down');
      charFiltersToggleIcon.classList.add('fa-chevron-up');
    }
  }
}

if (charFilterSelects.length > 0) {
  charFilterSelects.forEach(sel => {
    sel.addEventListener('change', e => {
      const key = e.target.dataset.filter;
      const val = e.target.value;
      aplicarFiltroPersonaje(key, val);
    });
  });
}

if (charFiltersResetBtn) {
  charFiltersResetBtn.addEventListener('click', () => {
    limpiarFiltrosPersonaje();
  });
}

if (charFiltersToggleBtn) {
  charFiltersToggleBtn.addEventListener('click', () => {
    toggleCollapseFiltrosPersonaje();
  });
}

actualizarVisibilidadPanelFiltros();
actualizarUIFiltrosPersonaje();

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

// Barra de herramientas fija (Sticky Toolbar) y Botón flotante Volver Arriba
const galleryToolbar = document.querySelector('.gallery-toolbar');
const scrollTopBtn = document.getElementById('gallery-scroll-top');

const handleGalleryScroll = () => {
  const scrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;

  // Actualizar estado 'is-stuck' de la toolbar
  if (galleryToolbar) {
    const rect = galleryToolbar.getBoundingClientRect();
    if (rect.top <= 61) {
      galleryToolbar.classList.add('is-stuck');
    } else {
      galleryToolbar.classList.remove('is-stuck');
    }
  }

  // Visibilidad del botón 'Volver arriba' (> 380px de scroll)
  if (scrollTopBtn) {
    if (scrollY > 380) {
      scrollTopBtn.classList.add('is-visible');
    } else {
      scrollTopBtn.classList.remove('is-visible');
    }
  }
};

window.addEventListener('scroll', handleGalleryScroll, { passive: true });
handleGalleryScroll();

if (scrollTopBtn) {
  scrollTopBtn.addEventListener('click', () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  });
}

// Carga inicial
updateFavCounters();
sincronizarFavoritosConBD();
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

let lightboxAudioUnmuted = false;
let activeLightboxPersonajeId = null;

// -----------------------------------------------------------------------------
// Zoom Interactivo y Desplazamiento (Pan & Zoom) en Imágenes
// -----------------------------------------------------------------------------
let imgZoomState = {
  scale: 1,
  panX: 0,
  panY: 0,
  isDragging: false,
  dragStartX: 0,
  dragStartY: 0,
  initialPinchDist: 0,
  initialScale: 1
};

function resetImageZoom(img = null) {
  imgZoomState.scale = 1;
  imgZoomState.panX = 0;
  imgZoomState.panY = 0;
  imgZoomState.isDragging = false;

  const targetImg = img || document.querySelector('#lightbox-media img');
  if (targetImg) {
    targetImg.style.transition = 'transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1)';
    targetImg.style.transform = 'translate(0px, 0px) scale(1)';
    targetImg.style.cursor = 'zoom-in';
    setTimeout(() => {
      if (targetImg) targetImg.style.transition = '';
    }, 230);
  }
  updateZoomIndicator(1);
}

function updateZoomIndicator(scale) {
  const indicator = document.getElementById('lightbox-zoom-indicator');
  if (!indicator) return;
  if (scale > 1.05) {
    indicator.textContent = `Zoom ${Math.round(scale * 100)}% · Doble clic para restablecer`;
    indicator.classList.add('is-visible');
  } else {
    indicator.classList.remove('is-visible');
  }
}

function attachImagePanAndZoom(img) {
  if (!img) return;

  resetImageZoom(img);

  const applyTransform = (smooth = false) => {
    if (smooth) {
      img.style.transition = 'transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)';
      setTimeout(() => { img.style.transition = ''; }, 220);
    } else {
      img.style.transition = 'none';
    }
    img.style.transform = `translate(${imgZoomState.panX}px, ${imgZoomState.panY}px) scale(${imgZoomState.scale})`;
    img.style.cursor = imgZoomState.scale > 1 ? (imgZoomState.isDragging ? 'grabbing' : 'grab') : 'zoom-in';
    updateZoomIndicator(imgZoomState.scale);
  };

  const clampPan = () => {
    if (imgZoomState.scale <= 1) {
      imgZoomState.panX = 0;
      imgZoomState.panY = 0;
      return;
    }
    const rect = img.getBoundingClientRect();
    const maxPanX = (rect.width * (imgZoomState.scale - 1)) / (2 * imgZoomState.scale) + 120;
    const maxPanY = (rect.height * (imgZoomState.scale - 1)) / (2 * imgZoomState.scale) + 120;
    imgZoomState.panX = Math.max(-maxPanX, Math.min(maxPanX, imgZoomState.panX));
    imgZoomState.panY = Math.max(-maxPanY, Math.min(maxPanY, imgZoomState.panY));
  };

  // 1. Zoom con Rueda del Ratón (Wheel)
  img.addEventListener('wheel', (e) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.25 : 0.8;
    const newScale = Math.max(1, Math.min(5, imgZoomState.scale * zoomFactor));

    if (newScale <= 1.02) {
      resetImageZoom(img);
      return;
    }

    imgZoomState.scale = newScale;
    clampPan();
    applyTransform(true);
  }, { passive: false });

  // 2. Doble Clic para Alternar Zoom (1x <-> 2.5x)
  img.addEventListener('dblclick', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (imgZoomState.scale > 1.1) {
      resetImageZoom(img);
    } else {
      imgZoomState.scale = 2.5;
      imgZoomState.panX = 0;
      imgZoomState.panY = 0;
      applyTransform(true);
    }
  });

  // 3. Arrastre (Pan) con Mouse
  img.addEventListener('mousedown', (e) => {
    if (imgZoomState.scale <= 1) return;
    if (e.button !== 0) return; // Solo clic primario
    e.preventDefault();
    e.stopPropagation();
    imgZoomState.isDragging = true;
    imgZoomState.dragStartX = e.clientX - imgZoomState.panX;
    imgZoomState.dragStartY = e.clientY - imgZoomState.panY;
    img.style.cursor = 'grabbing';
  });

  const onMouseMove = (e) => {
    if (!imgZoomState.isDragging) return;
    e.preventDefault();
    imgZoomState.panX = e.clientX - imgZoomState.dragStartX;
    imgZoomState.panY = e.clientY - imgZoomState.dragStartY;
    clampPan();
    applyTransform(false);
  };

  const onMouseUp = () => {
    if (imgZoomState.isDragging) {
      imgZoomState.isDragging = false;
      img.style.cursor = imgZoomState.scale > 1 ? 'grab' : 'zoom-in';
    }
  };

  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);

  // 4. Soporte Táctil: Pinch-to-zoom y Pan táctil cuando esté ampliado
  img.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      imgZoomState.initialPinchDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      imgZoomState.initialScale = imgZoomState.scale;
    } else if (e.touches.length === 1 && imgZoomState.scale > 1) {
      imgZoomState.isDragging = true;
      imgZoomState.dragStartX = e.touches[0].clientX - imgZoomState.panX;
      imgZoomState.dragStartY = e.touches[0].clientY - imgZoomState.panY;
    }
  }, { passive: true });

  img.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && imgZoomState.initialPinchDist > 0) {
      const currentDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const ratio = currentDist / imgZoomState.initialPinchDist;
      imgZoomState.scale = Math.max(1, Math.min(5, imgZoomState.initialScale * ratio));
      if (imgZoomState.scale <= 1) {
        imgZoomState.panX = 0;
        imgZoomState.panY = 0;
      }
      clampPan();
      applyTransform(false);
    } else if (e.touches.length === 1 && imgZoomState.isDragging && imgZoomState.scale > 1) {
      imgZoomState.panX = e.touches[0].clientX - imgZoomState.dragStartX;
      imgZoomState.panY = e.touches[0].clientY - imgZoomState.dragStartY;
      clampPan();
      applyTransform(false);
    }
  }, { passive: true });

  img.addEventListener('touchend', (e) => {
    if (e.touches.length < 2) {
      imgZoomState.initialPinchDist = 0;
    }
    if (e.touches.length === 0) {
      imgZoomState.isDragging = false;
      if (imgZoomState.scale <= 1) resetImageZoom(img);
    }
  }, { passive: true });
}

function setLightboxMainMedia(holder, mediaUrl, isVideo) {
  if (!holder) return;

  // Pausar y limpiar video anterior para liberar recursos
  const prevVid = holder.querySelector('video');
  if (prevVid) {
    try { prevVid.pause(); prevVid.removeAttribute('src'); prevVid.load(); } catch (_) {}
  }
  resetImageZoom();

  if (isVideo) {
    holder.innerHTML = `
      <div class="lightbox-video-wrapper">
        <video src="${mediaUrl}" loop muted playsinline preload="auto"></video>
        <div class="lightbox-video-loader" id="lightbox-video-loader">
          <div class="lightbox-loader-spinner"></div>
          <div class="lightbox-loader-text">Cargando video...</div>
          <div class="lightbox-loader-bar-wrap">
            <div class="lightbox-loader-bar"></div>
          </div>
        </div>
        <button class="lightbox-audio-btn" type="button" title="Activar sonido" aria-label="Audio">
          <i class="fa-solid fa-volume-xmark"></i>
        </button>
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
        <div class="lightbox-zoom-indicator" id="lightbox-zoom-indicator">100%</div>
        <img src="${mediaUrl}" alt="" style="cursor:zoom-in;">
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
  const audioBtn = wrap ? wrap.querySelector('.lightbox-audio-btn') : null;
  const activeClass = isVideo ? 'video-fullscreen-active' : 'image-fullscreen-active';

  // Si el usuario ya estaba en pantalla completa, conservar el estado
  const box = document.getElementById('lightbox');
  if (box && (box.classList.contains('video-fullscreen-active') || box.classList.contains('image-fullscreen-active'))) {
    box.classList.remove('video-fullscreen-active', 'image-fullscreen-active');
    box.classList.add(activeClass);
    if (fsBtn) {
      fsBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/>
      </svg>`;
      fsBtn.setAttribute('data-tooltip', 'Salir de pantalla completa');
      fsBtn.setAttribute('aria-label', 'Salir de pantalla completa');
    }
  }

  // Manejo de carga suave y sin lag para el video
  if (isVideo && vid) {
    if (lightboxAudioUnmuted) {
      vid.muted = false;
      if (audioBtn) {
        audioBtn.classList.add('is-unmuted');
        audioBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
        audioBtn.title = 'Silenciar sonido';
      }
    }

    const loader = wrap.querySelector('.lightbox-video-loader');
    const bar = wrap.querySelector('.lightbox-loader-bar');
    const textEl = wrap.querySelector('.lightbox-loader-text');

    const updateBufferProgress = () => {
      if (vid.duration && vid.buffered.length > 0) {
        try {
          const end = vid.buffered.end(vid.buffered.length - 1);
          const pct = Math.min(100, Math.max(0, Math.round((end / vid.duration) * 100)));
          if (bar) bar.style.width = `${pct}%`;
          if (textEl && pct > 0 && pct < 100) {
            textEl.textContent = `Cargando video... ${pct}%`;
          }
        } catch (_) {}
      }
    };

    let hasLoaded = false;

    const showLoader = (msg = 'Cargando video...') => {
      if (!hasLoaded && loader) {
        loader.classList.remove('is-hidden');
        if (textEl && msg) textEl.textContent = msg;
      }
    };

    const hideLoader = () => {
      hasLoaded = true;
      if (loader) loader.classList.add('is-hidden');
    };

    // Mostrar una sola vez al inicio hasta que el video empiece a correr
    showLoader('Cargando video...');

    vid.addEventListener('progress', () => {
      if (!hasLoaded) updateBufferProgress();
    });

    // Se oculta UNA sola vez cuando el video empieza a correr correctamente y no vuelve a aparecer
    vid.addEventListener('timeupdate', () => {
      if (!hasLoaded && !vid.paused && !vid.seeking && vid.currentTime > 0.05) {
        hideLoader();
      }
    });

    // Iniciar reproducción
    const p = vid.play();
    if (p !== undefined) {
      p.catch(() => {
        // En caso de bloqueo por política de navegador al intentar con audio, silenciar y reintentar
        vid.muted = true;
        if (audioBtn) {
          audioBtn.classList.remove('is-unmuted');
          audioBtn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
          audioBtn.title = 'Activar sonido';
        }
        vid.play().catch(() => {});
      });
    }

    vid.addEventListener('error', () => {
      showLoader('No se pudo reproducir el video');
      if (bar) bar.style.display = 'none';
    });

    if (audioBtn) {
      audioBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        vid.muted = !vid.muted;
        lightboxAudioUnmuted = !vid.muted;
        if (!vid.muted) {
          audioBtn.classList.add('is-unmuted');
          audioBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
          audioBtn.title = 'Silenciar sonido';
        } else {
          audioBtn.classList.remove('is-unmuted');
          audioBtn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
          audioBtn.title = 'Activar sonido';
        }
      });
    }
  }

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
      attachImagePanAndZoom(img);
    }
  }
}

let activeLightboxToken = 0;
let activeLightboxItem = null;

function buildLightboxCaptionActions(mediaUrl, item) {
  const isFav = item && isFavorito(item.id);
  const charId = activeLightboxPersonajeId || (item && item.personaje_id);
  const packBtnHtml = charId
    ? `<button type="button" class="lightbox-action-pill lightbox-pack-pill" onclick="descargarPackPersonaje(${charId})" title="Descargar todos los destacados de este personaje en un archivo comprimido .ZIP">
         <i class="fa-solid fa-file-zipper"></i> Pack ZIP
       </button>`
    : '';

  return `
    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
      <button type="button" class="lightbox-action-pill lightbox-fav-pill ${isFav ? 'is-favorite' : ''}" id="lightbox-fav-btn" onclick="toggleLightboxFavorito()" title="${isFav ? 'Quitar de favoritos' : 'Guardar en mis favoritos'}">
        <i class="fa-${isFav ? 'solid' : 'regular'} fa-heart"></i> <span>${isFav ? 'En Favoritos' : 'Favorito'}</span>
      </button>
      <button type="button" class="lightbox-action-pill" onclick="copiarEnlaceDirecto('${mediaUrl}')" title="Copiar enlace al portapapeles">
        <i class="fa-solid fa-link"></i> Copiar enlace
      </button>
      <button type="button" class="lightbox-action-pill" onclick="descargarArchivoDirecto('${mediaUrl}')" title="Descargar archivo">
        <i class="fa-solid fa-download"></i> Descargar
      </button>
      ${packBtnHtml}
    </div>
  `;
}

function toggleLightboxFavorito() {
  if (!activeLightboxItem) return;
  const nowFav = toggleFavorito(activeLightboxItem);
  updateFavoriteVisuals(activeLightboxItem.id, nowFav);
  const btn = document.getElementById('lightbox-fav-btn');
  if (btn) {
    btn.classList.toggle('is-favorite', nowFav);
    btn.innerHTML = `<i class="fa-${nowFav ? 'solid' : 'regular'} fa-heart"></i> <span>${nowFav ? 'En Favoritos' : 'Favorito'}</span>`;
    btn.title = nowFav ? 'Quitar de favoritos' : 'Guardar en mis favoritos';
  }
}

async function descargarPackPersonaje(charId) {
  if (!charId) return;
  const packBtns = document.querySelectorAll('.lightbox-pack-btn, .lightbox-pack-pill');
  packBtns.forEach(btn => {
    btn.setAttribute('disabled', 'true');
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Descargando...</span>';
  });

  try {
    const downloadUrl = `/destacados/personaje/${charId}/descargar-pack`;
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = '';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (err) {
    console.error('Error al descargar pack:', err);
    alert('No se pudo generar el pack de destacados.');
  } finally {
    setTimeout(() => {
      packBtns.forEach(btn => {
        btn.removeAttribute('disabled');
        btn.innerHTML = '<i class="fa-solid fa-file-zipper"></i> <span>Pack ZIP</span>';
      });
    }, 2000);
  }
}

window.toggleLightboxFavorito = toggleLightboxFavorito;
window.descargarPackPersonaje = descargarPackPersonaje;

function activateThumbCard(card, shouldScroll = true) {
  if (!card) return;
  const listEl = document.getElementById('lightbox-destacados-list');
  if (listEl) {
    listEl.querySelectorAll('.lightbox-thumb-card').forEach(c => c.classList.remove('is-active'));
  }
  card.classList.add('is-active');

  const mediaUrl = card.dataset.mediaUrl;
  const isVid = card.dataset.isVideo === 'true';
  const tagLabel = card.dataset.tagLabel || '';
  const charTitle = card.dataset.charTitle || '';
  const charPersonajeId = card.dataset.personajeId || activeLightboxPersonajeId;
  const isPortrait = card.dataset.isPortrait === 'true';
  const destacadoId = card.dataset.destacadoId;

  let thumbId;
  if (isPortrait && charPersonajeId) {
    thumbId = `personaje-${charPersonajeId}`;
  } else if (destacadoId) {
    thumbId = `destacado-${destacadoId}`;
  } else {
    thumbId = `media-${encodeURIComponent(mediaUrl)}`;
  }

  activeLightboxItem = {
    id: thumbId,
    url: mediaUrl,
    thumbnail_url: mediaUrl,
    type: isVid ? 'video' : 'image',
    title: isPortrait ? charTitle : (charTitle ? `${charTitle} (${tagLabel || 'Destacado'})` : (tagLabel || 'Destacado')),
    subtitle: isPortrait ? 'Retrato principal' : `Categoría: ${tagLabel || 'Destacado'}`,
    meta: isPortrait ? 'Personaje principal' : (charTitle ? `Personaje: ${charTitle}` : 'Destacado'),
    category: isPortrait ? 'personajes' : 'destacados',
    personaje_id: charPersonajeId
  };

  const holder = document.getElementById('lightbox-media');
  setLightboxMainMedia(holder, mediaUrl, isVid);

  const caption = document.getElementById('lightbox-caption');
  if (caption) {
    const subtitleHtml = tagLabel ? `<span>· ${escapeHtml(tagLabel)}</span>` : '';
    const fichaBtnHtml = charPersonajeId
      ? `<button type="button" class="lightbox-caption-ficha-btn" onclick="abrirFichaPersonaje(${charPersonajeId})" title="Ver ficha técnica completa del personaje"><i class="fa-solid fa-id-card-clip"></i> Ficha</button>`
      : '';
    caption.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:space-between; width:100%; gap:12px; flex-wrap:wrap;">
        <div style="display:flex; align-items:center; flex-wrap:wrap;">
          <strong>${escapeHtml(charTitle)}</strong> ${fichaBtnHtml} ${subtitleHtml}
        </div>
        ${buildLightboxCaptionActions(mediaUrl, activeLightboxItem)}
      </div>
    `;
  }

  if (shouldScroll) {
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  }
}

async function openLightbox(url, type, context = null) {
  const box = document.getElementById('lightbox');
  const holder = document.getElementById('lightbox-media');
  const caption = document.getElementById('lightbox-caption');
  const sidebar = document.getElementById('lightbox-sidebar');
  const countEl = document.getElementById('lightbox-destacados-count');
  const charNameEl = document.getElementById('lightbox-char-name');
  const charInfoBtn = document.getElementById('lightbox-char-info-btn');
  const packBtn = document.getElementById('lightbox-pack-btn');
  const listEl = document.getElementById('lightbox-destacados-list');

  if (!box || !holder) return;

  const currentToken = ++activeLightboxToken;

  // Estado inicial limpio
  box.classList.remove('has-sidebar');
  if (caption) caption.textContent = '';
  if (listEl) listEl.innerHTML = '';
  if (countEl) countEl.textContent = '0';
  if (charNameEl) charNameEl.textContent = '';
  if (charInfoBtn) charInfoBtn.style.display = 'none';
  if (packBtn) packBtn.style.display = 'none';

  // Si es un personaje y tiene ID, almacenar
  const isPersonaje = context && (context.category === 'personajes' || context.personaje_id);
  const personajeId = context ? context.personaje_id : null;
  activeLightboxPersonajeId = isPersonaje && personajeId ? personajeId : null;

  // Configurar activeLightboxItem
  activeLightboxItem = context ? { ...context } : {
    id: `media-${encodeURIComponent(url)}`,
    url: url,
    thumbnail_url: url,
    type: type,
    title: 'Multimedia',
    subtitle: '',
    category: 'destacados'
  };
  if (!activeLightboxItem.id) activeLightboxItem.id = `media-${encodeURIComponent(url)}`;
  if (!activeLightboxItem.url) activeLightboxItem.url = url;
  if (!activeLightboxItem.type) activeLightboxItem.type = type;
  if (!activeLightboxItem.thumbnail_url) activeLightboxItem.thumbnail_url = url;

  // Visualizar elemento principal
  const isVideo = type === 'video';
  setLightboxMainMedia(holder, url, isVideo);

  const fichaBtnHtml = activeLightboxPersonajeId
    ? `<button type="button" class="lightbox-caption-ficha-btn" onclick="abrirFichaPersonaje(${activeLightboxPersonajeId})" title="Ver ficha técnica completa del personaje"><i class="fa-solid fa-id-card-clip"></i> Ficha</button>`
    : '';

  if (caption && context && context.title) {
    caption.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:space-between; width:100%; gap:12px; flex-wrap:wrap;">
        <div style="display:flex; align-items:center; flex-wrap:wrap;">
          <strong>${escapeHtml(context.title)}</strong> ${fichaBtnHtml} ${context.subtitle ? '<span>· ' + escapeHtml(context.subtitle) + '</span>' : ''}
        </div>
        ${buildLightboxCaptionActions(url, activeLightboxItem)}
      </div>
    `;
  }

  box.classList.add('open');
  updateNavButtonsVisibility();

  if (isPersonaje && personajeId && sidebar && listEl) {
    listEl.innerHTML = `<div class="lightbox-sidebar-loading">Buscando destacados...</div>`;

    const destacados = await fetchDestacadosPersonaje(personajeId);

    // Si el usuario ya cerró el visor o abrió otro, no continuar
    if (currentToken !== activeLightboxToken || !box.classList.contains('open')) {
      return;
    }

    if (destacados && destacados.length > 0) {
      box.classList.add('has-sidebar');
      updateNavButtonsVisibility();
      if (countEl) countEl.textContent = destacados.length;

      const charCleanName = (context && context.title)
        ? context.title.replace(/\s*\([^)]*\)$/, '').trim()
        : 'Personaje';
      if (charNameEl) charNameEl.textContent = charCleanName;

      if (charInfoBtn) {
        charInfoBtn.style.display = 'inline-flex';
        charInfoBtn.onclick = (e) => {
          e.stopPropagation();
          abrirFichaPersonaje(personajeId);
        };
      }

      if (packBtn) {
        packBtn.style.display = 'inline-flex';
        packBtn.onclick = (e) => {
          e.stopPropagation();
          descargarPackPersonaje(personajeId);
        };
      }

      listEl.innerHTML = '';

      // Determinar la imagen del retrato principal del personaje
      const portraitImg = (context && context.personaje_imagen)
        ? context.personaje_imagen
        : (context && context.category === 'personajes' ? url : null);

      let portraitCard = null;
      let activeCard = null;

      // 1. Tarjeta para volver al retrato principal del personaje (si existe retrato)
      if (portraitImg) {
        portraitCard = document.createElement('div');
        portraitCard.className = 'lightbox-thumb-card';
        portraitCard.title = 'Retrato principal';
        portraitCard.setAttribute('tabindex', '0');
        portraitCard.setAttribute('role', 'button');
        portraitCard.dataset.mediaUrl = portraitImg;
        portraitCard.dataset.isVideo = 'false';
        portraitCard.dataset.tagLabel = 'Retrato';
        portraitCard.dataset.charTitle = charCleanName;
        portraitCard.dataset.personajeId = personajeId;
        portraitCard.dataset.isPortrait = 'true';
        portraitCard.innerHTML = `
          <img src="${portraitImg}" alt="Retrato principal" onerror="this.onerror=null;this.src='/imagenes/retratos/default.png';">
          <span class="lightbox-thumb-tag">Retrato</span>
        `;
        portraitCard.addEventListener('click', () => {
          activateThumbCard(portraitCard, false);
        });
        portraitCard.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            activateThumbCard(portraitCard, false);
          }
        });
        listEl.appendChild(portraitCard);
      }

      // 2. Tarjetas para cada destacado del personaje
      destacados.forEach(d => {
        const card = document.createElement('div');
        const isVid = (d.tipo === 'video') || (d.imagen && d.imagen.toLowerCase().match(/\.(webm|mp4|mov|mkv|ogv|ogg|avi|wmv|flv)$/));
        const mediaUrl = d.imagen_url || `/imagenes/destacados/${d.imagen}`;
        const catLabel = (d.categoria && d.categoria.trim()) ? d.categoria.trim() : (isVid ? 'Video' : 'Destacado');

        card.className = 'lightbox-thumb-card';
        card.title = `${catLabel} (${isVid ? 'Video' : 'Imagen'})`;
        card.setAttribute('tabindex', '0');
        card.setAttribute('role', 'button');
        card.dataset.mediaUrl = mediaUrl;
        card.dataset.isVideo = isVid ? 'true' : 'false';
        card.dataset.tagLabel = catLabel;
        card.dataset.charTitle = charCleanName;
        card.dataset.personajeId = personajeId;
        card.dataset.destacadoId = d.id;

        const thumbUrl = isVid
          ? resolveVideoThumbUrl({ thumbnail_url: d.thumbnail_url, url: mediaUrl })
          : mediaUrl;

        card.innerHTML = `
          ${isVid
            ? `<img src="${thumbUrl}" loading="lazy" decoding="async" alt="" onerror="this.onerror=null;this.src='/imagenes/retratos/default.png';"><span class="lightbox-thumb-video-icon"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>`
            : `<img src="${mediaUrl}" loading="lazy" decoding="async" alt="">`}
          <span class="lightbox-thumb-tag">${escapeHtml(catLabel)}</span>
        `;

        card.addEventListener('click', () => {
          activateThumbCard(card, false);
        });
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            activateThumbCard(card, false);
          }
        });

        if (isVid) {
          let sideHoverTimer = null;
          let sideVid = null;
          let sideHovered = false;

          const stopSideVid = () => {
            if (sideVid) {
              destroyHoverVideo(sideVid);
              sideVid = null;
            }
          };

          card.addEventListener('mouseenter', () => {
            sideHovered = true;
            clearTimeout(sideHoverTimer);
            sideHoverTimer = setTimeout(() => {
              if (!sideHovered) return;
              stopSideVid();
              const v = document.createElement('video');
              v.className = 'g-hover-video';
              v.src = mediaUrl;
              v.muted = true;
              v.loop = true;
              v.playsInline = true;
              v.preload = 'auto';
              v.addEventListener('playing', () => {
                if (sideHovered && sideVid === v) v.classList.add('is-ready');
              }, { once: true });
              card.insertBefore(v, card.firstChild ? card.firstChild.nextSibling : null);
              sideVid = v;
              const p = v.play();
              if (p !== undefined) p.catch(() => {});
            }, 180);
          });

          card.addEventListener('mouseleave', () => {
            sideHovered = false;
            clearTimeout(sideHoverTimer);
            stopSideVid();
          });

          card.addEventListener('click', () => {
            sideHovered = false;
            clearTimeout(sideHoverTimer);
            stopSideVid();
          });
        }

        // Si la URL principal coincide con este destacado, seleccionarlo como activo
        if (mediaUrl === url) {
          activeCard = card;
        }

        listEl.appendChild(card);
      });

      // Activar la tarjeta inicial y asegurar que esté en el área visible
      if (activeCard) {
        activeCard.classList.add('is-active');
        setTimeout(() => activeCard.scrollIntoView({ behavior: 'auto', block: 'nearest' }), 60);
      } else if (portraitCard) {
        portraitCard.classList.add('is-active');
      } else {
        const firstCard = listEl.querySelector('.lightbox-thumb-card');
        if (firstCard) firstCard.classList.add('is-active');
      }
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
  lightboxAudioUnmuted = false;
  activeLightboxPersonajeId = null;
  resetImageZoom();

  const charInfoBtn = document.getElementById('lightbox-char-info-btn');
  if (charInfoBtn) charInfoBtn.style.display = 'none';
  const packBtn = document.getElementById('lightbox-pack-btn');
  if (packBtn) packBtn.style.display = 'none';
  activeLightboxItem = null;

  if (document.fullscreenElement || document.webkitFullscreenElement) {
    try {
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } catch (_) {}
  }
  if (!box) return;
  box.classList.remove('open', 'has-sidebar', 'video-fullscreen-active', 'image-fullscreen-active');
  if (holder) {
    const vid = holder.querySelector('video');
    if (vid) {
      try { vid.pause(); vid.src = ''; } catch (_) {}
    }
    holder.innerHTML = '';
  }
  if (listEl) listEl.innerHTML = '';
  updateNavButtonsVisibility();
}

// -----------------------------------------------------------------------------
// Ficha Técnica de Personaje (Acceso Directo desde el Visor)
// -----------------------------------------------------------------------------
async function abrirFichaPersonaje(charId) {
  if (!charId) return;
  const modal = document.getElementById('modal-char-ficha');
  if (!modal) return;

  try {
    const res = await fetch(`/personajes/${charId}`);
    if (!res.ok) throw new Error('No se pudo cargar la información del personaje.');
    const data = await res.json();

    const nameEl = document.getElementById('char-f-name');
    if (nameEl) nameEl.textContent = data.nombre || 'Personaje';

    const imgEl = document.getElementById('char-f-img');
    if (imgEl) imgEl.src = data.imagen_url || '/imagenes/retratos/default.png';

    const descEl = document.getElementById('char-f-desc');
    if (descEl) descEl.textContent = data.caracteristica || 'Sin descripción';

    const puestoEl = document.getElementById('char-f-puesto');
    if (puestoEl) {
      puestoEl.textContent = `#${data.puesto || '-'}`;
      const pts = parseFloat(data.total || 0);
      puestoEl.className = 'tbl-puesto-badge ' + (pts >= 80 ? 'puesto-oro' : pts >= 60 ? 'puesto-plata' : pts >= 40 ? 'puesto-bronce' : 'puesto-normal');
    }

    const gameEl = document.querySelector('#char-f-game span') || document.getElementById('char-f-game');
    if (gameEl) gameEl.textContent = data.juego_nombre || 'Sin juego asignado';

    const totalEl = document.getElementById('char-f-total');
    if (totalEl) totalEl.textContent = (parseFloat(data.total) || 0).toFixed(2);

    const v1 = document.getElementById('char-f-v1');
    if (v1) v1.textContent = data.valor1 || '0';
    const v2 = document.getElementById('char-f-v2');
    if (v2) v2.textContent = data.valor2 || '0';
    const v3 = document.getElementById('char-f-v3');
    if (v3) v3.textContent = data.valor3 || '0';

    const cuerpoEl = document.getElementById('char-f-cuerpo');
    if (cuerpoEl) cuerpoEl.textContent = data.cuerpo || '-';
    const cabelloEl = document.getElementById('char-f-cabello');
    if (cabelloEl) cabelloEl.textContent = data.cabello || '-';
    const pielEl = document.getElementById('char-f-piel');
    if (pielEl) pielEl.textContent = data.piel || '-';

    const tamanoEl = document.getElementById('char-f-tamano');
    if (tamanoEl) tamanoEl.textContent = data.tamano || '-';
    const tetasEl = document.getElementById('char-f-tetas');
    if (tetasEl) tetasEl.textContent = data.tamTetas || '-';
    const culoEl = document.getElementById('char-f-culo');
    if (culoEl) culoEl.textContent = data.tamCulo || '-';

    const linkTabla = document.getElementById('char-f-link-tabla');
    if (linkTabla) linkTabla.href = `/personajes?q=${encodeURIComponent(data.nombre || '')}`;

    modal.style.display = 'flex';
  } catch (err) {
    console.error('Error al abrir ficha técnica:', err);
  }
}

function cerrarFichaPersonaje(e) {
  if (e && e.target && e.target.closest && e.target.closest('.modal-box')) return;
  const modal = document.getElementById('modal-char-ficha');
  if (modal) modal.style.display = 'none';
}

window.abrirFichaPersonaje = abrirFichaPersonaje;
window.cerrarFichaPersonaje = cerrarFichaPersonaje;

window.openLightbox = openLightbox;
window.closeLightbox = closeLightbox;

// -----------------------------------------------------------------------------
// Navegación entre Elementos del Visor (Flechas en Pantalla y Teclado)
// -----------------------------------------------------------------------------
function triggerNavPulse(direction) {
  const btnId = (direction === 'next' || direction === 1) ? 'lightbox-nav-next' : 'lightbox-nav-prev';
  const btn = document.getElementById(btnId);
  if (btn) {
    btn.classList.add('is-pulsing');
    setTimeout(() => btn.classList.remove('is-pulsing'), 220);
  }
}

function updateNavButtonsVisibility() {
  const box = document.getElementById('lightbox');
  const prevBtn = document.getElementById('lightbox-nav-prev');
  const nextBtn = document.getElementById('lightbox-nav-next');
  if (!prevBtn || !nextBtn) return;

  if (!box || !box.classList.contains('open')) {
    prevBtn.style.display = 'none';
    nextBtn.style.display = 'none';
    return;
  }

  let hasMultiple = false;
  if (box.classList.contains('has-sidebar')) {
    const listEl = document.getElementById('lightbox-destacados-list');
    const count = listEl ? listEl.querySelectorAll('.lightbox-thumb-card').length : 0;
    hasMultiple = count > 1;
  } else {
    const gridCards = document.querySelectorAll('#gallery-grid .g-item');
    hasMultiple = gridCards.length > 1;
  }

  prevBtn.style.display = hasMultiple ? 'flex' : 'none';
  nextBtn.style.display = hasMultiple ? 'flex' : 'none';
}

function navigateLightbox(direction) {
  const box = document.getElementById('lightbox');
  if (!box || !box.classList.contains('open')) return;

  // CASO 1: Visor con barra lateral de momentos destacados (Sidebar activo)
  if (box.classList.contains('has-sidebar')) {
    const listEl = document.getElementById('lightbox-destacados-list');
    if (!listEl) return;
    const cards = Array.from(listEl.querySelectorAll('.lightbox-thumb-card'));
    if (cards.length <= 1) return;

    let currentIdx = cards.findIndex(c => c.classList.contains('is-active'));
    if (currentIdx === -1) currentIdx = 0;

    let newIndex = currentIdx;
    if (direction === 'next' || direction === 1) {
      newIndex = (currentIdx + 1) % cards.length;
    } else if (direction === 'prev' || direction === -1) {
      newIndex = (currentIdx - 1 + cards.length) % cards.length;
    }

    if (newIndex !== currentIdx && cards[newIndex]) {
      triggerNavPulse(direction);
      activateThumbCard(cards[newIndex], true);
    }
    return;
  }

  // CASO 2: Visor estándar sin barra lateral (navegar elementos de la galería general)
  const gridCards = Array.from(document.querySelectorAll('#gallery-grid .g-item'));
  if (gridCards.length > 1 && typeof window._activeGalleryIndex === 'number' && window._activeGalleryIndex >= 0) {
    let nextGridIdx = window._activeGalleryIndex;
    if (direction === 'next' || direction === 1) {
      nextGridIdx = (window._activeGalleryIndex + 1) % gridCards.length;
    } else if (direction === 'prev' || direction === -1) {
      nextGridIdx = (window._activeGalleryIndex - 1 + gridCards.length) % gridCards.length;
    }
    if (nextGridIdx !== window._activeGalleryIndex && gridCards[nextGridIdx]) {
      triggerNavPulse(direction);
      gridCards[nextGridIdx].click();
    }
  }
}

// Event Listeners para botones de navegación flotantes en pantalla (< y >)
const navPrevBtn = document.getElementById('lightbox-nav-prev');
const navNextBtn = document.getElementById('lightbox-nav-next');

if (navPrevBtn) {
  navPrevBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    navigateLightbox('prev');
  });
}

if (navNextBtn) {
  navNextBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    navigateLightbox('next');
  });
}

// Desvanecimiento suave cuando el cursor está inactivo en el área del visor
let navIdleTimer = null;
const mainEl = document.getElementById('lightbox-main');
if (mainEl) {
  const resetNavIdle = () => {
    if (navPrevBtn) navPrevBtn.classList.remove('is-idle');
    if (navNextBtn) navNextBtn.classList.remove('is-idle');
    clearTimeout(navIdleTimer);
    navIdleTimer = setTimeout(() => {
      const box = document.getElementById('lightbox');
      if (box && box.classList.contains('open')) {
        if (navPrevBtn) navPrevBtn.classList.add('is-idle');
        if (navNextBtn) navNextBtn.classList.add('is-idle');
      }
    }, 2800);
  };
  mainEl.addEventListener('mousemove', resetNavIdle);
  mainEl.addEventListener('touchstart', resetNavIdle, { passive: true });
}

// -----------------------------------------------------------------------------
// Gestos Táctiles (Swipe Horizontal en Pantallas Táctiles y Móviles)
// -----------------------------------------------------------------------------
(function initTouchSwipe() {
  const mainEl = document.getElementById('lightbox-main');
  const mediaEl = document.getElementById('lightbox-media');
  if (!mainEl) return;

  let startX = 0;
  let startY = 0;
  let currentX = 0;
  let currentY = 0;
  let startTime = 0;
  let isSwiping = false;
  let isHorizontal = false;

  const SWIPE_THRESHOLD = 45; // Mínimo de desplazamiento horizontal en px para accionar
  const MAX_RESISTANCE = 60;  // Límite de desplazamiento visual elástico en px

  mainEl.addEventListener('touchstart', (e) => {
    const box = document.getElementById('lightbox');
    if (!box || !box.classList.contains('open')) return;

    // No interceptar si el toque inicia en controles, modal o en la barra lateral
    if (e.target.closest('button, a, input, textarea, .lightbox-sidebar, .lightbox-action-pill, .modal-overlay')) {
      isSwiping = false;
      return;
    }

    // Si la imagen tiene zoom activo (> 1.05), no navegar por swipe para permitir desplazamiento libre
    if (typeof imgZoomState !== 'undefined' && imgZoomState.scale > 1.05) {
      isSwiping = false;
      return;
    }

    if (e.touches.length === 1) {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      currentX = startX;
      currentY = startY;
      startTime = Date.now();
      isSwiping = true;
      isHorizontal = false;
      if (mediaEl) {
        mediaEl.style.transition = 'none';
      }
    }
  }, { passive: true });

  mainEl.addEventListener('touchmove', (e) => {
    if (!isSwiping || e.touches.length !== 1) return;

    currentX = e.touches[0].clientX;
    currentY = e.touches[0].clientY;
    const diffX = currentX - startX;
    const diffY = currentY - startY;

    // Determinar si el gesto es principalmente horizontal
    if (!isHorizontal) {
      if (Math.abs(diffX) > 10 || Math.abs(diffY) > 10) {
        if (Math.abs(diffX) > Math.abs(diffY) * 1.15) {
          isHorizontal = true;
        } else {
          isSwiping = false; // Es desplazamiento vertical, cancelar swipe horizontal
          return;
        }
      }
    }

    if (isHorizontal && mediaEl) {
      // Efecto elástico con resistencia táctil en tiempo real
      const clampedX = Math.sign(diffX) * Math.min(MAX_RESISTANCE, Math.abs(diffX) * 0.35);
      mediaEl.style.transform = `translateX(${clampedX}px)`;
    }
  }, { passive: true });

  const endSwipe = () => {
    if (!isSwiping) return;
    isSwiping = false;

    if (mediaEl) {
      mediaEl.style.transition = 'transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1)';
      mediaEl.style.transform = 'translateX(0)';
      setTimeout(() => {
        if (mediaEl) mediaEl.style.transition = '';
      }, 250);
    }

    if (!isHorizontal) return;

    const diffX = currentX - startX;
    const diffY = currentY - startY;
    const elapsedTime = Date.now() - startTime;

    // Condición de swipe válido: distancia suficiente, predominantemente horizontal y en tiempo adecuado
    if (Math.abs(diffX) >= SWIPE_THRESHOLD && Math.abs(diffX) > Math.abs(diffY) * 1.15 && elapsedTime < 800) {
      if (diffX < 0) {
        // Deslizar hacia la izquierda -> Avanzar al siguiente elemento
        navigateLightbox('next');
      } else {
        // Deslizar hacia la derecha -> Retroceder al elemento anterior
        navigateLightbox('prev');
      }
    }
  };

  mainEl.addEventListener('touchend', endSwipe, { passive: true });
  mainEl.addEventListener('touchcancel', endSwipe, { passive: true });
})();

// -----------------------------------------------------------------------------
// Controlador de Atajos de Teclado (Escape, Espacio, M, F y Flechas de Navegación)
// -----------------------------------------------------------------------------
document.addEventListener('keydown', e => {
  const box = document.getElementById('lightbox');
  if (!box || !box.classList.contains('open')) return;

  // ESC: salir de pantalla completa o cerrar ficha o cerrar visor
  if (e.key === 'Escape') {
    const fichaModal = document.getElementById('modal-char-ficha');
    if (fichaModal && fichaModal.style.display === 'flex') {
      cerrarFichaPersonaje();
      return;
    }
    if (box.classList.contains('video-fullscreen-active') || box.classList.contains('image-fullscreen-active')) {
      box.classList.remove('video-fullscreen-active', 'image-fullscreen-active');
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        try {
          if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        } catch (_) {}
      }
      return;
    }
    closeLightbox(null, true);
    return;
  }

  // Si el usuario está enfocado en un campo de texto o formulario, no intervenir
  const activeEl = document.activeElement;
  if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable)) {
    return;
  }

  // Barra espaciadora: Reproducir o Pausar el video actual
  if (e.key === ' ' || e.code === 'Space') {
    const vid = box.querySelector('#lightbox-media video');
    if (vid) {
      e.preventDefault();
      if (vid.paused) {
        vid.play().catch(() => {});
      } else {
        vid.pause();
      }
    }
    return;
  }

  // Tecla 'M' o 'm': Activar o silenciar audio del video
  if (e.key === 'm' || e.key === 'M') {
    const audioBtn = box.querySelector('.lightbox-audio-btn');
    if (audioBtn) {
      e.preventDefault();
      audioBtn.click();
    }
    return;
  }

  // Tecla 'F' o 'f': Alternar pantalla completa
  if (e.key === 'f' || e.key === 'F') {
    const fsBtn = box.querySelector('.lightbox-fs-btn');
    if (fsBtn) {
      e.preventDefault();
      fsBtn.click();
    }
    return;
  }

  // Navegación con Flechas del Teclado
  const arrowKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
  if (!arrowKeys.includes(e.key)) return;

  // Flechas horizontales (Izquierda / Derecha): Avanzar o Retroceder
  if (e.key === 'ArrowRight') {
    e.preventDefault();
    navigateLightbox('next');
    return;
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    navigateLightbox('prev');
    return;
  }

  // Flechas verticales (Arriba / Abajo): Navegación 2D por filas en la barra de destacados
  if (box.classList.contains('has-sidebar') && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
    const listEl = document.getElementById('lightbox-destacados-list');
    if (!listEl) return;
    const cards = Array.from(listEl.querySelectorAll('.lightbox-thumb-card'));
    if (cards.length === 0) return;

    e.preventDefault();

    let currentIdx = cards.findIndex(c => c.classList.contains('is-active'));
    if (currentIdx === -1) currentIdx = 0;

    let cols = 1;
    try {
      const comp = window.getComputedStyle(listEl);
      if (comp.display === 'grid') {
        const gtc = comp.gridTemplateColumns;
        if (gtc && gtc !== 'none') {
          const parts = gtc.trim().split(/\s+/).filter(Boolean);
          if (parts.length > 0) cols = parts.length;
        }
      }
    } catch (_) {
      cols = 2;
    }

    let newIndex = currentIdx;

    if (e.key === 'ArrowDown') {
      if (cols > 1) {
        if (currentIdx + cols < cards.length) {
          newIndex = currentIdx + cols;
        } else if (currentIdx < cards.length - 1) {
          newIndex = cards.length - 1;
        }
      } else {
        newIndex = (currentIdx + 1) % cards.length;
      }
    } else if (e.key === 'ArrowUp') {
      if (cols > 1) {
        if (currentIdx - cols >= 0) {
          newIndex = currentIdx - cols;
        }
      } else {
        newIndex = (currentIdx - 1 + cards.length) % cards.length;
      }
    }

    if (newIndex !== currentIdx && cards[newIndex]) {
      activateThumbCard(cards[newIndex], true);
    }
    return;
  }
});
