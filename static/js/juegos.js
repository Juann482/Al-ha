// Utilidad para escapar cadenas en HTML
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Control de Paginación y Filtrado Interactivo de la Tabla de Juegos
  const searchInput = document.getElementById('table-search');
  const tableBody = document.getElementById('table-body');
  const rowsCount = document.getElementById('rows-count');
  const pageSizeSelect = document.getElementById('page-size-select');
  const tablePager = document.getElementById('table-pager');
  const rangeStart = document.getElementById('range-start');
  const rangeEnd = document.getElementById('range-end');
  const totalCountEl = document.getElementById('total-count');

  let allRows = tableBody ? Array.from(tableBody.querySelectorAll('tr')) : [];
  let filteredRows = allRows.slice();
  let currentPage = 1;
  let pageSize = 25;

  function renderPagination() {
    const totalItems = filteredRows.length;
    const actualPageSize = pageSize === 'all' ? Math.max(1, totalItems) : parseInt(pageSize, 10);
    const totalPages = Math.max(1, Math.ceil(totalItems / actualPageSize));

    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    const startIdx = (currentPage - 1) * actualPageSize;
    const endIdx = pageSize === 'all' ? totalItems : Math.min(startIdx + actualPageSize, totalItems);

    // Ocultar únicamente las filas que estaban visibles para evitar repintado innecesario
    allRows.forEach(r => {
      if (r.style.display !== 'none') {
        r.style.display = 'none';
      }
    });

    // Mostrar únicamente las filas de la página activa
    for (let i = startIdx; i < endIdx; i++) {
      if (filteredRows[i]) {
        filteredRows[i].style.display = '';
      }
    }

    // Actualizar etiquetas de rango
    if (rangeStart) rangeStart.textContent = totalItems > 0 ? (startIdx + 1) : 0;
    if (rangeEnd) rangeEnd.textContent = endIdx;
    if (totalCountEl) totalCountEl.textContent = totalItems;
    if (rowsCount) {
      rowsCount.textContent = `Mostrando ${endIdx - startIdx} de ${totalItems} registros`;
    }

    // Renderizar botones numéricos y controles
    renderPagerControls(totalPages);
  }

  function renderPagerControls(totalPages) {
    if (!tablePager) return;
    tablePager.innerHTML = '';

    if (totalPages <= 1) {
      return;
    }

    // Botón Primera página «
    const btnFirst = document.createElement('button');
    btnFirst.innerHTML = '&laquo;';
    btnFirst.title = 'Primera página';
    btnFirst.disabled = currentPage === 1;
    btnFirst.addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage = 1;
        renderPagination();
      }
    });
    tablePager.appendChild(btnFirst);

    // Botón Anterior ‹
    const btnPrev = document.createElement('button');
    btnPrev.innerHTML = '&lsaquo;';
    btnPrev.title = 'Página anterior';
    btnPrev.disabled = currentPage === 1;
    btnPrev.addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage--;
        renderPagination();
      }
    });
    tablePager.appendChild(btnPrev);

    // Números de página con elipsis
    const pagesToShow = getPageNumbers(currentPage, totalPages);
    pagesToShow.forEach(p => {
      if (p === '...') {
        const span = document.createElement('span');
        span.className = 'pager-ellipsis';
        span.textContent = '…';
        tablePager.appendChild(span);
      } else {
        const btn = document.createElement('button');
        btn.textContent = p;
        if (p === currentPage) {
          btn.classList.add('on');
          btn.setAttribute('aria-current', 'page');
        }
        btn.addEventListener('click', () => {
          if (currentPage !== p) {
            currentPage = p;
            renderPagination();
          }
        });
        tablePager.appendChild(btn);
      }
    });

    // Botón Siguiente ›
    const btnNext = document.createElement('button');
    btnNext.innerHTML = '&rsaquo;';
    btnNext.title = 'Página siguiente';
    btnNext.disabled = currentPage === totalPages;
    btnNext.addEventListener('click', () => {
      if (currentPage < totalPages) {
        currentPage++;
        renderPagination();
      }
    });
    tablePager.appendChild(btnNext);

    // Botón Última página »
    const btnLast = document.createElement('button');
    btnLast.innerHTML = '&raquo;';
    btnLast.title = 'Última página';
    btnLast.disabled = currentPage === totalPages;
    btnLast.addEventListener('click', () => {
      if (currentPage < totalPages) {
        currentPage = totalPages;
        renderPagination();
      }
    });
    tablePager.appendChild(btnLast);
  }

  function getPageNumbers(current, total) {
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    const pages = [1];
    if (current > 3) {
      pages.push('...');
    }
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    if (current < total - 2) {
      pages.push('...');
    }
    pages.push(total);
    return pages;
  }

  // Filtrado en vivo por texto con debounce suave
  let juegosSearchDebounce = null;
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase().trim();
      clearTimeout(juegosSearchDebounce);
      juegosSearchDebounce = setTimeout(() => {
        if (!q) {
          filteredRows = allRows.slice();
        } else {
          filteredRows = allRows.filter(r => (r.dataset.name || '').includes(q));
        }
        currentPage = 1;
        renderPagination();
      }, 60);
    });
  }

  // Cambio de tamaño de página
  if (pageSizeSelect) {
    pageSizeSelect.addEventListener('change', (e) => {
      pageSize = e.target.value;
      currentPage = 1;
      renderPagination();
    });
  }

  // Ordenación interactiva de columnas
  document.querySelectorAll('thead th[data-sort]').forEach(th => {
    th.addEventListener('click', () => {
      const key = th.getAttribute('data-sort');
      const curDir = th.getAttribute('data-direction') || 'asc';
      const newDir = curDir === 'asc' ? 'desc' : 'asc';

      document.querySelectorAll('thead th[data-sort]').forEach(other => {
        other.removeAttribute('data-direction');
      });
      th.setAttribute('data-direction', newDir);

      filteredRows.sort((a, b) => {
        let valA, valB;
        if (key === 'puesto') {
          valA = parseInt(a.dataset.puesto || '999999', 10);
          valB = parseInt(b.dataset.puesto || '999999', 10);
          return newDir === 'asc' ? valA - valB : valB - valA;
        } else if (key === 'puntos') {
          valA = parseFloat(a.dataset.puntos || '0');
          valB = parseFloat(b.dataset.puntos || '0');
          return newDir === 'asc' ? valA - valB : valB - valA;
        } else if (key === 'calificacion') {
          valA = parseFloat(a.dataset.calificacion || '0');
          valB = parseFloat(b.dataset.calificacion || '0');
          return newDir === 'asc' ? valA - valB : valB - valA;
        } else if (key === 'personajes') {
          valA = parseInt(a.dataset.personajes || '0', 10);
          valB = parseInt(b.dataset.personajes || '0', 10);
          return newDir === 'asc' ? valA - valB : valB - valA;
        } else if (key === 'jugados') {
          valA = parseInt(a.dataset.jugados || '0', 10);
          valB = parseInt(b.dataset.jugados || '0', 10);
          return newDir === 'asc' ? valA - valB : valB - valA;
        } else {
          valA = (a.dataset.name || '').toLowerCase();
          valB = (b.dataset.name || '').toLowerCase();
          return newDir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
      });

      const fragment = document.createDocumentFragment();
      filteredRows.forEach(r => fragment.appendChild(r));
      tableBody.appendChild(fragment);
      allRows = Array.from(tableBody.children);
      renderPagination();
    });
  });

  // Inicializar paginación
  renderPagination();

  // ==========================================
  // Modal de Personajes del Juego
  // ==========================================
  let activeGameFilteredName = '';

  async function abrirModalPersonajesJuego(target, juegoNombreParam) {
    let juegoId, juegoNombre;
    let el = null;
    if (target) {
      if (target.nodeType === 1) {
        el = target.closest('[data-juego-id]') || target;
      } else if (target.target && target.target.nodeType === 1) {
        el = target.target.closest('[data-juego-id]') || target.target;
      }
    }

    if (el && el.dataset && el.dataset.juegoId) {
      juegoId = el.dataset.juegoId;
      juegoNombre = el.dataset.juegoNombre || '';
    } else if (target && typeof target === 'object' && !target.nodeType) {
      juegoId = target.id || target.juegoId;
      juegoNombre = target.nombre || target.juegoNombre || '';
    } else {
      juegoId = target;
      juegoNombre = juegoNombreParam || '';
    }

    activeGameFilteredName = juegoNombre;
    const modal = document.getElementById('modal-personajes');
    const titleName = document.getElementById('modal-game-name');
    const countEl = document.getElementById('modal-game-char-count');
    const bodyEl = document.getElementById('modal-game-char-body');

    if (titleName) titleName.textContent = juegoNombre;
    if (countEl) countEl.textContent = '...';
    if (bodyEl) {
      bodyEl.innerHTML = `
        <div style="text-align:center; padding:32px 0; color:var(--text-3); font-size:13px;">
          <i class="fa-solid fa-spinner fa-spin" style="font-size:24px; margin-bottom:12px; display:block; color:#818cf8;"></i>
          Cargando personajes de ${juegoNombre}...
        </div>
      `;
    }
    if (modal) modal.classList.add('open');

    try {
      const res = await fetch(`/personajes/juego/${juegoId}?ranking=true`, { cache: 'no-store' });
      const data = await res.json();
      const items = Array.isArray(data) ? data : [];
      if (countEl) countEl.textContent = items.length;

      if (items.length === 0) {
        bodyEl.innerHTML = `
          <div style="text-align:center; padding:40px 16px; color:var(--text-3); font-size:13px;">
            <i class="fa-solid fa-user-slash" style="font-size:32px; opacity:0.35; margin-bottom:12px; display:block;"></i>
            Este juego no tiene personajes registrados actualmente.
          </div>
        `;
      } else {
        function escapeHtml(str) {
          if (!str) return '';
          return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
        }

        function getStarsHtml(total) {
          const pts = parseFloat(total || 0);
          if (pts >= 80) {
            return '<i class="fa-solid fa-star star-gold"></i><i class="fa-solid fa-star star-gold"></i><i class="fa-solid fa-star star-gold"></i><i class="fa-solid fa-star star-gold"></i><i class="fa-solid fa-star star-gold"></i>';
          } else if (pts >= 60) {
            return '<i class="fa-solid fa-star star-silver"></i><i class="fa-solid fa-star star-silver"></i><i class="fa-solid fa-star star-silver"></i><i class="fa-solid fa-star star-silver"></i><i class="fa-regular fa-star star-muted"></i>';
          } else if (pts >= 40) {
            return '<i class="fa-solid fa-star star-bronze"></i><i class="fa-solid fa-star star-bronze"></i><i class="fa-solid fa-star star-bronze"></i><i class="fa-regular fa-star star-muted"></i><i class="fa-regular fa-star star-muted"></i>';
          } else if (pts >= 20) {
            return '<i class="fa-solid fa-star star-accent"></i><i class="fa-solid fa-star star-accent"></i><i class="fa-regular fa-star star-muted"></i><i class="fa-regular fa-star star-muted"></i><i class="fa-regular fa-star star-muted"></i>';
          } else {
            return '<i class="fa-solid fa-star star-accent"></i><i class="fa-regular fa-star star-muted"></i><i class="fa-regular fa-star star-muted"></i><i class="fa-regular fa-star star-muted"></i><i class="fa-regular fa-star star-muted"></i>';
          }
        }

        let listHtml = '<div class="modal-char-list">';
        items.forEach(p => {
          const imgUrl = p.imagen_url || '/imagenes/retratos/default.png';
          const pts = parseFloat(p.total || 0);
          const puestoClass = pts >= 80 ? 'puesto-oro' : pts >= 60 ? 'puesto-plata' : pts >= 40 ? 'puesto-bronce' : 'puesto-normal';
          const charName = escapeHtml(p.nombre);
          const hasDesc = p.caracteristica && 
            !p.caracteristica.includes('Sin descripci') && 
            !p.caracteristica.includes('Ã') && 
            p.caracteristica.trim() !== '' && 
            p.caracteristica.trim() !== '-';
          const cleanDesc = hasDesc ? escapeHtml(p.caracteristica) : '';
          const starsHtml = getStarsHtml(pts);

          listHtml += `
            <div class="modal-char-row">
              <!-- Puesto con medalla a la izquierda para rápida identificación en lista -->
              <div class="modal-char-rank" data-tooltip="Puesto ${p.puesto}">
                <div class="tbl-puesto-badge ${puestoClass}">
                  <i class="fa-solid fa-medal tbl-puesto-medal"></i>
                  <span class="tbl-puesto-num">${p.puesto}</span>
                </div>
              </div>

              <!-- Foto del personaje más grande y visible con zoom hover y visor lightbox -->
              <div 
                class="modal-char-avatar-wrap" 
                onclick="openLightbox('${imgUrl}', 'image')" 
                data-tooltip="Ampliar foto de ${charName}"
              >
                <img 
                  src="${imgUrl}" 
                  alt="${charName}" 
                  class="modal-char-avatar-img"
                  onerror="this.onerror=null;this.src='/imagenes/retratos/default.png';"
                >
                <div class="modal-char-avatar-zoom">
                  <i class="fa-solid fa-expand"></i>
                </div>
              </div>

              <!-- Información detallada del personaje -->
              <div class="modal-char-details">
                <div class="modal-char-header">
                  <strong class="modal-char-name">${charName}</strong>
                  <div class="modal-char-stars" data-tooltip="Calificación: ${p.total} pts">
                    ${starsHtml}
                  </div>
                  ${cleanDesc ? `<div class="modal-char-desc">${cleanDesc}</div>` : ''}
                </div>
                <div class="modal-char-metrics">
                  <span class="modal-char-score">${p.total} pts</span>
                  <span class="modal-char-v-pill">V1: <strong>${p.valor1 || 0}%</strong></span>
                  <span class="modal-char-v-pill">V2: <strong>${p.valor2 || 0}%</strong></span>
                  <span class="modal-char-v-pill">V3: <strong>${p.valor3 || 0}%</strong></span>
                  ${p.cuerpo && p.cuerpo !== '-' ? `<span class="modal-char-attr-pill"><i class="fa-solid fa-person"></i> ${escapeHtml(p.cuerpo)}</span>` : ''}
                </div>
              </div>

              <!-- Acciones directas -->
              <div class="modal-char-actions">
                <a 
                  href="/personajes?q=${encodeURIComponent(p.nombre)}" 
                  class="tbl-action-btn action-info" 
                  data-tooltip="Ver en Ranking de Personajes"
                  aria-label="Ver en tabla"
                >
                  <i class="fa-solid fa-arrow-up-right-from-square"></i>
                </a>
                <a 
                  href="/galeria?q=${encodeURIComponent(p.nombre)}" 
                  class="tbl-action-btn action-gallery" 
                  data-tooltip="Buscar en Galería"
                  aria-label="Galería"
                >
                  <i class="fa-solid fa-images"></i>
                </a>
                <button 
                  type="button" 
                  class="tbl-action-btn action-delete" 
                  data-tooltip="Eliminar personaje"
                  onclick="eliminarPersonajeDesdeModalJuego('${p.id}', '${charName}', '${juegoId}', '${escapeHtml(juegoNombre)}')"
                  aria-label="Eliminar personaje"
                >
                  <i class="fa-solid fa-trash-can"></i>
                </button>
              </div>
            </div>
          `;
        });
        listHtml += '</div>';
        bodyEl.innerHTML = listHtml;
      }
    } catch (err) {
      if (bodyEl) {
        bodyEl.innerHTML = `
          <div style="text-align:center; padding:32px 16px; color:#ef4444; font-size:13px;">
            <i class="fa-solid fa-triangle-exclamation" style="font-size:24px; margin-bottom:10px; display:block;"></i>
            No se pudieron cargar los personajes de este juego.
          </div>
        `;
      }
    }
  }

  function cerrarModalPersonajes(e) {
    if (e && e.target !== e.currentTarget && !e.target.closest('.modal-header button') && !e.target.closest('.modal-footer button')) {
      return;
    }
    const modal = document.getElementById('modal-personajes');
    if (modal) modal.classList.remove('open');
  }

  function irATablasPersonajes() {
    if (activeGameFilteredName) {
      location.href = `/personajes?q=${encodeURIComponent(activeGameFilteredName)}`;
    } else {
      location.href = '/personajes';
    }
  }

  // ==========================================
  // ==========================================
  // Gestión de Portada y Modales de Juego
  // ==========================================
  let portadaEditSeleccionada = null;
  let portadaNewSeleccionada = null;

  function manejarCambioPortadaJuego(input) {
    if (input.files && input.files[0]) {
      const file = input.files[0];
      if (!file.type.startsWith('image/')) {
        alert('Por favor selecciona un archivo de imagen válido.');
        return;
      }
      portadaEditSeleccionada = file;
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = document.getElementById('edit-juego-portada-preview');
        if (img) img.src = e.target.result;
        const badge = document.getElementById('edit-juego-cover-changed');
        if (badge) badge.style.display = 'inline-flex';
        const resetBtn = document.getElementById('edit-juego-cover-reset');
        if (resetBtn) resetBtn.style.display = 'inline-flex';
      };
      reader.readAsDataURL(file);
    }
  }

  function descartarCambioPortadaJuego() {
    portadaEditSeleccionada = null;
    const input = document.getElementById('edit-juego-file-input');
    if (input) input.value = '';
    const orig = document.getElementById('edit-juego-original-img')?.value || '/imagenes/retratos/default.png';
    const img = document.getElementById('edit-juego-portada-preview');
    if (img) img.src = orig;
    const badge = document.getElementById('edit-juego-cover-changed');
    if (badge) badge.style.display = 'none';
    const resetBtn = document.getElementById('edit-juego-cover-reset');
    if (resetBtn) resetBtn.style.display = 'none';
  }

  function manejarCambioPortadaNuevoJuego(input) {
    if (input.files && input.files[0]) {
      const file = input.files[0];
      if (!file.type.startsWith('image/')) {
        alert('Por favor selecciona un archivo de imagen válido.');
        return;
      }
      portadaNewSeleccionada = file;
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = document.getElementById('new-juego-cover-preview');
        const prompt = document.getElementById('new-juego-cover-prompt');
        const actions = document.getElementById('new-juego-cover-actions');
        if (img) {
          img.src = e.target.result;
          img.style.display = 'block';
        }
        if (prompt) prompt.style.display = 'none';
        if (actions) actions.style.display = 'flex';
      };
      reader.readAsDataURL(file);
    }
  }

  function removerPortadaNuevoJuego() {
    portadaNewSeleccionada = null;
    const input = document.getElementById('new-juego-file-input');
    if (input) input.value = '';
    const img = document.getElementById('new-juego-cover-preview');
    const prompt = document.getElementById('new-juego-cover-prompt');
    const actions = document.getElementById('new-juego-cover-actions');
    if (img) {
      img.src = '';
      img.style.display = 'none';
    }
    if (prompt) prompt.style.display = 'flex';
    if (actions) actions.style.display = 'none';
  }

  // ==========================================
  // ==========================================
  // Modal de Edición de Juego con Guardado en Caliente
  // ==========================================
  function escapeAttr(str) {
    if (!str) return '';
    return String(str)
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/"/g, '&quot;');
  }

  function generarEstrellasJuegoHTML(calif) {
    const c = parseFloat(calif) || 0;
    if (c >= 4.8) {
      return `
        <i class="fa-solid fa-star star-gold"></i>
        <i class="fa-solid fa-star star-gold"></i>
        <i class="fa-solid fa-star star-gold"></i>
        <i class="fa-solid fa-star star-gold"></i>
        <i class="fa-solid fa-star star-gold"></i>
      `;
    } else if (c >= 3.8) {
      return `
        <i class="fa-solid fa-star star-silver"></i>
        <i class="fa-solid fa-star star-silver"></i>
        <i class="fa-solid fa-star star-silver"></i>
        <i class="fa-solid fa-star star-silver"></i>
        <i class="fa-regular fa-star star-muted"></i>
      `;
    } else if (c >= 2.8) {
      return `
        <i class="fa-solid fa-star star-bronze"></i>
        <i class="fa-solid fa-star star-bronze"></i>
        <i class="fa-solid fa-star star-bronze"></i>
        <i class="fa-regular fa-star star-muted"></i>
        <i class="fa-regular fa-star star-muted"></i>
      `;
    } else {
      return `
        <i class="fa-solid fa-star star-accent"></i>
        <i class="fa-solid fa-star star-accent"></i>
        <i class="fa-regular fa-star star-muted"></i>
        <i class="fa-regular fa-star star-muted"></i>
        <i class="fa-regular fa-star star-muted"></i>
      `;
    }
  }

  function mostrarToast(mensaje, tipo = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast-item toast-${tipo}`;
    const icon = tipo === 'success' ? 'fa-circle-check' : 'fa-triangle-exclamation';
    toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${mensaje}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.transform = 'translateY(16px)';
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 250);
    }, 3200);
  }

  function actualizarCalculoEdicionJuegoEnVivo() {
    const nombreInput = document.getElementById('edit-juego-nombre');
    const califInput = document.getElementById('edit-juego-calif');
    const estadoSelect = document.getElementById('edit-juego-estado');

    const nombreVal = nombreInput ? (nombreInput.value.trim() || 'Nombre del juego') : 'Nombre del juego';
    let califVal = califInput ? parseFloat(califInput.value) : 0;
    if (isNaN(califVal)) califVal = 0;
    califVal = Math.min(5, Math.max(0, califVal));

    const estadoVal = estadoSelect ? (estadoSelect.value || 'en proceso').toLowerCase().trim() : 'en proceso';

    const liveName = document.getElementById('edit-juego-live-name');
    if (liveName) liveName.textContent = nombreVal;

    const liveCalif = document.getElementById('edit-juego-live-calif');
    if (liveCalif) liveCalif.textContent = califVal.toFixed(1);

    const liveStars = document.getElementById('edit-juego-live-stars');
    if (liveStars) liveStars.innerHTML = generarEstrellasJuegoHTML(califVal);

    const liveEstado = document.getElementById('edit-juego-live-estado-badge');
    if (liveEstado) {
      let icon = '<i class="fa-solid fa-hourglass-half"></i> En proceso';
      let estCls = 'estado-en-proceso';
      if (estadoVal === 'finalizado') {
        icon = '<i class="fa-solid fa-circle-check"></i> Finalizado';
        estCls = 'estado-finalizado';
      } else if (estadoVal === 'olvidado') {
        icon = '<i class="fa-solid fa-box-archive"></i> Olvidado';
        estCls = 'estado-olvidado';
      }
      liveEstado.innerHTML = `<span class="juego-estado-badge ${estCls}">${icon}</span>`;
    }
  }

  function actualizarFilaJuegoEnCaliente(data, payload) {
    const rowId = `juego-row-${data.id}`;
    const row = document.getElementById(rowId) || document.querySelector(`tr[data-id="${data.id}"]`);
    if (!row) return;

    const nombre = data.nombre || payload.nombre;
    const puesto = data.puesto || payload.puesto;
    const calificacion = (typeof data.calificacion === 'number') ? data.calificacion : parseFloat(payload.calificacion || 0);
    const calidad = (typeof data.calidad === 'number') ? data.calidad : parseInt(payload.calidad !== undefined ? payload.calidad : 80, 10);
    const vJugados = (typeof data.vJugados === 'number') ? data.vJugados : parseInt(payload.vJugados || 0, 10);
    const estado = (data.estado || payload.estado || 'en proceso').toLowerCase().trim();
    const enlaceAlbum = data.enlaceAlbum !== undefined ? data.enlaceAlbum : payload.enlaceAlbum;
    const enlaceDrive = data.enlaceDrive !== undefined ? data.enlaceDrive : payload.enlaceDrive;
    const imagenUrl = data.imagen_url || payload.imagen_url;

    // 1. Actualizar atributos data-* en la fila para filtros y búsqueda
    const currentNameData = row.getAttribute('data-name') || '';
    const emailMatch = currentNameData.match(/[\w.-]+@[\w.-]+\.\w+/);
    const emailSuffix = emailMatch ? ' ' + emailMatch[0] : '';
    row.setAttribute('data-name', `${nombre.toLowerCase()}${emailSuffix}`);
    row.setAttribute('data-puesto', puesto);
    row.setAttribute('data-calificacion', calificacion);
    row.setAttribute('data-calidad', calidad);
    row.setAttribute('data-jugados', vJugados);
    row.setAttribute('data-estado', estado);

    // 2. Actualizar Puesto
    const puestoNumEl = row.querySelector('.tbl-puesto-num');
    if (puestoNumEl) puestoNumEl.textContent = puesto;

    // 3. Actualizar Portada / Imagen
    const coverImg = row.querySelector('.tbl-cover-img');
    const coverBox = row.querySelector('.tbl-cover-box');
    if (imagenUrl) {
      const cacheBustUrl = imagenUrl.includes('?') ? `${imagenUrl}&t=${Date.now()}` : `${imagenUrl}?t=${Date.now()}`;
      if (coverImg) {
        coverImg.src = cacheBustUrl;
        coverImg.alt = nombre;
      }
      if (coverBox) {
        coverBox.dataset.imgUrl = imagenUrl;
        coverBox.setAttribute('onclick', "openLightbox(this.dataset.imgUrl, 'image')");
      }
    }

    // 4. Actualizar Nombre y Píldora de Calidad del Juego
    const nameEl = row.querySelector('.tbl-personaje-name');
    if (nameEl) {
      nameEl.innerHTML = `
        <span>${escapeHtml(nombre)}</span>
        <span class="tbl-calidad-pill" data-tooltip="Calidad gráfica del juego: ${calidad}% (se asigna a sus personajes como Valor 1)" style="display:inline-flex; align-items:center; gap:3px; font-size:10.5px; padding:1px 6px; border-radius:4px; background:rgba(56,189,248,0.12); color:#38bdf8; font-weight:600;"><i class="fa-solid fa-chart-simple" style="font-size:9.5px;"></i> ${calidad}%</span>
      `;
    }

    // 5. Actualizar Estado Badge
    const estadoBadge = row.querySelector('.flipper-estado .juego-estado-badge');
    if (estadoBadge) {
      let icon = '<i class="fa-solid fa-hourglass-half"></i> En proceso';
      let estCls = 'estado-en-proceso';
      let estTitle = 'En proceso';
      if (estado === 'finalizado') {
        icon = '<i class="fa-solid fa-circle-check"></i> Finalizado';
        estCls = 'estado-finalizado';
        estTitle = 'Finalizado';
      } else if (estado === 'olvidado') {
        icon = '<i class="fa-solid fa-box-archive"></i> Olvidado';
        estCls = 'estado-olvidado';
        estTitle = 'Olvidado';
      }
      estadoBadge.className = `juego-estado-badge ${estCls}`;
      estadoBadge.setAttribute('data-tooltip', `Estado: ${estTitle}`);
      estadoBadge.innerHTML = icon;
    }

    // 6. Actualizar Calificación del Juego (buscar celda con / 5.0)
    const califCells = row.querySelectorAll('.total-rating-cell');
    califCells.forEach(cell => {
      const unit = cell.querySelector('.score-unit');
      if (unit && unit.textContent.includes('5.0')) {
        const starsRow = cell.querySelector('.tbl-stars-row');
        if (starsRow) {
          starsRow.innerHTML = generarEstrellasJuegoHTML(calificacion);
          starsRow.setAttribute('data-tooltip', `Calificación: ${calificacion.toFixed(1)} / 5.0`);
        }
        const scoreNum = cell.querySelector('.score-num');
        if (scoreNum) scoreNum.textContent = calificacion.toFixed(1);
      } else if (unit && unit.textContent.includes('pts') && data.puntos !== undefined) {
        const scoreNum = cell.querySelector('.score-num');
        if (scoreNum) scoreNum.textContent = parseFloat(data.puntos).toFixed(2).replace(/\.00$/, '');
      }
    });

    // 7. Actualizar Veces Jugado
    const playBadge = row.querySelector('.tbl-play-badge span');
    if (playBadge) {
      playBadge.textContent = `${vJugados} ${vJugados === 1 ? 'vez' : 'veces'}`;
    }

    // 8. Actualizar Enlaces Externos (Álbum / Drive)
    const actionsGroup = row.cells[6]?.querySelector('.table-actions-group');
    if (actionsGroup) {
      const albumValid = enlaceAlbum && enlaceAlbum.trim() !== '' && enlaceAlbum !== 'None';
      const driveValid = enlaceDrive && enlaceDrive.trim() !== '' && enlaceDrive !== 'None';
      actionsGroup.innerHTML = `
        ${albumValid 
          ? `<a href="${enlaceAlbum}" target="_blank" rel="noopener noreferrer" class="tbl-action-btn action-album" data-tooltip="Abrir álbum de Google Fotos" aria-label="Álbum"><i class="fa-solid fa-images"></i></a>`
          : `<span class="tbl-action-btn" style="opacity:0.3; cursor:not-allowed;" data-tooltip="Sin álbum registrado"><i class="fa-solid fa-images"></i></span>`
        }
        ${driveValid 
          ? `<a href="${enlaceDrive}" target="_blank" rel="noopener noreferrer" class="tbl-action-btn action-drive" data-tooltip="Abrir carpeta en Google Drive" aria-label="Google Drive"><i class="fa-brands fa-google-drive"></i></a>`
          : `<span class="tbl-action-btn" style="opacity:0.3; cursor:not-allowed;" data-tooltip="Sin carpeta de Drive"><i class="fa-brands fa-google-drive"></i></span>`
        }
      `;
    }

    // 9. Actualizar botones de acción (Editar, Personajes, Galería)
    const effectiveImgUrl = imagenUrl || document.getElementById('edit-juego-original-img')?.value || (coverImg ? coverImg.src : '');
    const editBtn = row.querySelector('.action-edit');
    if (editBtn) {
      editBtn.dataset.juegoId = data.id;
      editBtn.dataset.juegoNombre = nombre;
      editBtn.dataset.juegoPuesto = puesto;
      editBtn.dataset.juegoCalif = calificacion;
      editBtn.dataset.juegoJugados = vJugados;
      editBtn.dataset.juegoAlbum = (enlaceAlbum && enlaceAlbum !== 'None') ? enlaceAlbum : '';
      editBtn.dataset.juegoDrive = (enlaceDrive && enlaceDrive !== 'None') ? enlaceDrive : '';
      editBtn.dataset.juegoCorreoId = data.correo_id || '';
      editBtn.dataset.juegoImagenUrl = effectiveImgUrl;
      editBtn.dataset.juegoEstado = estado;
      editBtn.dataset.juegoCalidad = calidad;
      editBtn.setAttribute('onclick', 'abrirModalEditarJuego(this)');
    }

    const infoBtn = row.querySelector('.action-info');
    if (infoBtn) {
      infoBtn.dataset.juegoId = data.id;
      infoBtn.dataset.juegoNombre = nombre;
      infoBtn.setAttribute('onclick', 'abrirModalPersonajesJuego(this)');
    }

    const galBtn = row.querySelector('.action-gallery');
    if (galBtn) {
      galBtn.setAttribute('href', `/galeria?q=${encodeURIComponent(nombre)}`);
    }

    const countPill = row.querySelector('.tbl-count-pill');
    if (countPill) {
      countPill.dataset.juegoId = data.id;
      countPill.dataset.juegoNombre = nombre;
      countPill.setAttribute('onclick', 'abrirModalPersonajesJuego(this)');
    }

    // 10. Efecto visual de flash en la fila para destacar que se actualizó en caliente
    row.classList.remove('row-flash-success');
    void row.offsetWidth; // Forzar reflow
    row.classList.add('row-flash-success');
  }

  function abrirModalEditarJuego(target, nombreParam, puestoParam, calificacionParam, jugadosParam, albumParam, driveParam, correoIdParam, imagenUrlParam, estadoParam, calidadParam) {
    let id, nombre, puesto, calificacion, jugados, album, drive, correoId, imagenUrl, estado, calidad;

    let el = null;
    if (target) {
      if (target.nodeType === 1) {
        el = target.closest('[data-juego-id]') || target;
      } else if (target.target && target.target.nodeType === 1) {
        el = target.target.closest('[data-juego-id]') || target.target;
      }
    }

    if (el && el.dataset && el.dataset.juegoId) {
      const d = el.dataset;
      id = d.juegoId;
      nombre = d.juegoNombre || '';
      puesto = d.juegoPuesto || '1';
      calificacion = d.juegoCalif || '0';
      jugados = d.juegoJugados || '0';
      album = d.juegoAlbum || '';
      drive = d.juegoDrive || '';
      correoId = d.juegoCorreoId || '';
      imagenUrl = d.juegoImagenUrl || '';
      estado = d.juegoEstado || 'en proceso';
      calidad = d.juegoCalidad || '80';
    } else if (target && typeof target === 'object' && !target.nodeType) {
      id = target.id || target.juegoId;
      nombre = target.nombre || target.juegoNombre || '';
      puesto = target.puesto || target.juegoPuesto || '1';
      calificacion = target.calificacion || target.juegoCalif || '0';
      jugados = target.jugados !== undefined ? target.jugados : target.juegoJugados || '0';
      album = target.album || target.juegoAlbum || '';
      drive = target.drive || target.juegoDrive || '';
      correoId = target.correo_id || target.juegoCorreoId || '';
      imagenUrl = target.imagen_url || target.juegoImagenUrl || '';
      estado = target.estado || target.juegoEstado || 'en proceso';
      calidad = target.calidad !== undefined ? target.calidad : target.juegoCalidad || '80';
    } else {
      id = target;
      nombre = nombreParam;
      puesto = puestoParam;
      calificacion = calificacionParam;
      jugados = jugadosParam;
      album = albumParam;
      drive = driveParam;
      correoId = correoIdParam;
      imagenUrl = imagenUrlParam;
      estado = estadoParam;
      calidad = calidadParam;
    }

    const modal = document.getElementById('modal-editar-juego');
    document.getElementById('edit-juego-id').value = id;
    document.getElementById('edit-juego-nombre').value = nombre;
    document.getElementById('edit-juego-puesto').value = puesto;
    document.getElementById('edit-juego-calif').value = calificacion;
    document.getElementById('edit-juego-jugados').value = jugados || 0;
    document.getElementById('edit-juego-album').value = (album && album !== 'None') ? album : '';
    document.getElementById('edit-juego-drive').value = (drive && drive !== 'None') ? drive : '';
    
    // Asignar calidad (0-100)
    const calidadNum = parseInt(calidad, 10);
    const calidadVal = !isNaN(calidadNum) ? calidadNum : 80;
    const calidadInput = document.getElementById('edit-juego-calidad');
    if (calidadInput) calidadInput.value = calidadVal;
    const calidadRange = document.getElementById('edit-juego-calidad-range');
    if (calidadRange) calidadRange.value = calidadVal;

    // Asignar estado
    const estadoSelect = document.getElementById('edit-juego-estado');
    if (estadoSelect) {
      const estLimpio = (estado || 'en proceso').toLowerCase().trim();
      estadoSelect.value = ['en proceso', 'finalizado', 'olvidado'].includes(estLimpio) ? estLimpio : 'en proceso';
    }

    // Configurar imagen de portada
    const urlValida = (imagenUrl && imagenUrl !== 'None' && imagenUrl !== 'undefined') ? imagenUrl : '/imagenes/retratos/default.png';
    const origInput = document.getElementById('edit-juego-original-img');
    if (origInput) origInput.value = urlValida;
    const previewImg = document.getElementById('edit-juego-portada-preview');
    if (previewImg) previewImg.src = urlValida;

    descartarCambioPortadaJuego();

    // Actualizar cálculo / previsualización en vivo en caliente
    actualizarCalculoEdicionJuegoEnVivo();

    if (modal) modal.classList.add('open');
  }

  function cerrarModalEditarJuego(e) {
    if (e && e.target !== e.currentTarget && !e.target.closest('.modal-header button') && !e.target.closest('.modal-footer button')) {
      return;
    }
    const modal = document.getElementById('modal-editar-juego');
    if (modal) modal.classList.remove('open');
    descartarCambioPortadaJuego();
  }

  async function guardarEdicionJuego(e) {
    if (e && e.preventDefault) e.preventDefault();
    const form = document.getElementById('form-editar-juego');
    limpiarErroresFormulario(form);

    const id = document.getElementById('edit-juego-id').value;
    const btn = document.getElementById('btn-save-juego');

    const nombreInput = document.getElementById('edit-juego-nombre');
    const puestoInput = document.getElementById('edit-juego-puesto');
    const califInput = document.getElementById('edit-juego-calif');
    const estadoSelect = document.getElementById('edit-juego-estado');

    let hayErrores = false;
    let primerError = null;

    const nombre = nombreInput ? nombreInput.value.trim() : '';
    if (!nombre) {
      marcarCampoError(nombreInput, 'Introduce el nombre del juego');
      if (!primerError) primerError = nombreInput;
      hayErrores = true;
    }

    const puesto = puestoInput ? puestoInput.value.trim() : '';
    if (!puesto) {
      marcarCampoError(puestoInput, 'Indica el puesto del juego');
      if (!primerError) primerError = puestoInput;
      hayErrores = true;
    }

    const califVal = califInput ? parseFloat(califInput.value) : NaN;
    if (isNaN(califVal) || califVal < 0 || califVal > 5) {
      marcarCampoError(califInput, 'Calificación válida entre 0 y 5');
      if (!primerError) primerError = califInput;
      hayErrores = true;
    }

    const estadoVal = estadoSelect ? estadoSelect.value.trim() : '';
    if (!estadoVal) {
      marcarCampoError(estadoSelect, 'Selecciona el estado');
      if (!primerError) primerError = estadoSelect;
      hayErrores = true;
    }

    if (hayErrores) {
      mostrarToast('Por favor completa los campos obligatorios marcados en rojo', 'danger');
      if (primerError) primerError.focus();
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="margin-right:6px;"></i>Guardando...';
    }

    const calidadRaw = parseInt(document.getElementById('edit-juego-calidad')?.value, 10);
    const calidadParsed = !isNaN(calidadRaw) ? Math.max(0, Math.min(100, calidadRaw)) : 80;

    const payload = {
      nombre: nombre,
      puesto: puesto || '1',
      calificacion: califVal,
      calidad: calidadParsed,
      vJugados: parseInt(document.getElementById('edit-juego-jugados').value, 10) || 0,
      estado: estadoVal,
      enlaceAlbum: document.getElementById('edit-juego-album').value.trim(),
      enlaceDrive: document.getElementById('edit-juego-drive').value.trim(),
    };

    try {
      // 1. Guardar atributos del juego
      const res = await fetch(`/juegos/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.detail || 'Error al actualizar juego');
      }
      let data = await res.json();

      // 2. Si se seleccionó nueva foto de portada, subirla
      if (portadaEditSeleccionada) {
        if (btn) btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="margin-right:6px;"></i>Subiendo portada...';
        const imgFormData = new FormData();
        imgFormData.append('archivo', portadaEditSeleccionada);
        const imgRes = await fetch(`/juegos/${id}/imagen`, {
          method: 'PATCH',
          body: imgFormData
        });
        if (!imgRes.ok) {
          const imgErr = await imgRes.json().catch(() => ({}));
          throw new Error(imgErr.detail || 'Datos guardados, pero hubo un error al subir la portada');
        }
        const imgData = await imgRes.json();
        data.imagen_url = imgData.imagen_url;
        data.imagen = imgData.imagen;
        const origImg = document.getElementById('edit-juego-original-img');
        if (origImg) origImg.value = imgData.imagen_url;
      }

      // 3. Actualizar la fila en caliente sin recargar la página
      actualizarFilaJuegoEnCaliente(data, payload);

      // 4. Limpiar estado de portada
      portadaEditSeleccionada = null;

      // 5. Cerrar modal
      cerrarModalEditarJuego();

      // 6. Notificación toast animada
      mostrarToast(`¡Juego "${data.nombre}" guardado con éxito!`, 'success');

    } catch (err) {
      alert(err.message || 'Error al guardar los cambios.');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-floppy-disk" style="margin-right:6px;"></i>Guardar cambios';
      }
    }
  }

  // ==========================================
  // Modal de Crear Nuevo Juego
  // ==========================================
  function abrirModalCrearJuego() {
    removerPortadaNuevoJuego();
    const modal = document.getElementById('modal-crear-juego');
    if (modal) modal.classList.add('open');
  }

  function cerrarModalCrearJuego(e) {
    if (e && e.target !== e.currentTarget && !e.target.closest('.modal-header button') && !e.target.closest('.modal-footer button')) {
      return;
    }
    const modal = document.getElementById('modal-crear-juego');
    if (modal) modal.classList.remove('open');
    removerPortadaNuevoJuego();
  }

  async function guardarNuevoJuego(e) {
    if (e && e.preventDefault) e.preventDefault();
    const form = document.getElementById('form-crear-juego');
    limpiarErroresFormulario(form);

    const btn = document.getElementById('btn-create-juego');

    const nombreInput = document.getElementById('new-juego-nombre');
    const puestoInput = document.getElementById('new-juego-puesto');
    const califInput = document.getElementById('new-juego-calif');
    const estadoSelect = document.getElementById('new-juego-estado');

    let hayErrores = false;
    let primerError = null;

    const nombre = nombreInput ? nombreInput.value.trim() : '';
    if (!nombre) {
      marcarCampoError(nombreInput, 'Introduce el nombre del juego');
      if (!primerError) primerError = nombreInput;
      hayErrores = true;
    }

    const puesto = puestoInput ? puestoInput.value.trim() : '';
    if (!puesto) {
      marcarCampoError(puestoInput, 'Indica el puesto del juego');
      if (!primerError) primerError = puestoInput;
      hayErrores = true;
    }

    const calificacion = califInput ? parseFloat(califInput.value) : NaN;
    if (isNaN(calificacion) || calificacion < 0 || calificacion > 5) {
      marcarCampoError(califInput, 'Calificación válida entre 0 y 5');
      if (!primerError) primerError = califInput;
      hayErrores = true;
    }

    const estado = estadoSelect ? estadoSelect.value.trim() : '';
    if (!estado) {
      marcarCampoError(estadoSelect, 'Selecciona el estado');
      if (!primerError) primerError = estadoSelect;
      hayErrores = true;
    }

    if (hayErrores) {
      mostrarToast('Por favor completa los campos obligatorios marcados en rojo', 'danger');
      if (primerError) primerError.focus();
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="margin-right:6px;"></i>Creando...';
    }

    const vJugados = parseInt(document.getElementById('new-juego-jugados').value, 10) || 0;
    const calidadVal = parseInt(document.getElementById('new-juego-calidad')?.value, 10) || 80;
    const enlaceAlbum = document.getElementById('new-juego-album').value.trim();
    const enlaceDrive = document.getElementById('new-juego-drive').value.trim();

    try {
      let res;
      if (portadaNewSeleccionada) {
        // Subida con archivo
        const formData = new FormData();
        formData.append('nombre', nombre);
        formData.append('puesto', puesto);
        formData.append('calificacion', calificacion);
        formData.append('calidad', calidadVal);
        formData.append('vJugados', vJugados);
        formData.append('estado', estado);
        formData.append('enlaceAlbum', enlaceAlbum);
        formData.append('enlaceDrive', enlaceDrive);
        formData.append('correo_id', 1);
        formData.append('archivo', portadaNewSeleccionada);

        res = await fetch('/juegos/con-imagen', {
          method: 'POST',
          body: formData
        });
      } else {
        // Registro estándar JSON
        const payload = {
          nombre: nombre,
          puesto: puesto,
          calificacion: calificacion,
          calidad: calidadVal,
          vJugados: vJugados,
          estado: estado,
          enlaceAlbum: enlaceAlbum,
          enlaceDrive: enlaceDrive,
          imagen: '',
          correo_id: 1,
          puntos: 0.0,
        };
        res = await fetch('/juegos/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      }

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || 'Error al registrar nuevo juego');
      }

      location.reload();
    } catch (err) {
      alert(err.message || 'Error al registrar el juego.');
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-plus" style="margin-right:6px;"></i>Registrar Juego';
      }
    }
  }

  // ==========================================
  // Eliminación de Personaje desde Modal de Juego
  // ==========================================
  async function eliminarPersonajeDesdeModalJuego(personajeId, nombre, juegoId, juegoNombre) {
    const confirmado = await window.mostrarModalConfirmacion({
      titulo: 'Eliminar Personaje',
      subtitulo: `¿Eliminar a "${nombre}"?`,
      mensaje: 'Esta acción borrará permanentemente sus momentos destacados, imagen y datos asociados.',
      textoAceptar: 'Eliminar',
      textoCancelar: 'Cancelar',
      tipo: 'danger',
      icono: 'fa-trash-can'
    });

    if (!confirmado) {
      return;
    }

    try {
      const res = await fetch(`/personajes/${personajeId}`, { method: 'DELETE' });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || 'Error al eliminar');
      }
      mostrarToast(`Personaje "${nombre}" eliminado correctamente.`, 'success');
      // Recargar modal de personajes y actualizar tabla
      abrirModalPersonajesJuego(juegoId, juegoNombre);
      setTimeout(() => location.reload(), 700);
    } catch (e) {
      mostrarToast(e.message || 'No se pudo eliminar el personaje.', 'error');
    }
  }

  // ==========================================
  // Modal de Eliminación de Juego
  // ==========================================
  let deletingJuegoId = null;
  let deletingJuegoHasChars = false;

  function abrirModalEliminarJuego(target, nombreParam, totalParam) {
    let id, nombre, totalPersonajes;
    if (target && target.dataset && target.dataset.juegoId) {
      id = target.dataset.juegoId;
      nombre = target.dataset.juegoNombre;
      totalPersonajes = parseInt(target.dataset.juegoPersonajes, 10) || 0;
    } else {
      id = target;
      nombre = nombreParam;
      totalPersonajes = parseInt(totalParam, 10) || 0;
    }
    deletingJuegoId = id;
    deletingJuegoHasChars = (totalPersonajes > 0);
    const idEl = document.getElementById('del-juego-id');
    const nameEl = document.getElementById('del-juego-nombre');
    const descEl = document.getElementById('del-juego-desc');
    const warningBox = document.getElementById('del-juego-warning-box');
    const warningText = document.getElementById('del-juego-warning-text');

    if (idEl) idEl.value = id;
    if (nameEl) nameEl.textContent = nombre;

    if (totalPersonajes > 0) {
      if (descEl) descEl.textContent = `Este juego tiene ${totalPersonajes} personaje${totalPersonajes !== 1 ? 's' : ''} vinculado${totalPersonajes !== 1 ? 's' : ''}.`;
      if (warningBox) warningBox.style.display = 'block';
      if (warningText) warningText.textContent = `Atención: Al confirmar se eliminarán en cascada este juego y sus ${totalPersonajes} personajes asociados, con sus respectivos retratos y destacados.`;
    } else {
      if (descEl) descEl.textContent = 'Esta acción eliminará permanentemente el juego y su portada de la base de datos.';
      if (warningBox) warningBox.style.display = 'none';
    }

    const modal = document.getElementById('modal-eliminar-juego');
    if (modal) modal.classList.add('open');
  }

  function cerrarModalEliminarJuego(e) {
    if (e && e.target !== e.currentTarget && !e.target.closest('.modal-header button') && !e.target.closest('.modal-footer button')) {
      return;
    }
    const modal = document.getElementById('modal-eliminar-juego');
    if (modal) modal.classList.remove('open');
  }

  async function ejecutarEliminarJuego() {
    if (!deletingJuegoId) return;
    const btn = document.getElementById('btn-confirm-del-juego');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="margin-right:6px;"></i>Eliminando...';
    }

    try {
      const url = deletingJuegoHasChars ? `/juegos/${deletingJuegoId}?cascada=true` : `/juegos/${deletingJuegoId}`;
      const res = await fetch(url, { method: 'DELETE' });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.detail || 'Error al eliminar juego');
      }
      location.reload();
    } catch (err) {
      alert(err.message || 'Error al eliminar el juego.');
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-trash-can" style="margin-right:6px;"></i>Eliminar';
      }
    }
  }

  // Manejo de la tecla Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const lightbox = document.getElementById('lightbox');
      if (lightbox && lightbox.classList.contains('open')) {
        closeLightbox(null, true);
        return;
      }
      ['modal-personajes', 'modal-editar-juego', 'modal-crear-juego', 'modal-eliminar-juego'].forEach(id => {
        const m = document.getElementById(id);
        if (m && m.classList.contains('open')) {
          m.classList.remove('open');
        }
      });
    }
  });

  // Exportar al ámbito global para compatibilidad con onclick inline y scripts externos
  window.abrirModalPersonajesJuego = abrirModalPersonajesJuego;
  window.cerrarModalPersonajesJuego = cerrarModalPersonajesJuego;
  window.abrirModalEditarJuego = abrirModalEditarJuego;
  window.cerrarModalEditarJuego = cerrarModalEditarJuego;
  window.abrirModalCrearJuego = abrirModalCrearJuego;
  window.cerrarModalCrearJuego = cerrarModalCrearJuego;
  window.abrirModalEliminarJuego = abrirModalEliminarJuego;
  window.cerrarModalEliminarJuego = cerrarModalEliminarJuego;
  window.ejecutarEliminarJuego = ejecutarEliminarJuego;
