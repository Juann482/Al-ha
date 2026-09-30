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

    // Ocultar todas las filas
    allRows.forEach(r => r.style.display = 'none');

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

  // Filtrado en vivo por texto
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase().trim();
      if (!q) {
        filteredRows = allRows.slice();
      } else {
        filteredRows = allRows.filter(r => (r.dataset.name || '').includes(q));
      }
      currentPage = 1;
      renderPagination();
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

      filteredRows.forEach(r => tableBody.appendChild(r));
      allRows = Array.from(tableBody.querySelectorAll('tr'));
      renderPagination();
    });
  });

  // Inicializar paginación
  renderPagination();

  // ==========================================
  // Modal de Personajes del Juego
  // ==========================================
  let activeGameFilteredName = '';

  async function abrirModalPersonajesJuego(juegoId, juegoNombre) {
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
          const cleanDesc = (!p.caracteristica || p.caracteristica.includes('Sin descripci') || p.caracteristica.includes('Ã')) 
            ? 'Sin descripción' 
            : escapeHtml(p.caracteristica);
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
                </div>
                <div class="modal-char-desc">${cleanDesc}</div>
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
  // Modal de Edición de Juego
  // ==========================================
  function abrirModalEditarJuego(id, nombre, puesto, calificacion, jugados, album, drive, correoId) {
    const modal = document.getElementById('modal-editar-juego');
    document.getElementById('edit-juego-id').value = id;
    document.getElementById('edit-juego-nombre').value = nombre;
    document.getElementById('edit-juego-puesto').value = puesto;
    document.getElementById('edit-juego-calif').value = calificacion;
    document.getElementById('edit-juego-jugados').value = jugados || 0;
    document.getElementById('edit-juego-album').value = (album && album !== 'None') ? album : '';
    document.getElementById('edit-juego-drive').value = (drive && drive !== 'None') ? drive : '';
    if (modal) modal.classList.add('open');
  }

  function cerrarModalEditarJuego(e) {
    if (e && e.target !== e.currentTarget && !e.target.closest('.modal-header button') && !e.target.closest('.modal-footer button')) {
      return;
    }
    const modal = document.getElementById('modal-editar-juego');
    if (modal) modal.classList.remove('open');
  }

  async function guardarEdicionJuego(e) {
    e.preventDefault();
    const id = document.getElementById('edit-juego-id').value;
    const btn = document.getElementById('btn-save-juego');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="margin-right:6px;"></i>Guardando...';
    }

    const payload = {
      nombre: document.getElementById('edit-juego-nombre').value.trim(),
      puesto: document.getElementById('edit-juego-puesto').value.trim(),
      calificacion: parseFloat(document.getElementById('edit-juego-calif').value),
      vJugados: parseInt(document.getElementById('edit-juego-jugados').value, 10),
      enlaceAlbum: document.getElementById('edit-juego-album').value.trim(),
      enlaceDrive: document.getElementById('edit-juego-drive').value.trim(),
    };

    try {
      const res = await fetch(`/juegos/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.detail || 'Error al actualizar juego');
      }
      location.reload();
    } catch (err) {
      alert(err.message || 'Error al guardar los cambios.');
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
    const modal = document.getElementById('modal-crear-juego');
    if (modal) modal.classList.add('open');
  }

  function cerrarModalCrearJuego(e) {
    if (e && e.target !== e.currentTarget && !e.target.closest('.modal-header button') && !e.target.closest('.modal-footer button')) {
      return;
    }
    const modal = document.getElementById('modal-crear-juego');
    if (modal) modal.classList.remove('open');
  }

  async function guardarNuevoJuego(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-create-juego');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="margin-right:6px;"></i>Creando...';
    }

    const payload = {
      nombre: document.getElementById('new-juego-nombre').value.trim(),
      puesto: document.getElementById('new-juego-puesto').value.trim(),
      calificacion: parseFloat(document.getElementById('new-juego-calif').value),
      vJugados: parseInt(document.getElementById('new-juego-jugados').value, 10),
      enlaceAlbum: document.getElementById('new-juego-album').value.trim(),
      enlaceDrive: document.getElementById('new-juego-drive').value.trim(),
      imagen: '',
      correo_id: 1, // Correo por defecto del sistema
      puntos: 0.0,
    };

    try {
      const res = await fetch('/juegos/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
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
    if (!confirm(`¿Eliminar al personaje "${nombre}"? Esta acción borrará permanentemente sus destacados e imagen.`)) {
      return;
    }
    try {
      const res = await fetch(`/personajes/${personajeId}`, { method: 'DELETE' });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || 'Error al eliminar');
      }
      // Recargar modal de personajes y actualizar tabla
      abrirModalPersonajesJuego(juegoId, juegoNombre);
      setTimeout(() => location.reload(), 700);
    } catch (e) {
      alert(e.message || 'No se pudo eliminar el personaje.');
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