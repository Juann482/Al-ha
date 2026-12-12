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

  // Control de Paginación y Filtrado Interactivo de la Tabla
  const searchInput = document.getElementById('table-search');
  const tableBody = document.getElementById('table-body');
  const rowsCount = document.getElementById('rows-count');
  const pageSizeSelect = document.getElementById('page-size-select');
  const tablePager = document.getElementById('table-pager');
  const rangeStart = document.getElementById('range-start');
  const rangeEnd = document.getElementById('range-end');
  const totalCountEl = document.getElementById('total-count');

  let allRows = tableBody ? Array.from(tableBody.querySelectorAll('tr')) : [];
  // Cachear texto de búsqueda una sola vez para evitar leer textContent en cada pulsación
  allRows.forEach(r => {
    r._searchText = ((r.dataset.name || '') + ' ' + (r.dataset.juego || '') + ' ' + (r.textContent || '')).toLowerCase();
  });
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

    // Ocultar únicamente las filas que estaban visibles para evitar repintado innecesario de 360 elementos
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

  // Filtrado reactivo en vivo (busca en nombre, características y juego)
  const searchClearBtn = document.getElementById('table-search-clear');

  function actualizarBotonLimpiarBusqueda() {
    if (searchClearBtn) {
      searchClearBtn.style.display = (searchInput && searchInput.value) ? 'inline-flex' : 'none';
    }
  }

  let tableSearchDebounceTimer = null;
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase().trim();
      const qNorm = q.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      actualizarBotonLimpiarBusqueda();

      clearTimeout(tableSearchDebounceTimer);
      tableSearchDebounceTimer = setTimeout(() => {
        filteredRows = allRows.filter(r => {
          if (!q) return true;
          const text = r._searchText || ((r.dataset.name || '') + ' ' + (r.dataset.juego || '') + ' ' + (r.textContent || '')).toLowerCase();
          return text.includes(q) || text.includes(qNorm);
        });
        currentPage = 1;
        renderPagination();
      }, 50);
    });
    actualizarBotonLimpiarBusqueda();
  }

  if (searchClearBtn) {
    searchClearBtn.addEventListener('click', () => {
      if (searchInput) {
        searchInput.value = '';
        searchInput.dispatchEvent(new Event('input', { bubbles: true }));
        searchInput.focus();
      }
    });
  }

  // Filtrado automático al hacer clic en el nombre del videojuego
  if (tableBody) {
    tableBody.addEventListener('click', (e) => {
      const gameTarget = e.target.closest('.tbl-personaje-sub, .tbl-game-name');
      if (gameTarget) {
        const row = gameTarget.closest('tr');
        if (!row) return;

        let nombreJuego = '';
        const nameSpan = row.querySelector('.tbl-game-name');
        if (nameSpan && nameSpan.textContent.trim()) {
          nombreJuego = nameSpan.textContent.trim();
        } else if (row.dataset.juego) {
          nombreJuego = row.dataset.juego.trim();
        }

        // Si es un juego válido y no es 'Sin juego'
        if (nombreJuego && !nombreJuego.toLowerCase().startsWith('sin juego')) {
          e.preventDefault();
          e.stopPropagation();

          if (searchInput) {
            // Borra cualquier búsqueda anterior y coloca el nombre del juego seleccionado
            searchInput.value = nombreJuego;
            searchInput.dispatchEvent(new Event('input', { bubbles: true }));
            searchInput.focus();

            // Realce visual elegante en el cuadro de búsqueda
            const box = searchInput.closest('.search-box');
            if (box) {
              box.style.borderColor = 'var(--accent-1, #6366f1)';
              box.style.boxShadow = '0 0 0 3px rgba(99, 102, 241, 0.25)';
              setTimeout(() => {
                box.style.borderColor = '';
                box.style.boxShadow = '';
              }, 700);
            }
          }
        }
      }
    });
  }

  // Cambio de cantidad de filas por página
  if (pageSizeSelect) {
    pageSizeSelect.addEventListener('change', (e) => {
      pageSize = e.target.value;
      currentPage = 1;
      renderPagination();
    });
  }

  // Escuchar eventos de ordenación en columnas
  document.querySelectorAll('thead th[data-sort]').forEach(th => {
    th.addEventListener('sort-change', (e) => {
      const { key, dir } = e.detail;
      sortRows(key, dir);
    });
  });

  function sortRows(key, dir) {
    filteredRows.sort((a, b) => {
      let valA, valB;
      if (key === 'puesto') {
        valA = parseInt(a.dataset.puesto || '999999', 10);
        valB = parseInt(b.dataset.puesto || '999999', 10);
        return dir === 'asc' ? valA - valB : valB - valA;
      } else if (key === 'total') {
        valA = parseFloat(a.dataset.total || '0');
        valB = parseFloat(b.dataset.total || '0');
        return dir === 'asc' ? valA - valB : valB - valA;
      } else if (key === 'juego') {
        valA = (a.dataset.juego || '').toLowerCase();
        valB = (b.dataset.juego || '').toLowerCase();
        return dir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      } else if (key === 'sex') {
        valA = (a.dataset.sex || '').toLowerCase();
        valB = (b.dataset.sex || '').toLowerCase();
        return dir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      } else {
        valA = (a.dataset.name || '').toLowerCase();
        valB = (b.dataset.name || '').toLowerCase();
        return dir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
    });

    // Reordenar en el DOM en un solo paso mediante DocumentFragment
    const fragment = document.createDocumentFragment();
    filteredRows.forEach(r => fragment.appendChild(r));
    tableBody.appendChild(fragment);
    allRows = Array.from(tableBody.children);
    renderPagination();
  }

  // Inicializar paginación al cargar la página
  renderPagination();

  // Gestión del Modal de Detalles (Ficha Técnica)
  let activeModalImg = '';
  let activeModalName = '';

  function abrirModalDetalles(target, nombreParam, imagenUrlParam, puestoParam, totalParam, juegoParam, caracteristicaParam, cuerpoParam, cabelloParam, pielParam, v1Param, v2Param, v3Param, tamanoParam, sexParam, tamTetasParam, tamCuloParam) {
    let id, nombre, imagenUrl, puesto, total, juego, caracteristica, cuerpo, cabello, piel, v1, v2, v3, tamano, sex, tamTetas, tamCulo;

    let el = null;
    if (target) {
      if (target.nodeType === 1) {
        el = target.closest('[data-char-id]') || target;
      } else if (target.target && target.target.nodeType === 1) {
        el = target.target.closest('[data-char-id]') || target.target;
      }
    }

    if (el && el.dataset && el.dataset.charId) {
      const d = el.dataset;
      id = d.charId;
      nombre = d.charNombre || '';
      imagenUrl = d.charImagenUrl || '';
      puesto = d.charPuesto || '';
      total = d.charTotal || '';
      juego = d.charJuego || 'Sin juego';
      caracteristica = d.charDesc || 'Sin descripción';
      cuerpo = d.charCuerpo || '-';
      cabello = d.charCabello || '-';
      piel = d.charPiel || '-';
      v1 = d.charV1 || '';
      v2 = d.charV2 || '';
      v3 = d.charV3 || '';
      tamano = d.charTamano || '-';
      sex = d.charSex || '-';
      tamTetas = d.charTamTetas || '-';
      tamCulo = d.charTamCulo || '-';
    } else if (target && typeof target === 'object' && !target.nodeType) {
      id = target.id || target.charId;
      nombre = target.nombre || target.charNombre || '';
      imagenUrl = target.imagen_url || target.imagenUrl || target.charImagenUrl || '';
      puesto = target.puesto || target.charPuesto || '';
      total = target.total || target.charTotal || '';
      juego = target.juego_nombre || target.juego || target.charJuego || 'Sin juego';
      caracteristica = target.caracteristica || target.desc || target.charDesc || 'Sin descripción';
      cuerpo = target.cuerpo || target.charCuerpo || '-';
      cabello = target.cabello || target.charCabello || '-';
      piel = target.piel || target.charPiel || '-';
      v1 = target.valor1 !== undefined ? target.valor1 : target.v1 !== undefined ? target.v1 : target.charV1 || '';
      v2 = target.valor2 !== undefined ? target.valor2 : target.v2 !== undefined ? target.v2 : target.charV2 || '';
      v3 = target.valor3 !== undefined ? target.valor3 : target.v3 !== undefined ? target.v3 : target.charV3 || '';
      tamano = target.tamano || target.charTamano || '-';
      sex = target.sex || target.charSex || '-';
      tamTetas = target.tamTetas || target.charTamTetas || '-';
      tamCulo = target.tamCulo || target.charTamCulo || '-';
    } else if (nombreParam !== undefined) {
      id = target;
      nombre = nombreParam;
      imagenUrl = imagenUrlParam;
      puesto = puestoParam;
      total = totalParam;
      juego = juegoParam;
      caracteristica = caracteristicaParam;
      cuerpo = cuerpoParam;
      cabello = cabelloParam;
      piel = pielParam;
      v1 = v1Param;
      v2 = v2Param;
      v3 = v3Param;
      tamano = tamanoParam;
      sex = sexParam;
      tamTetas = tamTetasParam;
      tamCulo = tamCuloParam;
    } else {
      id = target;
      if (id) {
        const row = document.getElementById('char-row-' + id) || document.querySelector(`tr[data-char-id="${id}"]`);
        if (row) {
          const btn = row.querySelector('.action-info') || row.querySelector('[data-char-id]');
          if (btn && btn.dataset) {
            const d = btn.dataset;
            nombre = d.charNombre || '';
            imagenUrl = d.charImagenUrl || '';
            puesto = d.charPuesto || '';
            total = d.charTotal || '';
            juego = d.charJuego || 'Sin juego';
            caracteristica = d.charDesc || 'Sin descripción';
            cuerpo = d.charCuerpo || '-';
            cabello = d.charCabello || '-';
            piel = d.charPiel || '-';
            v1 = d.charV1 || '';
            v2 = d.charV2 || '';
            v3 = d.charV3 || '';
            tamano = d.charTamano || '-';
            sex = d.charSex || '-';
            tamTetas = d.charTamTetas || '-';
            tamCulo = d.charTamCulo || '-';
          }
        }
      }
    }

    activeModalImg = imagenUrl;
    activeModalName = nombre;

    const modal = document.getElementById('modal-detalles');
    const imgEl = document.getElementById('modal-char-img');
    const nameEl = document.getElementById('modal-char-name');
    const puestoEl = document.getElementById('modal-char-puesto');
    const descEl = document.getElementById('modal-char-desc');
    const gameSpan = document.querySelector('#modal-char-game span');
    const totalEl = document.getElementById('modal-char-total');
    const v1El = document.getElementById('modal-char-v1');
    const v2El = document.getElementById('modal-char-v2');
    const v3El = document.getElementById('modal-char-v3');
    const cuerpoEl = document.getElementById('modal-char-cuerpo');
    const cabelloEl = document.getElementById('modal-char-cabello');
    const pielEl = document.getElementById('modal-char-piel');
    const tamanoEl = document.getElementById('modal-char-tamano');
    const sexEl = document.getElementById('modal-char-sex');
    const tetasEl = document.getElementById('modal-char-tetas');
    const culoEl = document.getElementById('modal-char-culo');

    if (imgEl) imgEl.src = imagenUrl || '/imagenes/retratos/default.png';
    if (nameEl) nameEl.textContent = nombre || '';
    if (puestoEl) {
      const numSpan = puestoEl.querySelector('.tbl-puesto-num');
      if (numSpan) numSpan.textContent = puesto || '';
      else puestoEl.textContent = puesto || '';
      const pts = parseFloat(total || 0);
      puestoEl.className = 'tbl-puesto-badge ' + (pts >= 80 ? 'puesto-oro' : pts >= 60 ? 'puesto-plata' : pts >= 40 ? 'puesto-bronce' : 'puesto-normal');
    }
    if (descEl) descEl.textContent = caracteristica || 'Sin descripción';
    if (gameSpan) gameSpan.textContent = juego || 'Sin juego asignado';
    if (totalEl) totalEl.textContent = total || '0';
    if (v1El) v1El.textContent = v1 || '0';
    if (v2El) v2El.textContent = v2 || '0';
    if (v3El) v3El.textContent = v3 || '0';
    if (cuerpoEl) cuerpoEl.textContent = cuerpo || '-';
    if (cabelloEl) cabelloEl.textContent = cabello || '-';
    if (pielEl) pielEl.textContent = piel || '-';
    if (tamanoEl) tamanoEl.textContent = tamano || '-';
    if (sexEl) sexEl.textContent = sex || '-';
    if (tetasEl) tetasEl.textContent = tamTetas || '-';
    if (culoEl) culoEl.textContent = tamCulo || '-';

    // Cargar logros semanales del personaje y respaldo de datos desde la API si faltan
    const logroPill = document.getElementById('modal-char-logro-pill');
    const logroIcon = document.getElementById('modal-char-logro-icon');
    const logroText = document.getElementById('modal-char-logro-text');
    if (logroPill) logroPill.style.display = 'none';

    if (id) {
      fetch(`/personajes/${id}`)
        .then(r => r.json())
        .then(d => {
          if (!d) return;

          // Si el nombre quedó vacío (o se llamó solo con ID), hidratar todos los campos del modal
          if (!nameEl || !nameEl.textContent || nameEl.textContent.trim() === '') {
            activeModalImg = d.imagen_url || '/imagenes/retratos/default.png';
            activeModalName = d.nombre || '';
            if (imgEl) imgEl.src = activeModalImg;
            if (nameEl) nameEl.textContent = d.nombre || '';
            if (puestoEl) {
              const numSpan = puestoEl.querySelector('.tbl-puesto-num');
              if (numSpan) numSpan.textContent = d.puesto || '';
              else puestoEl.textContent = d.puesto || '';
              const pts = parseFloat(d.total || 0);
              puestoEl.className = 'tbl-puesto-badge ' + (pts >= 80 ? 'puesto-oro' : pts >= 60 ? 'puesto-plata' : pts >= 40 ? 'puesto-bronce' : 'puesto-normal');
            }
            if (descEl) descEl.textContent = d.caracteristica || 'Sin descripción';
            if (gameSpan) gameSpan.textContent = d.juego_nombre || 'Sin juego asignado';
            if (totalEl) totalEl.textContent = d.total !== undefined ? d.total : '0';
            if (v1El) v1El.textContent = d.valor1 !== undefined ? d.valor1 : '0';
            if (v2El) v2El.textContent = d.valor2 !== undefined ? d.valor2 : '0';
            if (v3El) v3El.textContent = d.valor3 !== undefined ? d.valor3 : '0';
            if (cuerpoEl) cuerpoEl.textContent = d.cuerpo || '-';
            if (cabelloEl) cabelloEl.textContent = d.cabello || '-';
            if (pielEl) pielEl.textContent = d.piel || '-';
            if (tamanoEl) tamanoEl.textContent = d.tamano || '-';
            if (sexEl) sexEl.textContent = d.sex || '-';
            if (tetasEl) tetasEl.textContent = d.tamTetas || '-';
            if (culoEl) culoEl.textContent = d.tamCulo || '-';
          }

          if (logroPill && d.logros_semanales && d.logros_semanales.categoria !== 'fuera' && d.logros_semanales.semanas > 0) {
            const lg = d.logros_semanales;
            logroPill.style.display = 'inline-flex';
            logroPill.className = `logro-pill-tbl ${lg.clase_css}`;
            if (logroIcon) {
              logroIcon.className = `fa-solid ${lg.icono}`;
              logroIcon.style.color = lg.color;
            }
            if (logroText) logroText.textContent = lg.titulo;
          }
        })
        .catch(() => {});
    }

    if (modal) modal.classList.add('open');
  }

  function cerrarModalDetalles(e) {
    if (e && e.target !== e.currentTarget && !e.target.closest('.modal-header button') && !e.target.closest('.modal-footer button')) {
      return;
    }
    const modal = document.getElementById('modal-detalles');
    if (modal) modal.classList.remove('open');
  }

  function verRetratoDesdeModal() {
    if (activeModalImg) {
      openLightbox(activeModalImg, 'image');
    }
  }

  function irAGaleriaDesdeModal() {
    if (activeModalName) {
      location.href = `/galeria?q=${encodeURIComponent(activeModalName)}`;
    } else {
      location.href = '/galeria';
    }
  }

  // Gestión del Modal de Destacados del Personaje
  // ==========================================
  // Gestión del Modal de Destacados del Personaje y Subida
  // ==========================================
  let activeDestacadosCharId = null;
  let activeDestacadosCharName = '';
  let activeDestacadosList = [];
  let currentDestacadosFilter = 'todas';
  let archivosParaSubir = [];
  let categoriaActualPredeterminada = 'pose';

  function getCategoriaMeta(cat) {
    const clean = (cat || '').trim().toLowerCase();
    switch (clean) {
      case 'pose': return { label: 'Pose', icon: 'fa-person-rays', cssClass: 'tag-pose' };
      case 'culos': return { label: 'Culos', icon: 'fa-heart', cssClass: 'tag-culos' };
      case 'tetas': return { label: 'Tetas', icon: 'fa-circle-dot', cssClass: 'tag-tetas' };
      case 'mamada': return { label: 'Mamada', icon: 'fa-fire', cssClass: 'tag-mamada' };
      default: return { label: 'Sin Categoría', icon: 'fa-tag', cssClass: 'tag-sin-categoria' };
    }
  }

  async function abrirModalDestacados(target, nombreParam) {
    let personajeId, nombre;
    let el = null;
    if (target) {
      if (target.nodeType === 1) {
        el = target.closest('[data-char-id]') || target;
      } else if (target.target && target.target.nodeType === 1) {
        el = target.target.closest('[data-char-id]') || target.target;
      }
    }

    if (el && el.dataset && el.dataset.charId) {
      personajeId = el.dataset.charId;
      nombre = el.dataset.charNombre || '';
    } else if (target && typeof target === 'object' && !target.nodeType) {
      personajeId = target.id || target.charId;
      nombre = target.nombre || target.charNombre || '';
    } else {
      personajeId = target;
      nombre = nombreParam || '';
      if (!nombre && personajeId) {
        const row = document.getElementById('char-row-' + personajeId) || document.querySelector(`tr[data-char-id="${personajeId}"]`);
        if (row) {
          const btn = row.querySelector('[data-char-nombre]');
          if (btn && btn.dataset) nombre = btn.dataset.charNombre || '';
        }
      }
    }

    activeDestacadosCharId = personajeId;
    activeDestacadosCharName = nombre;
    currentDestacadosFilter = 'todas';

    const modal = document.getElementById('modal-destacados');
    const nameEl = document.getElementById('modal-dest-char-name');
    const countEl = document.getElementById('modal-dest-count');
    const bodyEl = document.getElementById('modal-dest-body');
    const toolbarEl = document.getElementById('modal-dest-toolbar');

    if (nameEl) nameEl.textContent = nombre;
    if (countEl) countEl.textContent = '...';
    if (toolbarEl) toolbarEl.style.display = 'none';

    if (bodyEl) {
      bodyEl.innerHTML = `
        <div style="text-align:center; padding:36px 0; color:var(--text-3); font-size:13px;">
          <i class="fa-solid fa-spinner fa-spin" style="font-size:24px; margin-bottom:12px; display:block; color:#f43f5e;"></i>
          Buscando momentos destacados de ${nombre || 'personaje'}...
        </div>
      `;
    }
    if (modal) modal.classList.add('open');

    // Si el nombre aún no se obtuvo, consultarlo asíncronamente
    if (!nombre && personajeId) {
      fetch(`/personajes/${personajeId}`)
        .then(r => r.json())
        .then(d => {
          if (d && d.nombre) {
            activeDestacadosCharName = d.nombre;
            if (nameEl) nameEl.textContent = d.nombre;
          }
        })
        .catch(() => {});
    }

    try {
      const res = await fetch(`/destacados/personaje/${personajeId}`, { cache: 'no-store' });
      const data = await res.json();
      activeDestacadosList = Array.isArray(data) ? data : [];
      actualizarConteosCategorias();
      renderizarDestacadosGrid();
    } catch (err) {
      if (bodyEl) {
        bodyEl.innerHTML = `
          <div style="text-align:center; padding:32px 16px; color:#ef4444; font-size:13px;">
            <i class="fa-solid fa-triangle-exclamation" style="font-size:24px; margin-bottom:10px; display:block;"></i>
            No se pudieron consultar los momentos destacados.
          </div>
        `;
      }
    }
  }

  function actualizarConteosCategorias() {
    const toolbarEl = document.getElementById('modal-dest-toolbar');
    const countEl = document.getElementById('modal-dest-count');
    if (countEl) countEl.textContent = activeDestacadosList.length;

    if (!activeDestacadosList || activeDestacadosList.length === 0) {
      if (toolbarEl) toolbarEl.style.display = 'none';
      return;
    }

    if (toolbarEl) toolbarEl.style.display = '';

    const counts = {
      'todas': activeDestacadosList.length,
      'pose': 0,
      'culos': 0,
      'tetas': 0,
      'mamada': 0,
      'sin categoria': 0
    };

    activeDestacadosList.forEach(item => {
      const c = (item.categoria || '').trim().toLowerCase();
      if (counts[c] !== undefined) {
        counts[c]++;
      } else {
        counts['sin categoria']++;
      }
    });

    const elTodas = document.getElementById('cat-count-todas');
    const elPose = document.getElementById('cat-count-pose');
    const elCulos = document.getElementById('cat-count-culos');
    const elTetas = document.getElementById('cat-count-tetas');
    const elMamada = document.getElementById('cat-count-mamada');
    const elSinCat = document.getElementById('cat-count-sin-categoria');

    if (elTodas) elTodas.textContent = counts['todas'];
    if (elPose) elPose.textContent = counts['pose'];
    if (elCulos) elCulos.textContent = counts['culos'];
    if (elTetas) elTetas.textContent = counts['tetas'];
    if (elMamada) elMamada.textContent = counts['mamada'];
    if (elSinCat) elSinCat.textContent = counts['sin categoria'];

    // Actualizar clase activa en chips
    document.querySelectorAll('.dest-filter-chip').forEach(chip => {
      if (chip.getAttribute('data-cat') === currentDestacadosFilter) {
        chip.classList.add('active');
      } else {
        chip.classList.remove('active');
      }
    });
  }

  function filtrarDestacadosModal(cat) {
    currentDestacadosFilter = cat;
    actualizarConteosCategorias();
    renderizarDestacadosGrid();
  }

  function renderizarDestacadosGrid() {
    const bodyEl = document.getElementById('modal-dest-body');
    if (!bodyEl) return;

    if (activeDestacadosList.length === 0) {
      bodyEl.innerHTML = `
        <div style="text-align:center; padding:44px 20px; color:var(--text-3); font-size:13px;">
          <i class="fa-regular fa-images" style="font-size:42px; opacity:0.35; margin-bottom:14px; display:block; color:#f43f5e;"></i>
          <p style="margin-bottom:14px; font-weight:500;">Este personaje aún no cuenta con momentos destacados registrados.</p>
          <button type="button" class="btn btn-primary" onclick="abrirModalSubirDestacado()" style="background: linear-gradient(135deg, #f43f5e, #be123c); border:none; padding:8px 16px; font-size:12px; box-shadow: 0 4px 14px rgba(244, 63, 94, 0.35);">
            <i class="fa-solid fa-cloud-arrow-up" style="margin-right:6px;"></i>Subir el primer destacado
          </button>
        </div>
      `;
      return;
    }

    let currentDestacadosMediaType = window._destacadosMediaType || 'all';

    const porCategoria = activeDestacadosList.filter(item => {
      if (currentDestacadosFilter === 'todas') return true;
      const c = (item.categoria || '').trim().toLowerCase();
      if (currentDestacadosFilter === 'sin categoria') {
        return !c || c === 'sin categoria' || c === 'sin categoría' || !['pose', 'culos', 'tetas', 'mamada'].includes(c);
      }
      return c === currentDestacadosFilter;
    });

    const isItemVideo = (item) => item.tipo === 'video' || (item.imagen && /\.(mp4|webm|mov|mkv|ogv|ogg|avi|wmv|flv)$/i.test(item.imagen));

    const totalVideos = porCategoria.filter(isItemVideo).length;
    const totalFotos = porCategoria.length - totalVideos;

    const filtrados = porCategoria.filter(item => {
      if (currentDestacadosMediaType === 'video') return isItemVideo(item);
      if (currentDestacadosMediaType === 'image') return !isItemVideo(item);
      return true;
    });

    let mediaTabsHtml = `
      <div class="modal-destacados-media-tabs">
        <button type="button" class="modal-media-tab ${currentDestacadosMediaType === 'all' ? 'active' : ''}" onclick="window._destacadosMediaType = 'all'; renderizarDestacadosGrid();">
          <i class="fa-solid fa-border-all"></i> Todos (${porCategoria.length})
        </button>
        <button type="button" class="modal-media-tab ${currentDestacadosMediaType === 'video' ? 'active' : ''}" onclick="window._destacadosMediaType = 'video'; renderizarDestacadosGrid();">
          <i class="fa-solid fa-video"></i> Videos (${totalVideos})
        </button>
        <button type="button" class="modal-media-tab ${currentDestacadosMediaType === 'image' ? 'active' : ''}" onclick="window._destacadosMediaType = 'image'; renderizarDestacadosGrid();">
          <i class="fa-solid fa-image"></i> Fotos (${totalFotos})
        </button>
      </div>
    `;

    if (filtrados.length === 0) {
      bodyEl.innerHTML = `
        ${mediaTabsHtml}
        <div style="text-align:center; padding:36px 16px; color:var(--text-3); font-size:13px;">
          <i class="fa-solid fa-filter" style="font-size:30px; opacity:0.3; margin-bottom:10px; display:block;"></i>
          No hay elementos para el formato seleccionado.
        </div>
      `;
      return;
    }

    let gridHtml = mediaTabsHtml + '<div class="modal-destacados-grid">';
    filtrados.forEach(item => {
      const imgUrl = item.imagen_url || `/imagenes/destacados/${item.imagen}`;
      const isVideo = isItemVideo(item);
      const fname = (item.imagen || imgUrl.split('/').pop() || '').split('?')[0].split('#')[0];
      const thumbUrl = isVideo
        ? (item.thumbnail_url || (fname ? `/api/thumb/video/${encodeURIComponent(fname)}` : '/imagenes/retratos/default.png'))
        : imgUrl;
      const meta = getCategoriaMeta(item.categoria);

      gridHtml += `
        <div 
          class="modal-destacado-item" 
          data-video-url="${isVideo ? imgUrl : ''}"
          onclick="openLightbox('${imgUrl}', '${isVideo ? 'video' : 'image'}')" 
          data-tooltip="${isVideo ? 'Reproducir video destacado' : 'Ampliar imagen destacada'}"
        >
          <span class="modal-destacado-tag ${meta.cssClass}">
            <i class="fa-solid ${meta.icon}"></i> ${meta.label}
          </span>
          <button 
            type="button" 
            class="modal-destacado-del" 
            title="Eliminar este momento destacado" 
            onclick="eliminarDestacado(event, ${item.id})"
          >
            <i class="fa-solid fa-trash"></i>
          </button>
          ${isVideo ? `
            <img class="modal-video-poster" src="${thumbUrl}" alt="Destacado" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='/imagenes/retratos/default.png';">
            <div class="modal-destacado-play"><i class="fa-solid fa-play"></i></div>
            <div class="modal-video-loader" aria-hidden="true">
              <span class="modal-video-spinner"></span>
              <span class="modal-video-loader-text">Cargando...</span>
            </div>
            <button class="modal-destacado-audio-btn" type="button" title="Activar/Silenciar sonido" aria-label="Audio">
              <i class="fa-solid fa-volume-xmark"></i>
            </button>
          ` : `
            <img src="${imgUrl}" alt="Destacado" loading="lazy" decoding="async">
          `}
        </div>
      `;
    });
    gridHtml += '</div>';
    bodyEl.innerHTML = gridHtml;

    // Vista previa bajo demanda: crea <video> SOLO en hover y lo destruye al salir para liberar memoria
    bodyEl.querySelectorAll('.modal-destacado-item').forEach(card => {
      const videoUrl = card.dataset.videoUrl;
      const audioBtn = card.querySelector('.modal-destacado-audio-btn');
      const loader = card.querySelector('.modal-video-loader');
      if (videoUrl) {
        let activeVid = null;
        let modalHoverTimer = null;
        let isHovered = false;
        let wantUnmuted = false;

        const showLoader = () => {
          if (loader && isHovered) loader.classList.add('is-visible');
        };
        const hideLoader = () => {
          if (loader) loader.classList.remove('is-visible');
        };
        const destroyVid = () => {
          hideLoader();
          if (activeVid) {
            try { activeVid.pause(); } catch (_) {}
            try { activeVid.removeAttribute('src'); activeVid.load(); } catch (_) {}
            try { activeVid.remove(); } catch (_) {}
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

        card.addEventListener('mouseenter', () => {
          isHovered = true;
          clearTimeout(modalHoverTimer);
          modalHoverTimer = setTimeout(() => {
            if (!isHovered) return;
            destroyVid();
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
            vid.addEventListener('error', hideLoader, { once: true });

            card.appendChild(vid);
            activeVid = vid;
            const p = vid.play();
            if (p !== undefined) p.catch(() => {});
          }, 150);
        });

        card.addEventListener('mouseleave', () => {
          isHovered = false;
          clearTimeout(modalHoverTimer);
          destroyVid();
        });

        card.addEventListener('click', () => {
          isHovered = false;
          clearTimeout(modalHoverTimer);
          destroyVid();
        });
      }
    });
  }

  async function eliminarDestacado(e, destacadoId) {
    if (e) e.stopPropagation();

    const confirmado = await window.mostrarModalConfirmacion({
      titulo: 'Eliminar Momento Destacado',
      subtitulo: '¿Eliminar este momento destacado?',
      mensaje: 'Esta acción eliminará el archivo multimedia permanentemente y no se puede deshacer.',
      textoAceptar: 'Eliminar',
      textoCancelar: 'Cancelar',
      tipo: 'danger',
      icono: 'fa-trash-can'
    });

    if (!confirmado) {
      return;
    }

    try {
      const res = await fetch(`/destacados/${destacadoId}`, { method: 'DELETE' });
      if (!res.ok) {
        throw new Error('No se pudo eliminar el momento destacado.');
      }
      activeDestacadosList = activeDestacadosList.filter(d => d.id !== destacadoId);
      actualizarConteosCategorias();
      renderizarDestacadosGrid();
      mostrarToast('Momento destacado eliminado correctamente.', 'success');
    } catch (err) {
      mostrarToast(err.message || 'Error al eliminar el destacado.', 'error');
    }
  }

  function cerrarModalDestacados(e) {
    if (e && e.target !== e.currentTarget && !e.target.closest('.modal-header button') && !e.target.closest('.modal-footer button')) {
      return;
    }
    const modal = document.getElementById('modal-destacados');
    if (modal) modal.classList.remove('open');
  }

  function irAGaleriaDestacados() {
    if (activeDestacadosCharName) {
      location.href = `/galeria?category=destacados&q=${encodeURIComponent(activeDestacadosCharName)}`;
    } else {
      location.href = '/galeria?category=destacados';
    }
  }

  // ==========================================
  // Modal de Subida de Destacados
  // ==========================================
  function abrirModalSubirDestacado() {
    if (!activeDestacadosCharId) return;

    const modal = document.getElementById('modal-subir-destacado');
    const nameEl = document.getElementById('modal-subir-char-name');
    const idInput = document.getElementById('subir-dest-personaje-id');

    if (nameEl) nameEl.textContent = activeDestacadosCharName;
    if (idInput) idInput.value = activeDestacadosCharId;

    // Resetear formulario
    archivosParaSubir = [];
    categoriaActualPredeterminada = 'pose';
    const fileInput = document.getElementById('dest-file-input');
    if (fileInput) fileInput.value = '';

    const previewsContainer = document.getElementById('dest-previews-container');
    if (previewsContainer) {
      previewsContainer.style.display = 'none';
      previewsContainer.innerHTML = '';
    }

    const progressBar = document.getElementById('dest-upload-progress');
    if (progressBar) progressBar.style.display = 'none';

    // Seleccionar pose por defecto
    const catPose = document.querySelector('input[name="dest_categoria"][value="pose"]');
    if (catPose) catPose.checked = true;

    // Seleccionar auto por defecto
    const tipoAuto = document.querySelector('input[name="dest_tipo"][value="auto"]');
    if (tipoAuto) tipoAuto.checked = true;
    actualizarBadgeTipo();

    const submitBtn = document.getElementById('btn-submit-subir-dest');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="fa-solid fa-upload" style="margin-right:6px;"></i>Subir al Personaje';
    }

    if (modal) modal.classList.add('open');
  }

  function cerrarModalSubirDestacado(e) {
    if (e && e.target !== e.currentTarget && !e.target.closest('.modal-header button') && !e.target.closest('.modal-footer button')) {
      return;
    }
    const modal = document.getElementById('modal-subir-destacado');
    if (modal) modal.classList.remove('open');
  }

  function actualizarCategoriaPredeterminada(nuevaCat) {
    categoriaActualPredeterminada = nuevaCat || 'pose';
  }

  function cambiarCategoriaItem(index, nuevaCat) {
    if (archivosParaSubir[index]) {
      archivosParaSubir[index].categoria = nuevaCat;
      archivosParaSubir[index].categoriaModificadaManualmente = true;
    }
  }

  function actualizarBadgeTipo() {
    const badge = document.getElementById('dest-tipo-badge');
    const selectedTipo = document.querySelector('input[name="dest_tipo"]:checked')?.value || 'auto';
    if (!badge) return;

    if (selectedTipo === 'imagen') {
      badge.innerHTML = '<i class="fa-solid fa-image"></i> Imagen Forzada';
      badge.style.background = 'rgba(56, 189, 248, 0.2)';
      badge.style.color = '#38bdf8';
      badge.style.borderColor = 'rgba(56, 189, 248, 0.35)';
    } else if (selectedTipo === 'video') {
      badge.innerHTML = '<i class="fa-solid fa-video"></i> Video Forzado';
      badge.style.background = 'rgba(244, 63, 94, 0.2)';
      badge.style.color = '#fb7185';
      badge.style.borderColor = 'rgba(244, 63, 94, 0.35)';
    } else {
      // Auto detección
      if (archivosParaSubir.length > 0) {
        const hasVid = archivosParaSubir.some(item => esArchivoVideo((item.file || item).name));
        const hasImg = archivosParaSubir.some(item => !esArchivoVideo((item.file || item).name));
        if (hasVid && hasImg) {
          badge.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> Mixto Auto';
        } else if (hasVid) {
          badge.innerHTML = '<i class="fa-solid fa-video"></i> Video Auto';
        } else {
          badge.innerHTML = '<i class="fa-solid fa-image"></i> Imagen Auto';
        }
      } else {
        badge.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> Auto';
      }
      badge.style.background = 'rgba(244, 63, 94, 0.18)';
      badge.style.color = '#fb7185';
      badge.style.borderColor = 'rgba(244, 63, 94, 0.3)';
    }
  }

  function esArchivoVideo(filename) {
    return /\.(mp4|webm|mkv|avi|mov|wmv|flv|ogv|ogg)$/i.test(filename || '');
  }

  function formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  function manejarArchivosSeleccionados(files) {
    if (!files || files.length === 0) return;
    const nuevos = Array.from(files).map(f => ({
      file: f,
      categoria: categoriaActualPredeterminada,
      categoriaModificadaManualmente: false
    }));
    archivosParaSubir = [...archivosParaSubir, ...nuevos];
    const fileInput = document.getElementById('dest-file-input');
    if (fileInput) fileInput.value = '';
    renderizarPreviewsSubida();
    actualizarBadgeTipo();
  }

  function removerArchivoSubida(index) {
    archivosParaSubir.splice(index, 1);
    renderizarPreviewsSubida();
    actualizarBadgeTipo();
  }

  function renderizarPreviewsSubida() {
    const container = document.getElementById('dest-previews-container');
    if (!container) return;

    if (archivosParaSubir.length === 0) {
      container.style.display = 'none';
      container.innerHTML = '';
      return;
    }

    container.style.display = 'flex';
    let html = '';
    const categoriasDisponibles = [
      { val: 'pose', label: 'Pose' },
      { val: 'culos', label: 'Culos' },
      { val: 'tetas', label: 'Tetas' },
      { val: 'mamada', label: 'Mamada' },
      { val: 'sin categoria', label: 'Sin Categoría' }
    ];

    archivosParaSubir.forEach((item, idx) => {
      const f = item.file;
      const isVid = esArchivoVideo(f.name);
      const url = URL.createObjectURL(f);
      const catActual = item.categoria || categoriaActualPredeterminada;

      const optionsHtml = categoriasDisponibles.map(c => `
        <option value="${c.val}" ${c.val === catActual ? 'selected' : ''}>${c.label}</option>
      `).join('');

      html += `
        <div class="dest-preview-item">
          ${isVid 
            ? `<video src="${url}" class="dest-preview-thumb" muted preload="metadata"></video>` 
            : `<img src="${url}" class="dest-preview-thumb" alt="Preview">`}
          <div class="dest-preview-info">
            <div class="dest-preview-name" title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</div>
            <div class="dest-preview-meta">
              <span>${formatBytes(f.size)}</span>
              <span class="dest-preview-type-badge ${isVid ? 'badge-video' : 'badge-image'}">${isVid ? 'Video' : 'Imagen'}</span>
            </div>
          </div>
          <div class="dest-preview-cat-wrap">
            <select class="dest-preview-cat-select" onchange="cambiarCategoriaItem(${idx}, this.value)" title="Categoría para este archivo">
              ${optionsHtml}
            </select>
          </div>
          <button type="button" class="dest-preview-remove" onclick="removerArchivoSubida(${idx})" title="Quitar archivo">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      `;
    });
    container.innerHTML = html;
  }

  // Setup Drag & Drop
  document.addEventListener('DOMContentLoaded', () => {
    const dropzone = document.getElementById('dest-dropzone');
    if (dropzone) {
      ['dragenter', 'dragover'].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
          e.preventDefault();
          e.stopPropagation();
          dropzone.classList.add('dragover');
        });
      });
      ['dragleave', 'drop'].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
          e.preventDefault();
          e.stopPropagation();
          dropzone.classList.remove('dragover');
        });
      });
      dropzone.addEventListener('drop', (e) => {
        if (e.dataTransfer && e.dataTransfer.files) {
          manejarArchivosSeleccionados(e.dataTransfer.files);
        }
      });
    }
  });

  async function enviarNuevoDestacado(e) {
    e.preventDefault();
    if (archivosParaSubir.length === 0) {
      if (typeof mostrarToast === 'function') {
        mostrarToast('Por favor selecciona al menos un archivo para subir.', 'warning');
      } else {
        alert('Por favor selecciona al menos un archivo de imagen o video para subir.');
      }
      return;
    }

    const personajeId = document.getElementById('subir-dest-personaje-id')?.value;
    if (!personajeId) {
      if (typeof mostrarToast === 'function') {
        mostrarToast('No se pudo identificar el personaje.', 'error');
      } else {
        alert('No se pudo identificar el personaje.');
      }
      return;
    }

    const categoriaPred = document.querySelector('input[name="dest_categoria"]:checked')?.value || categoriaActualPredeterminada || 'pose';
    const tipo = document.querySelector('input[name="dest_tipo"]:checked')?.value || 'auto';

    const submitBtn = document.getElementById('btn-submit-subir-dest');
    const progressContainer = document.getElementById('dest-upload-progress');
    const progressBar = document.getElementById('dest-progress-bar');
    const progressLabel = document.getElementById('dest-progress-label');
    const progressPct = document.getElementById('dest-progress-pct');

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="margin-right:6px;"></i>Subiendo...';
    }
    if (progressContainer) progressContainer.style.display = 'block';
    if (progressBar) progressBar.style.width = '30%';
    if (progressPct) progressPct.textContent = '30%';
    if (progressLabel) progressLabel.textContent = `Subiendo ${archivosParaSubir.length} archivo(s)...`;

    try {
      const formData = new FormData();
      formData.append('categoria', categoriaPred);
      formData.append('tipo', tipo);
      formData.append('personaje_id', personajeId);

      archivosParaSubir.forEach(item => {
        const f = item.file || item;
        const c = item.categoria || categoriaPred;
        formData.append('archivos', f);
        formData.append('categorias', c);
      });

      if (progressBar) progressBar.style.width = '65%';
      if (progressPct) progressPct.textContent = '65%';

      const res = await fetch('/destacados/con-archivos-multiples', {
        method: 'POST',
        body: formData
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.detail || 'Error al subir los momentos destacados.');
      }

      if (progressBar) progressBar.style.width = '100%';
      if (progressPct) progressPct.textContent = '100%';

      if (typeof mostrarToast === 'function') {
        mostrarToast(`¡${archivosParaSubir.length} momentos destacados subidos exitosamente!`, 'success');
      }

      // Cerrar modal de subida
      cerrarModalSubirDestacado();

      // Refrescar modal de destacados
      await abrirModalDestacados(personajeId, activeDestacadosCharName);

    } catch (err) {
      if (typeof mostrarToast === 'function') {
        mostrarToast(err.message || 'Ocurrió un error al subir los destacados.', 'error');
      } else {
        alert(err.message || 'Ocurrió un error al subir los destacados.');
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fa-solid fa-upload" style="margin-right:6px;"></i>Subir al Personaje';
      }
      if (progressContainer) progressContainer.style.display = 'none';
    }
  }

  // Exponer funciones globales para interacción desde HTML
  window.actualizarCategoriaPredeterminada = actualizarCategoriaPredeterminada;
  window.cambiarCategoriaItem = cambiarCategoriaItem;
  window.manejarArchivosSeleccionados = manejarArchivosSeleccionados;
  window.removerArchivoSubida = removerArchivoSubida;
  window.abrirModalSubirDestacado = abrirModalSubirDestacado;
  window.cerrarModalSubirDestacado = cerrarModalSubirDestacado;
  window.enviarNuevoDestacado = enviarNuevoDestacado;

  // ==========================================
  // Combobox Buscador de Juego para Modal de Edición
  // ==========================================
  const editJuegoCombobox = document.getElementById('edit-juego-combobox');
  const editJuegoSearchInput = document.getElementById('edit-juego-search-input');
  const editJuegoDropdown = document.getElementById('edit-juego-dropdown');
  const editJuegoOptionsList = document.getElementById('edit-juego-options-list');
  const editJuegoEmptyState = document.getElementById('edit-juego-empty-state');
  const editJuegoClearBtn = document.getElementById('edit-juego-clear-btn');
  const editCharJuegoSelect = document.getElementById('edit-char-juego');

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function normalizarTextoTablas(txt) {
    return (txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  }

  let editJuegosLista = [];
  if (editCharJuegoSelect) {
    editJuegosLista = Array.from(editCharJuegoSelect.options)
      .filter(o => o.value)
      .map(o => ({
        id: o.value,
        nombre: o.text,
        calidad: o.dataset.calidad !== undefined ? parseInt(o.dataset.calidad, 10) : 80
      }));
  }

  function renderizarOpcionesEditarJuego(filtro = '') {
    if (!editJuegoOptionsList) return;
    const term = normalizarTextoTablas(filtro);
    const filtrados = editJuegosLista.filter(j => normalizarTextoTablas(j.nombre).includes(term));
    editJuegoOptionsList.innerHTML = '';

    if (filtrados.length === 0) {
      if (editJuegoEmptyState) editJuegoEmptyState.style.display = 'flex';
      editJuegoOptionsList.style.display = 'none';
      return;
    }

    if (editJuegoEmptyState) editJuegoEmptyState.style.display = 'none';
    editJuegoOptionsList.style.display = 'flex';

    filtrados.forEach(j => {
      const isSelected = String(editCharJuegoSelect.value) === String(j.id);
      const opt = document.createElement('div');
      opt.className = `combobox-option ${isSelected ? 'is-selected' : ''}`;
      opt.innerHTML = `
        <div class="combobox-option-left">
          <i class="fa-solid fa-gamepad"></i>
          <span class="combobox-option-name">${escapeHtml(j.nombre)}</span>
        </div>
        ${isSelected ? '<i class="fa-solid fa-check combobox-option-check"></i>' : ''}
      `;
      opt.addEventListener('mousedown', (e) => {
        e.preventDefault();
        seleccionarJuegoEditar(j);
      });
      editJuegoOptionsList.appendChild(opt);
    });
  }

  function abrirDropdownEditarJuego() {
    if (!editJuegoCombobox) return;
    editJuegoCombobox.classList.add('is-open', 'is-focused');
    editJuegoDropdown.style.display = 'block';
    renderizarOpcionesEditarJuego(editJuegoSearchInput.value.trim());
  }

  function cerrarDropdownEditarJuego() {
    if (!editJuegoCombobox) return;
    editJuegoCombobox.classList.remove('is-open', 'is-focused');
    editJuegoDropdown.style.display = 'none';

    const selectedOpt = editCharJuegoSelect.options[editCharJuegoSelect.selectedIndex];
    if (selectedOpt && selectedOpt.value) {
      editJuegoSearchInput.value = selectedOpt.text;
      editJuegoCombobox.classList.add('has-value');
      if (editJuegoClearBtn) editJuegoClearBtn.style.display = 'flex';
    } else {
      editJuegoSearchInput.value = '';
      editJuegoCombobox.classList.remove('has-value');
      if (editJuegoClearBtn) editJuegoClearBtn.style.display = 'none';
    }
  }

  function seleccionarJuegoEditar(juego) {
    editCharJuegoSelect.value = juego.id;
    editJuegoSearchInput.value = juego.nombre;
    editJuegoCombobox.classList.add('has-value');
    if (editJuegoClearBtn) editJuegoClearBtn.style.display = 'flex';

    // Autoasignar calidad del juego seleccionado
    const v1Input = document.getElementById('edit-char-v1');
    const badgeV1 = document.getElementById('edit-v1-juego-badge');
    if (v1Input && juego.calidad !== undefined) {
      v1Input.value = juego.calidad;
      if (badgeV1) badgeV1.style.display = 'inline-block';
      actualizarCalculoEdicionEnVivo();
    }
    cerrarDropdownEditarJuego();
  }

  if (editJuegoSearchInput) {
    editJuegoSearchInput.addEventListener('focus', abrirDropdownEditarJuego);
    editJuegoSearchInput.addEventListener('click', () => {
      if (!editJuegoCombobox.classList.contains('is-open')) abrirDropdownEditarJuego();
    });
    editJuegoSearchInput.addEventListener('input', (e) => {
      const val = e.target.value;
      if (val.length > 0) {
        if (editJuegoClearBtn) editJuegoClearBtn.style.display = 'flex';
        editJuegoCombobox.classList.add('has-value');
      } else {
        if (editJuegoClearBtn) editJuegoClearBtn.style.display = 'none';
        editJuegoCombobox.classList.remove('has-value');
      }
      editJuegoDropdown.style.display = 'block';
      editJuegoCombobox.classList.add('is-open');
      renderizarOpcionesEditarJuego(val);
    });
  }

  if (editJuegoClearBtn) {
    editJuegoClearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      editCharJuegoSelect.value = '';
      editJuegoSearchInput.value = '';
      editJuegoCombobox.classList.remove('has-value');
      editJuegoClearBtn.style.display = 'none';
      const badgeV1 = document.getElementById('edit-v1-juego-badge');
      if (badgeV1) badgeV1.style.display = 'none';
      editJuegoSearchInput.focus();
      abrirDropdownEditarJuego();
    });
  }

  document.addEventListener('click', (e) => {
    if (editJuegoCombobox && !editJuegoCombobox.contains(e.target)) {
      if (editJuegoCombobox.classList.contains('is-open')) {
        cerrarDropdownEditarJuego();
      }
    }
  });

  // ==========================================
  // Gestión del Modal de Edición con Guardado en Caliente
  // ==========================================
  function escapeAttr(str) {
    if (!str) return '';
    return String(str)
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/"/g, '&quot;');
  }

  function getPuestoClass(total) {
    if (total >= 80) return 'puesto-oro';
    if (total >= 60) return 'puesto-plata';
    if (total >= 40) return 'puesto-bronce';
    return 'puesto-normal';
  }

  function getStarsTooltip(total) {
    if (total >= 80) return '5 estrellas (≥80 pts)';
    if (total >= 60) return '4 estrellas (≥60 pts)';
    if (total >= 40) return '3 estrellas (≥40 pts)';
    if (total >= 20) return '2 estrellas (≥20 pts)';
    return '1 estrella (<20 pts)';
  }

  function generarEstrellasHTML(total) {
    if (total >= 80) {
      return `
        <i class="fa-solid fa-star star-gold"></i>
        <i class="fa-solid fa-star star-gold"></i>
        <i class="fa-solid fa-star star-gold"></i>
        <i class="fa-solid fa-star star-gold"></i>
        <i class="fa-solid fa-star star-gold"></i>
      `;
    } else if (total >= 60) {
      return `
        <i class="fa-solid fa-star star-silver"></i>
        <i class="fa-solid fa-star star-silver"></i>
        <i class="fa-solid fa-star star-silver"></i>
        <i class="fa-solid fa-star star-silver"></i>
        <i class="fa-regular fa-star star-muted"></i>
      `;
    } else if (total >= 40) {
      return `
        <i class="fa-solid fa-star star-bronze"></i>
        <i class="fa-solid fa-star star-bronze"></i>
        <i class="fa-solid fa-star star-bronze"></i>
        <i class="fa-regular fa-star star-muted"></i>
        <i class="fa-regular fa-star star-muted"></i>
      `;
    } else if (total >= 20) {
      return `
        <i class="fa-solid fa-star star-accent"></i>
        <i class="fa-solid fa-star star-accent"></i>
        <i class="fa-regular fa-star star-muted"></i>
        <i class="fa-regular fa-star star-muted"></i>
        <i class="fa-regular fa-star star-muted"></i>
      `;
    } else {
      return `
        <i class="fa-solid fa-star star-accent"></i>
        <i class="fa-regular fa-star star-muted"></i>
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

  function actualizarCalculoEdicionEnVivo() {
    const v1 = parseFloat(document.getElementById('edit-char-v1').value) || 0;
    const v2 = parseFloat(document.getElementById('edit-char-v2').value) || 0;
    const v3 = parseFloat(document.getElementById('edit-char-v3').value) || 0;

    const total = Math.round(((v1 * 0.20) + (v2 * 0.35) + (v3 * 0.45)) * 100) / 100;
    
    const totalEl = document.getElementById('edit-live-total');
    if (totalEl) totalEl.textContent = total.toFixed(2);

    const starsEl = document.getElementById('edit-live-stars');
    if (starsEl) starsEl.innerHTML = generarEstrellasHTML(total);

    const tierEl = document.getElementById('edit-live-tier');
    if (tierEl) {
      if (total >= 80) {
        tierEl.className = 'edit-live-tier-badge tier-oro';
        tierEl.textContent = 'Tier Oro (≥80 pts)';
      } else if (total >= 60) {
        tierEl.className = 'edit-live-tier-badge tier-plata';
        tierEl.textContent = 'Tier Plata (≥60 pts)';
      } else if (total >= 40) {
        tierEl.className = 'edit-live-tier-badge tier-bronce';
        tierEl.textContent = 'Tier Bronce (≥40 pts)';
      } else {
        tierEl.className = 'edit-live-tier-badge tier-normal';
        tierEl.textContent = 'Tier Básico (<40 pts)';
      }
    }
  }

  // Estado y funciones para la Foto de Perfil en Modal de Edición
  let fotoPerfilSeleccionada = null;
  let fotoPerfilOriginalUrl = '';

  function manejarCambioFotoPerfil(input) {
    if (!input || !input.files || !input.files[0]) return;
    const file = input.files[0];
    if (!file.type.startsWith('image/')) {
      mostrarToast('Por favor selecciona un archivo de imagen válido (PNG, JPG, WEBP, etc.)', 'danger');
      return;
    }
    fotoPerfilSeleccionada = file;
    const previewUrl = URL.createObjectURL(file);
    const avatarImg = document.getElementById('edit-char-avatar-preview');
    if (avatarImg) avatarImg.src = previewUrl;

    const changedBadge = document.getElementById('edit-avatar-changed-badge');
    if (changedBadge) changedBadge.style.display = 'inline-flex';
    const resetBtn = document.getElementById('edit-avatar-reset-btn');
    if (resetBtn) resetBtn.style.display = 'inline-block';
  }

  function descartarCambioFotoPerfil() {
    fotoPerfilSeleccionada = null;
    const fileInput = document.getElementById('edit-char-file-input');
    if (fileInput) fileInput.value = '';
    const avatarImg = document.getElementById('edit-char-avatar-preview');
    if (avatarImg) avatarImg.src = fotoPerfilOriginalUrl || '/imagenes/retratos/default.png';
    const changedBadge = document.getElementById('edit-avatar-changed-badge');
    if (changedBadge) changedBadge.style.display = 'none';
    const resetBtn = document.getElementById('edit-avatar-reset-btn');
    if (resetBtn) resetBtn.style.display = 'none';
  }

  // Función auxiliar para fijar valor en select de forma flexible (ignora tildes, mayúsculas y mojibake)
  function setSelectValueFlexible(selectEl, value, defaultValue) {
    if (!selectEl) return;
    if (!value || value === '-' || value === 'None') {
      selectEl.value = defaultValue;
      selectEl.dispatchEvent(new Event('change'));
      return;
    }
    // 1. Intento exacto
    selectEl.value = value;
    if (selectEl.selectedIndex >= 0 && selectEl.value === value) {
      selectEl.dispatchEvent(new Event('change'));
      return;
    }
    // 2. Intento normalizado
    const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
    const targetNorm = norm(value);
    let matched = false;
    for (let i = 0; i < selectEl.options.length; i++) {
      const optNorm = norm(selectEl.options[i].value);
      if (optNorm === targetNorm || (targetNorm.length >= 4 && (optNorm.includes(targetNorm) || targetNorm.includes(optNorm)))) {
        selectEl.selectedIndex = i;
        matched = true;
        break;
      }
    }
    if (!matched) {
      selectEl.value = defaultValue;
    }
    selectEl.dispatchEvent(new Event('change'));
  }

  // Función auxiliar para sincronizar controles segmentados
  function syncSegmentedPill(targetSelector, val) {
    const input = document.querySelector(targetSelector);
    const group = document.querySelector(`.segmented-pills[data-target="${targetSelector}"]`);
    if (!group) {
      if (input) input.value = val;
      return;
    }

    const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    const targetNorm = norm(val);
    const options = group.querySelectorAll('.segmented-pill-opt');
    let matched = false;

    options.forEach(opt => {
      const optNorm = norm(opt.dataset.val);
      const isMatch = optNorm === targetNorm ||
        (targetNorm.includes('peque') && optNorm.includes('baja')) ||
        (targetNorm.includes('baja') && optNorm.includes('peque')) ||
        (targetNorm === 'si' && optNorm === 'si') ||
        (targetNorm === 'no' && optNorm === 'no');

      if (isMatch && !matched) {
        opt.classList.add('active');
        if (input) input.value = opt.dataset.val;
        matched = true;
      } else {
        opt.classList.remove('active');
      }
    });

    if (!matched && options.length > 0) {
      const defaultOpt = options[1] || options[0];
      defaultOpt.classList.add('active');
      if (input) input.value = defaultOpt.dataset.val;
    }
  }

  // Inicializar listeners de segmented pills en el modal de edición
  document.querySelectorAll('#modal-editar .segmented-pills').forEach(group => {
    const targetSelector = group.dataset.target;
    const targetInput = document.querySelector(targetSelector);
    const options = group.querySelectorAll('.segmented-pill-opt');

    options.forEach(opt => {
      opt.addEventListener('click', () => {
        options.forEach(o => o.classList.remove('active'));
        opt.classList.add('active');
        if (targetInput) {
          targetInput.value = opt.dataset.val;
          targetInput.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
    });
  });

  function abrirModalEditar(target, nombreParam, descParam, puestoParam, v1Param, v2Param, v3Param, cuerpoParam, cabelloParam, pielParam, juegoIdParam, avatarUrlParam, tamanoParam, sexParam, tamTetasParam, tamCuloParam) {
    let id, nombre, desc, puesto, v1, v2, v3, cuerpo, cabello, piel, juegoId, avatarUrl, tamano, sex, tamTetas, tamCulo;

    let el = null;
    if (target) {
      if (target.nodeType === 1) {
        el = target.closest('[data-char-id]') || target;
      } else if (target.target && target.target.nodeType === 1) {
        el = target.target.closest('[data-char-id]') || target.target;
      }
    }

    if (el && el.dataset && el.dataset.charId) {
      const d = el.dataset;
      id = d.charId;
      nombre = d.charNombre || '';
      desc = d.charDesc || '';
      puesto = d.charPuesto || '1';
      v1 = d.charV1 || 0;
      v2 = d.charV2 || 0;
      v3 = d.charV3 || 0;
      cuerpo = d.charCuerpo || 'Estandar';
      cabello = d.charCabello || 'Castaño';
      piel = d.charPiel || 'Clara / Trigueña';
      juegoId = d.charJuegoId || '';
      avatarUrl = d.charImagenUrl || '';
      tamano = d.charTamano || 'Mediana';
      sex = d.charSex || 'SI';
      tamTetas = d.charTamTetas || 'Estandar';
      tamCulo = d.charTamCulo || 'Estandar';
    } else if (target && typeof target === 'object' && !target.nodeType) {
      id = target.id || target.charId;
      nombre = target.nombre || target.charNombre || '';
      desc = target.caracteristica || target.desc || target.charDesc || '';
      puesto = target.puesto || target.charPuesto || '1';
      v1 = target.valor1 !== undefined ? target.valor1 : target.v1 !== undefined ? target.v1 : target.charV1 || 0;
      v2 = target.valor2 !== undefined ? target.valor2 : target.v2 !== undefined ? target.v2 : target.charV2 || 0;
      v3 = target.valor3 !== undefined ? target.valor3 : target.v3 !== undefined ? target.v3 : target.charV3 || 0;
      cuerpo = target.cuerpo || target.charCuerpo || 'Estandar';
      cabello = target.cabello || target.charCabello || 'Castaño';
      piel = target.piel || target.charPiel || 'Clara / Trigueña';
      juegoId = target.juego_id !== undefined ? target.juego_id : target.juegoId !== undefined ? target.juegoId : target.charJuegoId || '';
      avatarUrl = target.imagen_url || target.avatarUrl || target.charImagenUrl || '';
      tamano = target.tamano || target.charTamano || 'Mediana';
      sex = target.sex || target.charSex || 'SI';
      tamTetas = target.tamTetas || target.charTamTetas || 'Estandar';
      tamCulo = target.tamCulo || target.charTamCulo || 'Estandar';
    } else if (nombreParam !== undefined) {
      id = target;
      nombre = nombreParam;
      desc = descParam;
      puesto = puestoParam;
      v1 = v1Param;
      v2 = v2Param;
      v3 = v3Param;
      cuerpo = cuerpoParam;
      cabello = cabelloParam;
      piel = pielParam;
      juegoId = juegoIdParam;
      avatarUrl = avatarUrlParam;
      tamano = tamanoParam;
      sex = sexParam;
      tamTetas = tamTetasParam;
      tamCulo = tamCuloParam;
    } else {
      id = target;
      if (id) {
        const row = document.getElementById('char-row-' + id) || document.querySelector(`tr[data-char-id="${id}"]`);
        if (row) {
          const editBtn = row.querySelector('.action-edit') || row.querySelector('[data-char-id]');
          if (editBtn && editBtn.dataset) {
            const d = editBtn.dataset;
            nombre = d.charNombre || '';
            desc = d.charDesc || '';
            puesto = d.charPuesto || '1';
            v1 = d.charV1 || 0;
            v2 = d.charV2 || 0;
            v3 = d.charV3 || 0;
            cuerpo = d.charCuerpo || 'Estandar';
            cabello = d.charCabello || 'Castaño';
            piel = d.charPiel || 'Clara / Trigueña';
            juegoId = d.charJuegoId || '';
            avatarUrl = d.charImagenUrl || '';
            tamano = d.charTamano || 'Mediana';
            sex = d.charSex || 'SI';
            tamTetas = d.charTamTetas || 'Estandar';
            tamCulo = d.charTamCulo || 'Estandar';
          }
        }
      }
    }

    const modal = document.getElementById('modal-editar');
    document.getElementById('edit-char-id').value = id || '';
    document.getElementById('edit-char-img-url').value = avatarUrl || '';
    document.getElementById('edit-char-name').value = nombre || '';
    
    // Limpiar errores previos de validación y restablecer selección de foto previa
    limpiarErroresFormulario(document.getElementById('form-editar-personaje'));
    descartarCambioFotoPerfil();
    fotoPerfilOriginalUrl = avatarUrl || '/imagenes/retratos/default.png';

    // Limpieza de posibles mojibakes antiguos al abrir el modal
    let cleanDesc = desc || '';
    if (cleanDesc.includes('descripci') && cleanDesc.includes('Ã')) {
      cleanDesc = 'Sin descripción.';
    }
    document.getElementById('edit-char-desc').value = cleanDesc;
    
    document.getElementById('edit-char-puesto').value = puesto || 1;
    document.getElementById('edit-char-v1').value = v1 || 0;
    document.getElementById('edit-char-v2').value = v2 || 0;
    document.getElementById('edit-char-v3').value = v3 || 0;
    
    // Asignar y refrescar selectores físicos con Custom Select de forma flexible
    const cuerpoEl = document.getElementById('edit-char-cuerpo');
    setSelectValueFlexible(cuerpoEl, cuerpo, 'Estandar');

    const cabelloEl = document.getElementById('edit-char-cabello');
    setSelectValueFlexible(cabelloEl, cabello, 'Castaño');

    const pielEl = document.getElementById('edit-char-piel');
    setSelectValueFlexible(pielEl, piel, 'Clara / Trigueña');

    // Sincronizar controles segmentados de tamaño, sex, tetas, culo
    syncSegmentedPill('#edit-char-tamano', (tamano && tamano !== '-') ? tamano : 'Mediana');
    syncSegmentedPill('#edit-char-sex', (sex && sex !== '-') ? sex : 'SI');
    syncSegmentedPill('#edit-char-tamTetas', (tamTetas && tamTetas !== '-') ? tamTetas : 'Estandar');
    syncSegmentedPill('#edit-char-tamCulo', (tamCulo && tamCulo !== '-') ? tamCulo : 'Estandar');
    
    const avatarImg = document.getElementById('edit-char-avatar-preview');
    if (avatarImg) {
      avatarImg.src = fotoPerfilOriginalUrl;
      avatarImg.onerror = () => { avatarImg.src = '/imagenes/retratos/default.png'; };
    }

    const subTitle = document.getElementById('edit-char-subtitle');
    if (subTitle) subTitle.textContent = `Editando a ${nombre || 'Personaje'} · Puesto #${puesto || 1}`;

    // Actualizar cálculo ponderado en vivo
    actualizarCalculoEdicionEnVivo();

    // Sincronizar combobox del juego
    const juegoSelect = document.getElementById('edit-char-juego');
    const badgeV1 = document.getElementById('edit-v1-juego-badge');
    if (juegoSelect && juegoId) {
      juegoSelect.value = juegoId;
      const opt = juegoSelect.options[juegoSelect.selectedIndex];
      if (editJuegoSearchInput && opt) {
        editJuegoSearchInput.value = opt.text;
        if (editJuegoCombobox) editJuegoCombobox.classList.add('has-value');
        if (editJuegoClearBtn) editJuegoClearBtn.style.display = 'flex';
      }
      if (badgeV1) badgeV1.style.display = 'inline-block';
      if (opt && opt.dataset.calidad !== undefined) {
        document.getElementById('edit-char-v1').value = parseInt(opt.dataset.calidad, 10);
        actualizarCalculoEdicionEnVivo();
      }
    } else {
      if (badgeV1) badgeV1.style.display = 'none';
      if (editJuegoSearchInput) {
        editJuegoSearchInput.value = '';
        if (editJuegoCombobox) editJuegoCombobox.classList.remove('has-value');
        if (editJuegoClearBtn) editJuegoClearBtn.style.display = 'none';
      }
    }

    // Si no teníamos el nombre cargado, hidratar desde la API asíncronamente
    if (!nombre && id) {
      fetch(`/personajes/${id}`)
        .then(r => r.json())
        .then(d => {
          if (!d) return;
          if (d.nombre) {
            document.getElementById('edit-char-name').value = d.nombre || '';
            if (subTitle) subTitle.textContent = `Editando a ${d.nombre} · Puesto #${d.puesto || puesto || 1}`;
          }
          if (d.caracteristica && !cleanDesc) document.getElementById('edit-char-desc').value = d.caracteristica;
          if (d.puesto) document.getElementById('edit-char-puesto').value = d.puesto;
          if (d.valor1 !== undefined) document.getElementById('edit-char-v1').value = d.valor1;
          if (d.valor2 !== undefined) document.getElementById('edit-char-v2').value = d.valor2;
          if (d.valor3 !== undefined) document.getElementById('edit-char-v3').value = d.valor3;
          if (d.imagen_url) {
            document.getElementById('edit-char-img-url').value = d.imagen_url;
            fotoPerfilOriginalUrl = d.imagen_url;
            if (avatarImg) avatarImg.src = d.imagen_url;
          }
          if (d.cuerpo) setSelectValueFlexible(cuerpoEl, d.cuerpo, 'Estandar');
          if (d.cabello) setSelectValueFlexible(cabelloEl, d.cabello, 'Castaño');
          if (d.piel) setSelectValueFlexible(pielEl, d.piel, 'Clara / Trigueña');
          if (d.tamano) syncSegmentedPill('#edit-char-tamano', d.tamano);
          if (d.sex) syncSegmentedPill('#edit-char-sex', d.sex);
          if (d.tamTetas) syncSegmentedPill('#edit-char-tamTetas', d.tamTetas);
          if (d.tamCulo) syncSegmentedPill('#edit-char-tamCulo', d.tamCulo);
          if (juegoSelect && d.juego_id) {
            juegoSelect.value = d.juego_id;
            const opt = juegoSelect.options[juegoSelect.selectedIndex];
            if (editJuegoSearchInput && opt) {
              editJuegoSearchInput.value = opt.text;
              if (editJuegoCombobox) editJuegoCombobox.classList.add('has-value');
              if (editJuegoClearBtn) editJuegoClearBtn.style.display = 'flex';
            }
          }
          actualizarCalculoEdicionEnVivo();
        })
        .catch(() => {});
    }

    if (modal) modal.classList.add('open');
  }

  function cerrarModalEditar(e) {
    if (e && e.target !== e.currentTarget && !e.target.closest('.modal-header button') && !e.target.closest('.modal-footer button')) {
      return;
    }
    const modal = document.getElementById('modal-editar');
    if (modal) modal.classList.remove('open');
    if (editJuegoDropdown) editJuegoDropdown.style.display = 'none';
    if (editJuegoCombobox) editJuegoCombobox.classList.remove('is-open', 'is-focused');
    descartarCambioFotoPerfil();
  }

  function actualizarFilaPersonajeEnCaliente(data, payload) {
    const row = document.getElementById('char-row-' + data.id);
    if (!row) return;

    const nombre = data.nombre || payload.nombre;
    const desc = data.caracteristica !== undefined ? data.caracteristica : payload.caracteristica;
    const descLimpia = desc && desc.trim() ? desc.trim() : 'Sin descripción';
    const total = parseFloat(data.total) || 0;
    const puesto = data.puesto || payload.puesto;
    const v1 = data.valor1 !== undefined ? data.valor1 : payload.valor1;
    const v2 = data.valor2 !== undefined ? data.valor2 : payload.valor2;
    const v3 = data.valor3 !== undefined ? data.valor3 : payload.valor3;
    const cuerpo = data.cuerpo || payload.cuerpo || '';
    const cabello = data.cabello || payload.cabello || '';
    const piel = data.piel || payload.piel || '';
    const juegoId = data.juego_id || payload.juego_id;
    
    // Obtener nombre del juego seleccionado
    const juegoSelect = document.getElementById('edit-char-juego');
    let juegoNombre = 'Sin juego';
    if (juegoSelect && juegoSelect.selectedIndex >= 0) {
      juegoNombre = juegoSelect.options[juegoSelect.selectedIndex].text || 'Sin juego';
    }

    // 1. Actualizar atributos data-* en la fila para filtros y búsquedas en tiempo real
    row.setAttribute('data-name', (nombre + ' ' + descLimpia).toLowerCase());
    row.setAttribute('data-total', total);
    row.setAttribute('data-juego', (juegoNombre || '').toLowerCase());
    row.setAttribute('data-puesto', puesto);

    // 2. Actualizar Celda de Nombre y Juego
    const nameEl = row.querySelector('.tbl-personaje-name');
    if (nameEl) nameEl.textContent = nombre;

    const subGameEl = row.querySelector('.tbl-personaje-sub .tbl-game-name');
    if (subGameEl) {
      subGameEl.textContent = juegoNombre;
    } else {
      const subEl = row.querySelector('.tbl-personaje-sub');
      if (subEl) subEl.textContent = juegoNombre;
    }
    const subContainer = row.querySelector('.tbl-personaje-sub');
    if (subContainer) {
      subContainer.setAttribute('data-tooltip', descLimpia ? `Descripción: ${descLimpia}` : `Juego: ${juegoNombre}`);
    }

    // 3. Actualizar Puesto y Medalla
    const puestoBadge = row.querySelector('.tbl-puesto-badge');
    const puestoNum = row.querySelector('.tbl-puesto-num');
    if (puestoNum) puestoNum.textContent = puesto;
    if (puestoBadge) {
      puestoBadge.className = 'tbl-puesto-badge ' + getPuestoClass(total);
    }

    // 4. Actualizar Puntuación Total y Estrellas
    const scoreNum = row.querySelector('.score-num');
    if (scoreNum) scoreNum.textContent = total.toFixed(2).replace(/\.00$/, '');

    const starsRow = row.querySelector('.tbl-stars-row');
    if (starsRow) {
      starsRow.innerHTML = generarEstrellasHTML(total);
      starsRow.setAttribute('data-tooltip', getStarsTooltip(total));
    }

    // 5. Actualizar Píldora de Videojuego si existiera
    const gamePill = row.querySelector('.tbl-game-pill');
    if (gamePill) {
      const gameNameEl = gamePill.querySelector('.tbl-game-name');
      if (gameNameEl) gameNameEl.textContent = juegoNombre;
      gamePill.setAttribute('data-tooltip', 'Juego: ' + juegoNombre);
    }

    // 6. Actualizar Retrato del Avatar y Tooltip
    const avatarBox = row.querySelector('.tbl-avatar-box');
    if (avatarBox) avatarBox.setAttribute('data-tooltip', 'Ver retrato de ' + nombre);
    const avatarImg = row.querySelector('.tbl-avatar-img');
    if (avatarImg) avatarImg.setAttribute('alt', nombre);

    if (data.imagen_url) {
      const cacheBustUrl = data.imagen_url.includes('?') 
        ? `${data.imagen_url}&t=${Date.now()}` 
        : `${data.imagen_url}?t=${Date.now()}`;
      if (avatarImg) avatarImg.src = cacheBustUrl;
      if (avatarBox) {
        avatarBox.dataset.imgUrl = data.imagen_url;
        avatarBox.setAttribute('onclick', "openLightbox(this.dataset.imgUrl, 'image')");
      }
    }

    const tamano = data.tamano || payload.tamano || 'Mediana';
    const sex = data.sex || payload.sex || 'SI';
    const tamTetas = data.tamTetas || payload.tamTetas || 'Estandar';
    const tamCulo = data.tamCulo || payload.tamCulo || 'Estandar';

    row.setAttribute('data-cuerpo', cuerpo);
    row.setAttribute('data-cabello', cabello);
    row.setAttribute('data-piel', piel);
    row.setAttribute('data-tamano', tamano);
    row.setAttribute('data-sex', sex);
    row.setAttribute('data-tam-tetas', tamTetas);
    row.setAttribute('data-tam-culo', tamCulo);

    // Actualizar Celda de Sexo
    const sexBadge = row.querySelector('.tbl-sex-badge');
    if (sexBadge) {
      const isSi = String(sex).toUpperCase().trim() === 'SI';
      sexBadge.className = `tbl-sex-badge ${isSi ? 'sex-si' : 'sex-no'}`;
      sexBadge.setAttribute('data-tooltip', `Sexo: ${isSi ? 'SÍ' : 'NO'}`);
      sexBadge.innerHTML = `
        <i class="fa-solid ${isSi ? 'fa-check' : 'fa-xmark'}"></i>
        <span class="tbl-sex-text">${isSi ? 'SÍ' : 'NO'}</span>
      `;
    }

    // 7. Actualizar los botones de acción para que una posterior apertura use los nuevos datos
    const avatarUrl = data.imagen_url || document.getElementById('edit-char-img-url')?.value || (avatarImg ? avatarImg.src : '');
    
    const editBtn = row.querySelector('.action-edit');
    if (editBtn) {
      editBtn.dataset.charId = data.id;
      editBtn.dataset.charNombre = nombre;
      editBtn.dataset.charDesc = descLimpia;
      editBtn.dataset.charPuesto = puesto;
      editBtn.dataset.charV1 = v1;
      editBtn.dataset.charV2 = v2;
      editBtn.dataset.charV3 = v3;
      editBtn.dataset.charCuerpo = cuerpo;
      editBtn.dataset.charCabello = cabello;
      editBtn.dataset.charPiel = piel;
      editBtn.dataset.charJuegoId = juegoId || '';
      editBtn.dataset.charImagenUrl = avatarUrl;
      editBtn.dataset.charTamano = tamano;
      editBtn.dataset.charSex = sex;
      editBtn.dataset.charTamTetas = tamTetas;
      editBtn.dataset.charTamCulo = tamCulo;
      editBtn.setAttribute('onclick', 'abrirModalEditar(this)');
    }

    const infoBtn = row.querySelector('.action-info');
    if (infoBtn) {
      infoBtn.dataset.charId = data.id;
      infoBtn.dataset.charNombre = nombre;
      infoBtn.dataset.charImagenUrl = avatarUrl;
      infoBtn.dataset.charPuesto = puesto;
      infoBtn.dataset.charTotal = total;
      infoBtn.dataset.charJuego = juegoNombre;
      infoBtn.dataset.charDesc = descLimpia;
      infoBtn.dataset.charCuerpo = cuerpo || '-';
      infoBtn.dataset.charCabello = cabello || '-';
      infoBtn.dataset.charPiel = piel || '-';
      infoBtn.dataset.charV1 = v1;
      infoBtn.dataset.charV2 = v2;
      infoBtn.dataset.charV3 = v3;
      infoBtn.dataset.charTamano = tamano;
      infoBtn.dataset.charSex = sex;
      infoBtn.dataset.charTamTetas = tamTetas;
      infoBtn.dataset.charTamCulo = tamCulo;
      infoBtn.setAttribute('onclick', 'abrirModalDetalles(this)');
    }

    const destBtn = row.querySelector('.action-destacados');
    if (destBtn) {
      destBtn.dataset.charId = data.id;
      destBtn.dataset.charNombre = nombre;
      destBtn.setAttribute('onclick', 'abrirModalDestacados(this)');
    }

    const delBtn = row.querySelector('.action-delete');
    if (delBtn) {
      delBtn.setAttribute('data-char-name', nombre);
    }

    const galBtn = row.querySelector('.action-gallery');
    if (galBtn) {
      galBtn.setAttribute('onclick', `location.href='/galeria?q=${encodeURIComponent(nombre)}'`);
    }

    // 8. Efecto visual de flash en la fila para destacar que se actualizó en caliente
    row.classList.remove('row-flash-success');
    void row.offsetWidth; // Forzar reflow para reiniciar animación
    row.classList.add('row-flash-success');
  }

  async function guardarEdicionPersonaje(e) {
    if (e && e.preventDefault) e.preventDefault();
    const form = document.getElementById('form-editar-personaje');
    limpiarErroresFormulario(form);

    const id = document.getElementById('edit-char-id').value;
    const btn = document.getElementById('btn-save-edit');

    const nameInput = document.getElementById('edit-char-name');
    const juegoSelect = document.getElementById('edit-char-juego');
    const puestoInput = document.getElementById('edit-char-puesto');
    const v1Input = document.getElementById('edit-char-v1');
    const v2Input = document.getElementById('edit-char-v2');
    const v3Input = document.getElementById('edit-char-v3');

    let hayErrores = false;
    let primerError = null;

    const nombre = nameInput ? nameInput.value.trim() : '';
    if (!nombre) {
      marcarCampoError(nameInput, 'Introduce el nombre del personaje');
      if (!primerError) primerError = nameInput;
      hayErrores = true;
    }

    const juegoIdVal = juegoSelect ? parseInt(juegoSelect.value, 10) : NaN;
    if (!juegoIdVal || isNaN(juegoIdVal)) {
      const targetJuego = editJuegoSearchInput || juegoSelect;
      marcarCampoError(targetJuego, 'Selecciona un videojuego');
      if (!primerError) primerError = targetJuego;
      hayErrores = true;
    }

    const puestoVal = puestoInput ? parseInt(puestoInput.value, 10) : NaN;
    if (isNaN(puestoVal) || puestoVal < 1) {
      marcarCampoError(puestoInput, 'Puesto válido mayor o igual a 1');
      if (!primerError) primerError = puestoInput;
      hayErrores = true;
    }

    const v1Val = v1Input ? parseFloat(v1Input.value) : NaN;
    if (isNaN(v1Val) || v1Val < 0 || v1Val > 100) {
      marcarCampoError(v1Input, 'Puntuación entre 0 y 100');
      if (!primerError) primerError = v1Input;
      hayErrores = true;
    }

    const v2Val = v2Input ? parseFloat(v2Input.value) : NaN;
    if (isNaN(v2Val) || v2Val < 0 || v2Val > 100) {
      marcarCampoError(v2Input, 'Puntuación entre 0 y 100');
      if (!primerError) primerError = v2Input;
      hayErrores = true;
    }

    const v3Val = v3Input ? parseFloat(v3Input.value) : NaN;
    if (isNaN(v3Val) || v3Val < 0 || v3Val > 100) {
      marcarCampoError(v3Input, 'Puntuación entre 0 y 100');
      if (!primerError) primerError = v3Input;
      hayErrores = true;
    }

    if (hayErrores) {
      mostrarToast('Por favor completa los campos obligatorios marcados en rojo', 'danger');
      if (primerError) {
        primerError.focus();
        if (primerError === editJuegoSearchInput && typeof abrirDropdownEditarJuego === 'function') {
          abrirDropdownEditarJuego();
        }
      }
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="margin-right:6px;"></i>Guardando...';
    }

    const payload = {
      nombre: nombre,
      caracteristica: document.getElementById('edit-char-desc').value.trim(),
      puesto: parseInt(document.getElementById('edit-char-puesto').value, 10),
      valor1: parseInt(document.getElementById('edit-char-v1').value, 10) || 0,
      valor2: parseInt(document.getElementById('edit-char-v2').value, 10) || 0,
      valor3: parseInt(document.getElementById('edit-char-v3').value, 10) || 0,
      cuerpo: (document.getElementById('edit-char-cuerpo')?.value || 'Estandar').trim(),
      cabello: (document.getElementById('edit-char-cabello')?.value || 'Castaño').trim(),
      piel: (document.getElementById('edit-char-piel')?.value || 'Clara / Trigueña').trim(),
      tamano: (document.getElementById('edit-char-tamano')?.value || 'Mediana').trim(),
      sex: (document.getElementById('edit-char-sex')?.value || 'SI').trim(),
      tamTetas: (document.getElementById('edit-char-tamTetas')?.value || 'Estandar').trim(),
      tamCulo: (document.getElementById('edit-char-tamCulo')?.value || 'Estandar').trim(),
      juego_id: juegoIdVal,
    };

    try {
      // 1. Guardar atributos del personaje
      const res = await fetch(`/personajes/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const dataText = await res.text();
      let data = {};
      try {
        data = JSON.parse(dataText);
      } catch (_) {
        data = { detail: dataText || 'Error en el servidor' };
      }
      if (!res.ok) {
        throw new Error(data.detail || 'Error al actualizar personaje');
      }

      // 2. Si el usuario seleccionó una nueva foto de perfil, subirla al endpoint
      if (fotoPerfilSeleccionada) {
        if (btn) btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="margin-right:6px;"></i>Subiendo foto...';
        const imgFormData = new FormData();
        imgFormData.append('archivo', fotoPerfilSeleccionada);
        const imgRes = await fetch(`/personajes/${id}/imagen`, {
          method: 'PATCH',
          body: imgFormData
        });
        if (!imgRes.ok) {
          const imgErr = await imgRes.json().catch(() => ({}));
          throw new Error(imgErr.detail || 'Datos guardados, pero hubo un error al actualizar la foto de perfil');
        }
        const imgData = await imgRes.json();
        data.imagen_url = imgData.imagen_url;
        data.imagen = imgData.imagen;
        const hiddenImgUrl = document.getElementById('edit-char-img-url');
        if (hiddenImgUrl) hiddenImgUrl.value = imgData.imagen_url;
      }

      // 3. Actualizar la fila en caliente sin recargar la página
      actualizarFilaPersonajeEnCaliente(data, payload);

      // 4. Limpiar estado de foto
      fotoPerfilSeleccionada = null;

      // 5. Cerrar modal
      cerrarModalEditar();

      // 6. Notificación toast animada (con celebración de ascenso si subió)
      if (data && data.ascenso && data.ascenso.subio) {
        const asc = data.ascenso;
        mostrarToast(`🚀 ¡"${data.nombre}" subió +${asc.puestos_subidos} puestos (#${asc.puesto_nuevo}) y superó a ${asc.desplazado_nombre || 'otro personaje'}!`, 'success');
      } else {
        mostrarToast(`¡Personaje "${data.nombre}" guardado con éxito!`, 'success');
      }

    } catch (err) {
      alert(err.message || 'Error al guardar los cambios.');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-floppy-disk" style="margin-right:6px;"></i>Guardar cambios';
      }
    }
  }

  // Gestión del Modal de Eliminación de Personaje
  let deletingCharId = null;

  function abrirModalEliminarPersonaje(target, nombreParam) {
    let id, nombre;
    if (target && target.dataset && target.dataset.charId) {
      id = target.dataset.charId;
      nombre = target.dataset.charName;
    } else {
      id = target;
      nombre = nombreParam;
    }
    deletingCharId = id;
    const modal = document.getElementById('modal-eliminar-personaje');
    const idEl = document.getElementById('del-char-id');
    const nameEl = document.getElementById('del-char-name');
    if (idEl) idEl.value = id;
    if (nameEl) nameEl.textContent = nombre;
    if (modal) modal.classList.add('open');
  }

  function cerrarModalEliminarPersonaje(e) {
    if (e && e.target !== e.currentTarget && !e.target.closest('.modal-header button') && !e.target.closest('.modal-footer button')) {
      return;
    }
    const modal = document.getElementById('modal-eliminar-personaje');
    if (modal) modal.classList.remove('open');
  }

  async function ejecutarEliminarPersonaje() {
    if (!deletingCharId) return;
    const btn = document.getElementById('btn-confirm-del-char');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="margin-right:6px;"></i>Eliminando...';
    }

    try {
      const res = await fetch(`/personajes/${deletingCharId}`, { method: 'DELETE' });
      const text = await res.text();
      let errorData = {};
      try { errorData = JSON.parse(text); } catch (_) { errorData = { detail: text }; }
      if (!res.ok) {
        throw new Error(errorData.detail || 'Error al eliminar personaje');
      }
      location.reload();
    } catch (err) {
      alert(err.message || 'Error al eliminar el personaje.');
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-trash-can" style="margin-right:6px;"></i>Eliminar';
      }
    }
  }

  // Cerrar modales con tecla Escape (priorizando lightbox)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const lightbox = document.getElementById('lightbox');
      if (lightbox && lightbox.classList.contains('open')) {
        closeLightbox(null, true);
        return;
      }
      const modalSubir = document.getElementById('modal-subir-destacado');
      if (modalSubir && modalSubir.classList.contains('open')) {
        modalSubir.classList.remove('open');
        return;
      }
      ['modal-detalles', 'modal-destacados', 'modal-editar', 'modal-eliminar-personaje'].forEach(id => {
        const m = document.getElementById(id);
        if (m && m.classList.contains('open')) {
          m.classList.remove('open');
        }
      });
    }
  });

  // Acción para sincronizar/reorganizar puestos vía API
  async function reorganizarPuestos() {
    const confirmado = await window.mostrarModalConfirmacion({
      titulo: 'Recalcular Ranking',
      subtitulo: '¿Sincronizar puestos de 1 a N?',
      mensaje: 'Se actualizarán las posiciones de todos los personajes según su puntaje total ponderado actual.',
      textoAceptar: 'Sincronizar',
      textoCancelar: 'Cancelar',
      tipo: 'info',
      icono: 'fa-arrows-rotate'
    });

    if (!confirmado) {
      return;
    }

    try {
      const res = await fetch('/personajes/reorganizar-puestos', { method: 'POST' });
      const text = await res.text();
      let data = {};
      try { data = JSON.parse(text); } catch (_) { data = { mensaje: text }; }
      if (!res.ok) {
        throw new Error(data.detail || data.mensaje || 'Error al sincronizar puestos.');
      }
      mostrarToast(data.mensaje || 'Puestos sincronizados correctamente.', 'success');
      setTimeout(() => location.reload(), 700);
    } catch (err) {
      mostrarToast(err.message || 'Error al sincronizar puestos.', 'error');
    }
  }

  // Exportar al ámbito global para compatibilidad total con eventos onclick inline y scripts externos
  window.abrirModalDetalles = abrirModalDetalles;
  window.cerrarModalDetalles = cerrarModalDetalles;
  window.abrirModalEditar = abrirModalEditar;
  window.cerrarModalEditar = cerrarModalEditar;
  window.abrirModalDestacados = abrirModalDestacados;
  window.cerrarModalDestacados = cerrarModalDestacados;
  window.verRetratoDesdeModal = verRetratoDesdeModal;
  window.irAGaleriaDesdeModal = irAGaleriaDesdeModal;
  window.reorganizarPuestos = reorganizarPuestos;
  window.abrirModalEliminarPersonaje = abrirModalEliminarPersonaje;
  window.cerrarModalEliminarPersonaje = cerrarModalEliminarPersonaje;
  window.ejecutarEliminarPersonaje = ejecutarEliminarPersonaje;
