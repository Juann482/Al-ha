// =========================================================================
  // Script de Inicialización y Sincronización en Tiempo Real
  // =========================================================================
  const CALIDAD = 0.20;
  const CUERPO = 0.35;
  const SEXO = 0.45;
  const DEFAULT_IMAGE_SRC = '/imagenes/retratos/default.png';

  const defaultPuesto = (window.APP_CONFIG && window.APP_CONFIG.siguientePuesto) || 356;
  const rankingScores = (window.APP_CONFIG && window.APP_CONFIG.rankingScores) || [];

  // Elementos del Formulario
  const formEl = document.getElementById('form-crear-personaje');
  const inputNombre = document.getElementById('char-nombre');
  const selectJuego = document.getElementById('char-juego');
  const textareaDesc = document.getElementById('char-caracteristica');
  const descCounter = document.getElementById('char-desc-counter');
  const inputPuesto = document.getElementById('char-puesto');
  const inputReorganizar = document.getElementById('char-reorganizar');
  const switchReorganizarUI = document.getElementById('switch-reorganizar-ui');

  const sliderV1 = document.getElementById('slider-v1');
  const inputV1 = document.getElementById('input-v1');
  const sliderV2 = document.getElementById('slider-v2');
  const inputV2 = document.getElementById('input-v2');
  const sliderV3 = document.getElementById('slider-v3');
  const inputV3 = document.getElementById('input-v3');

  const selectCabello = document.getElementById('char-cabello');
  const selectPiel = document.getElementById('char-piel');
  const selectCuerpo = document.getElementById('char-cuerpo');
  const inputTamano = document.getElementById('input-tamano');
  const inputTamTetas = document.getElementById('input-tamTetas');
  const inputTamCulo = document.getElementById('input-tamCulo');
  const inputSex = document.getElementById('input-sex');

  const fileInput = document.getElementById('file-retrato');
  const dropzoneWrap = document.getElementById('dropzone-wrap');
  const dropzonePrompt = document.getElementById('dropzone-prompt');
  const dropzonePreview = document.getElementById('dropzone-preview');
  const dropzoneThumb = document.getElementById('dropzone-thumb');
  const dropzoneFilename = document.getElementById('dropzone-filename');
  const dropzoneFilesize = document.getElementById('dropzone-filesize');

  // Elementos de la Vista Previa
  const livePuestoBadge = document.getElementById('live-puesto-badge');
  const livePuestoNum = document.getElementById('live-puesto-num');
  const liveScoreTotal = document.getElementById('live-score-total');
  const liveStarsContainer = document.getElementById('live-stars-container');
  const liveTierBadge = document.getElementById('live-tier-badge');

  const previewCardImg = document.getElementById('preview-card-img');
  const previewBadgePuesto = document.getElementById('preview-badge-puesto');
  const previewNumPuesto = document.getElementById('preview-num-puesto');
  const previewGamePill = document.getElementById('preview-game-pill');
  const previewGameName = document.getElementById('preview-game-name');
  const previewCharName = document.getElementById('preview-char-name');
  const previewCharDesc = document.getElementById('preview-char-desc');
  const previewScoreVal = document.getElementById('preview-score-val');
  const previewStarsRow = document.getElementById('preview-stars-row');
  const previewSexPill = document.getElementById('preview-sex-pill');
  const previewCuerpoTag = document.getElementById('preview-cuerpo-tag');
  const previewCabelloTag = document.getElementById('preview-cabello-tag');
  const previewPielTag = document.getElementById('preview-piel-tag');
  const previewTamanoTag = document.getElementById('preview-tamano-tag');
  const previewTetasTag = document.getElementById('preview-tetas-tag');
  const previewCuloTag = document.getElementById('preview-culo-tag');

  const btnSubmit = document.getElementById('btn-submit-form');
  const btnSubmitText = document.getElementById('btn-submit-text');
  const btnSubmitIcon = document.getElementById('btn-submit-icon');

  const juegosRanking = (window.APP_CONFIG && window.APP_CONFIG.juegosRanking) || [];

  // =========================================================================
  // Selector con Buscador Interactivo de Videojuegos (Combobox)
  // =========================================================================
  const comboboxContainer = document.getElementById('juego-combobox');
  const searchInputJuego = document.getElementById('juego-search-input');
  const dropdownJuego = document.getElementById('juego-dropdown');
  const optionsListJuego = document.getElementById('juego-options-list');
  const emptyStateJuego = document.getElementById('juego-empty-state');
  const emptyQueryJuego = document.getElementById('juego-empty-query');
  const clearBtnJuego = document.getElementById('juego-clear-btn');
  const resultsCountEl = document.getElementById('combobox-results-count');

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function normalizarTexto(txt) {
    return (txt || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  // Cargar lista de juegos desde las opciones del select nativo
  const listaJuegos = Array.from(selectJuego.options)
    .filter(opt => opt.value)
    .map(opt => ({
      id: opt.value,
      nombre: opt.dataset.nombre || opt.text,
      calidad: opt.dataset.calidad ? parseInt(opt.dataset.calidad, 10) : 80,
    }));

  let highlightedIndex = -1;
  let currentlyFiltered = [...listaJuegos];

  function resaltarCoincidencia(texto, terminoBusqueda) {
    if (!terminoBusqueda) return escapeHtml(texto);
    const normalTexto = normalizarTexto(texto);
    const normalTerm = normalizarTexto(terminoBusqueda);
    const idx = normalTexto.indexOf(normalTerm);
    if (idx === -1) return escapeHtml(texto);

    const inicio = texto.slice(0, idx);
    const match = texto.slice(idx, idx + terminoBusqueda.length);
    const fin = texto.slice(idx + terminoBusqueda.length);

    return `${escapeHtml(inicio)}<span class="match-highlight">${escapeHtml(match)}</span>${escapeHtml(fin)}`;
  }

  function renderizarOpciones(filtro = '') {
    const term = normalizarTexto(filtro);
    currentlyFiltered = listaJuegos.filter(j => normalizarTexto(j.nombre).includes(term));
    optionsListJuego.innerHTML = '';
    highlightedIndex = -1;

    if (resultsCountEl) {
      resultsCountEl.textContent = `${currentlyFiltered.length} de ${listaJuegos.length}`;
    }

    if (currentlyFiltered.length === 0) {
      emptyStateJuego.style.display = 'flex';
      emptyQueryJuego.textContent = filtro;
      optionsListJuego.style.display = 'none';
      return;
    }

    emptyStateJuego.style.display = 'none';
    optionsListJuego.style.display = 'flex';

    currentlyFiltered.forEach((juego, index) => {
      const isSelected = String(selectJuego.value) === String(juego.id);
      const optEl = document.createElement('div');
      optEl.className = `combobox-option ${isSelected ? 'is-selected' : ''}`;
      optEl.setAttribute('role', 'option');
      optEl.setAttribute('data-id', juego.id);
      optEl.setAttribute('data-index', index);

      optEl.innerHTML = `
        <div class="combobox-option-left">
          <i class="fa-solid fa-gamepad"></i>
          <span class="combobox-option-name">${resaltarCoincidencia(juego.nombre, filtro)}</span>
        </div>
        ${isSelected ? '<i class="fa-solid fa-check combobox-option-check"></i>' : ''}
      `;

      optEl.addEventListener('mousedown', (e) => {
        e.preventDefault(); // Evitar pérdida de foco antes de seleccionar
        seleccionarJuego(juego);
      });

      optionsListJuego.appendChild(optEl);
    });
  }

  function abrirDropdownJuego() {
    if (!comboboxContainer) return;
    comboboxContainer.classList.add('is-open', 'is-focused');
    dropdownJuego.style.display = 'block';
    searchInputJuego.setAttribute('aria-expanded', 'true');
    renderizarOpciones(searchInputJuego.value.trim());
  }

  function cerrarDropdownJuego() {
    if (!comboboxContainer) return;
    comboboxContainer.classList.remove('is-open', 'is-focused');
    dropdownJuego.style.display = 'none';
    searchInputJuego.setAttribute('aria-expanded', 'false');
    highlightedIndex = -1;

    // Restaurar nombre del juego seleccionado si no se confirmó ninguna opción nueva
    const selectedOpt = selectJuego.options[selectJuego.selectedIndex];
    if (selectedOpt && selectedOpt.value) {
      searchInputJuego.value = selectedOpt.dataset.nombre || selectedOpt.text;
      comboboxContainer.classList.add('has-value');
      clearBtnJuego.style.display = 'flex';
    } else {
      searchInputJuego.value = '';
      comboboxContainer.classList.remove('has-value');
      clearBtnJuego.style.display = 'none';
    }
  }

  function seleccionarJuego(juego) {
    selectJuego.value = juego.id;
    searchInputJuego.value = juego.nombre;
    comboboxContainer.classList.add('has-value');
    clearBtnJuego.style.display = 'flex';

    // Asignar automáticamente calidad (Valor 1) del juego seleccionado
    const calidad = (juego.calidad !== undefined && juego.calidad !== null) ? juego.calidad : 80;
    if (sliderV1) sliderV1.value = calidad;
    if (inputV1) inputV1.value = calidad;

    // Indicador visual de que la calidad está fijada por el juego
    const badgeV1 = document.getElementById('v1-juego-badge');
    if (badgeV1) {
      badgeV1.textContent = `Fijada por juego (${calidad}%)`;
      badgeV1.style.display = 'inline-block';
    }

    // Actualizar cálculo ponderado en vivo
    if (typeof actualizarCalculoEnVivo === 'function') {
      actualizarCalculoEnVivo();
    }

    // Disparar evento change en select nativo para que actualice la vista previa en vivo
    selectJuego.dispatchEvent(new Event('change'));

    cerrarDropdownJuego();
  }

  function limpiarSeleccionJuego() {
    selectJuego.value = '';
    searchInputJuego.value = '';
    comboboxContainer.classList.remove('has-value');
    clearBtnJuego.style.display = 'none';
    const badgeV1 = document.getElementById('v1-juego-badge');
    if (badgeV1) badgeV1.style.display = 'none';
    selectJuego.dispatchEvent(new Event('change'));
    searchInputJuego.focus();
    abrirDropdownJuego();
  }

  function actualizarHighlight() {
    const items = optionsListJuego.querySelectorAll('.combobox-option');
    items.forEach((item, idx) => {
      if (idx === highlightedIndex) {
        item.classList.add('is-highlighted');
        item.scrollIntoView({ block: 'nearest' });
      } else {
        item.classList.remove('is-highlighted');
      }
    });
  }

  if (searchInputJuego) {
    searchInputJuego.addEventListener('focus', () => {
      abrirDropdownJuego();
    });

    searchInputJuego.addEventListener('click', () => {
      if (!comboboxContainer.classList.contains('is-open')) {
        abrirDropdownJuego();
      }
    });

    searchInputJuego.addEventListener('input', (e) => {
      const val = e.target.value;
      if (val.length > 0) {
        clearBtnJuego.style.display = 'flex';
        comboboxContainer.classList.add('has-value');
      } else {
        clearBtnJuego.style.display = 'none';
        comboboxContainer.classList.remove('has-value');
        selectJuego.value = '';
        selectJuego.dispatchEvent(new Event('change'));
      }
      dropdownJuego.style.display = 'block';
      comboboxContainer.classList.add('is-open');
      renderizarOpciones(val);
    });

    searchInputJuego.addEventListener('keydown', (e) => {
      if (!comboboxContainer.classList.contains('is-open')) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          abrirDropdownJuego();
          e.preventDefault();
          return;
        }
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (currentlyFiltered.length > 0) {
          highlightedIndex = (highlightedIndex + 1) % currentlyFiltered.length;
          actualizarHighlight();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (currentlyFiltered.length > 0) {
          highlightedIndex = (highlightedIndex - 1 + currentlyFiltered.length) % currentlyFiltered.length;
          actualizarHighlight();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (highlightedIndex >= 0 && currentlyFiltered[highlightedIndex]) {
          seleccionarJuego(currentlyFiltered[highlightedIndex]);
        } else if (currentlyFiltered.length === 1) {
          seleccionarJuego(currentlyFiltered[0]);
        }
      } else if (e.key === 'Escape') {
        cerrarDropdownJuego();
      } else if (e.key === 'Tab') {
        cerrarDropdownJuego();
      }
    });
  }

  if (clearBtnJuego) {
    clearBtnJuego.addEventListener('click', (e) => {
      e.stopPropagation();
      limpiarSeleccionJuego();
    });
  }

  // Cerrar al hacer clic fuera del combobox
  document.addEventListener('click', (e) => {
    if (comboboxContainer && !comboboxContainer.contains(e.target)) {
      if (comboboxContainer.classList.contains('is-open')) {
        cerrarDropdownJuego();
      }
    }
  });

  // -------------------------------------------------------------------------
  // Cálculo de Puntuación Ponderada y Categoría
  // -------------------------------------------------------------------------
  function calcularTotalPonderado() {
    const v1 = parseFloat(inputV1.value) || 0;
    const v2 = parseFloat(inputV2.value) || 0;
    const v3 = parseFloat(inputV3.value) || 0;
    const total = (v1 * CALIDAD) + (v2 * CUERPO) + (v3 * SEXO);
    return Math.round(total * 100) / 100;
  }

  // -------------------------------------------------------------------------
  // Cálculo del Puesto en Tiempo Real según los 3 Valores Ponderados
  // -------------------------------------------------------------------------
  function calcularPuestoSegunValores(v1, v2, v3, total) {
    if (!rankingScores || rankingScores.length === 0) {
      return 1;
    }
    let puesto = 1;
    for (let i = 0; i < rankingScores.length; i++) {
      const p = rankingScores[i];
      if (p.total > total) {
        puesto++;
      } else if (p.total === total) {
        // Desempate por valor 3, luego valor 2, luego valor 1
        if (p.v3 > v3) {
          puesto++;
        } else if (p.v3 === v3) {
          if (p.v2 > v2) {
            puesto++;
          } else if (p.v2 === v2) {
            if (p.v1 > v1) {
              puesto++;
            }
          }
        }
      }
    }
    return puesto;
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

  function actualizarPuntuacionUI() {
    const v1 = parseFloat(inputV1.value) || 0;
    const v2 = parseFloat(inputV2.value) || 0;
    const v3 = parseFloat(inputV3.value) || 0;
    const total = calcularTotalPonderado();
    const formattedTotal = total.toFixed(2);

    liveScoreTotal.textContent = formattedTotal;
    previewScoreVal.textContent = formattedTotal;

    // Calcular y asignar puesto automáticamente según los 3 valores
    const puestoCalculado = calcularPuestoSegunValores(v1, v2, v3, total);
    inputPuesto.value = puestoCalculado;
    livePuestoNum.textContent = '#' + puestoCalculado;
    previewNumPuesto.textContent = puestoCalculado;

    const puestoHelp = document.getElementById('puesto-calc-help');
    if (puestoHelp) {
      puestoHelp.innerHTML = `<i class="fa-solid fa-chart-line" style="color:#38bdf8; margin-right:4px;"></i>Posición <strong>#${puestoCalculado}</strong> en el ranking general (${formattedTotal} pts)`;
    }

    const starsHtml = generarEstrellasHTML(total);
    liveStarsContainer.innerHTML = starsHtml;
    previewStarsRow.innerHTML = starsHtml;

    // Actualizar clases de medalla según puntuación
    const badges = [livePuestoBadge, previewBadgePuesto];
    badges.forEach(b => {
      b.classList.remove('puesto-oro', 'puesto-plata', 'puesto-bronce', 'puesto-normal');
      if (total >= 80) b.classList.add('puesto-oro');
      else if (total >= 60) b.classList.add('puesto-plata');
      else if (total >= 40) b.classList.add('puesto-bronce');
      else b.classList.add('puesto-normal');
    });

    if (total >= 80) {
      liveTierBadge.textContent = 'Puesto Oro (≥80 pts)';
      liveTierBadge.style.color = '#fde047';
      liveTierBadge.style.borderColor = 'rgba(250, 204, 21, 0.4)';
    } else if (total >= 60) {
      liveTierBadge.textContent = 'Puesto Plata (≥60 pts)';
      liveTierBadge.style.color = '#e2e8f0';
      liveTierBadge.style.borderColor = 'rgba(226, 232, 240, 0.4)';
    } else if (total >= 40) {
      liveTierBadge.textContent = 'Puesto Bronce (≥40 pts)';
      liveTierBadge.style.color = '#fb923c';
      liveTierBadge.style.borderColor = 'rgba(251, 146, 60, 0.4)';
    } else {
      liveTierBadge.textContent = 'Puntuación Regular';
      liveTierBadge.style.color = 'var(--text-2)';
      liveTierBadge.style.borderColor = 'var(--border-2)';
    }
  }

  function syncSliderToInput(id) {
    const slider = document.getElementById('slider-' + id);
    const input = document.getElementById('input-' + id);
    input.value = slider.value;
    actualizarPuntuacionUI();
  }

  function syncInputToSlider(id) {
    const slider = document.getElementById('slider-' + id);
    const input = document.getElementById('input-' + id);
    let val = parseInt(input.value, 10);
    if (isNaN(val)) val = 0;
    if (val < 0) val = 0;
    if (val > 100) val = 100;
    slider.value = val;
    actualizarPuntuacionUI();
  }

  // -------------------------------------------------------------------------
  // Sincronización de Controles Segmentados (Pills)
  // -------------------------------------------------------------------------
  document.querySelectorAll('.segmented-pills').forEach(group => {
    const targetInput = document.querySelector(group.dataset.target);
    const options = group.querySelectorAll('.segmented-pill-opt');

    options.forEach(opt => {
      opt.addEventListener('click', () => {
        options.forEach(o => o.classList.remove('active'));
        opt.classList.add('active');
        const val = opt.dataset.val;
        targetInput.value = val;
        actualizarCamposVistaPrevia();
      });
    });
  });

  // Switch de Reorganizar
  function toggleSwitchReorganizar() {
    const actual = inputReorganizar.value === 'true';
    const nuevo = !actual;
    inputReorganizar.value = nuevo ? 'true' : 'false';
    switchReorganizarUI.classList.toggle('on', nuevo);
  }

  function restaurarSiguientePuesto() {
    inputPuesto.value = defaultPuesto;
    actualizarCamposVistaPrevia();
    mostrarToast('Puesto restablecido a #' + defaultPuesto, 'info');
  }

  // -------------------------------------------------------------------------
  // Sincronización de Campos a la Tarjeta en Vivo
  // -------------------------------------------------------------------------
  function actualizarCamposVistaPrevia() {
    // Nombre
    const nombre = inputNombre ? inputNombre.value.trim() : '';
    if (previewCharName) previewCharName.textContent = nombre || 'Nombre del Personaje';

    // Puesto
    const puesto = (inputPuesto ? inputPuesto.value : '') || defaultPuesto;
    if (livePuestoNum) livePuestoNum.textContent = '#' + puesto;
    if (previewNumPuesto) previewNumPuesto.textContent = puesto;

    // Juego
    if (selectJuego) {
      const optSelected = selectJuego.options[selectJuego.selectedIndex];
      if (previewGameName) {
        if (optSelected && optSelected.value) {
          previewGameName.textContent = optSelected.dataset.nombre || optSelected.text;
        } else {
          previewGameName.textContent = 'Sin juego seleccionado';
        }
      }
    }

    // Descripción (opcional, si existe el elemento en la vista previa)
    if (textareaDesc) {
      const desc = textareaDesc.value.trim();
      if (previewCharDesc) previewCharDesc.textContent = desc || 'Las características y descripción que redactes aparecerán aquí en tiempo real...';
      if (descCounter) descCounter.textContent = textareaDesc.value.length + ' / 255';
    }

    // Ficha física
    if (previewCuerpoTag && selectCuerpo) previewCuerpoTag.textContent = selectCuerpo.value;
    if (previewCabelloTag && selectCabello) previewCabelloTag.textContent = selectCabello.value;
    if (previewPielTag && selectPiel) previewPielTag.textContent = selectPiel.value;
    if (previewTamanoTag && inputTamano) previewTamanoTag.textContent = inputTamano.value;
    if (previewTetasTag && inputTamTetas) previewTetasTag.textContent = inputTamTetas.value;
    if (previewCuloTag && inputTamCulo) previewCuloTag.textContent = inputTamCulo.value;

    // Pill de Sexo interactivo en la cabecera de la vista previa
    if (previewSexPill && inputSex) {
      const sexVal = (inputSex.value || 'SI').trim().toUpperCase();
      if (sexVal === 'SI') {
        previewSexPill.className = 'pill pill-sex-si';
        previewSexPill.innerHTML = '<i class="fa-solid fa-fire" style="color:#f43f5e; font-size:10px;"></i> <span>SEX: SI</span>';
      } else {
        previewSexPill.className = 'pill pill-sex-no';
        previewSexPill.innerHTML = '<i class="fa-solid fa-ban" style="color:#94a3b8; font-size:10px;"></i> <span>SEX: NO</span>';
      }
    }
  }

  // Listeners de actualización en vivo
  [inputNombre, textareaDesc, inputPuesto].forEach(el => {
    if (el) el.addEventListener('input', () => {
      actualizarCamposVistaPrevia();
    });
  });
  [selectJuego, selectCabello, selectPiel, selectCuerpo].forEach(el => {
    if (el) el.addEventListener('change', () => {
      actualizarCamposVistaPrevia();
      actualizarPuntuacionUI();
    });
  });

  // -------------------------------------------------------------------------
  // Drag & Drop y Carga de Archivos de Imagen
  // -------------------------------------------------------------------------
  ['dragenter', 'dragover'].forEach(eventName => {
    dropzoneWrap.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzoneWrap.classList.add('drag-over');
    });
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropzoneWrap.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzoneWrap.classList.remove('drag-over');
    });
  });

  dropzoneWrap.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files && files.length > 0) {
      fileInput.files = files;
      manejarArchivoSeleccionado(fileInput);
    }
  });

  function manejarArchivoSeleccionado(input) {
    if (input.files && input.files[0]) {
      const file = input.files[0];
      
      // Validar tipo de archivo
      if (!file.type.match('image.*')) {
        mostrarToast('Solo se permiten archivos de imagen (PNG, JPG, WEBP)', 'error');
        limpiarArchivoRetrato();
        return;
      }

      // Tamaño legible
      const sizeKB = (file.size / 1024).toFixed(1);
      const sizeStr = sizeKB > 1024 ? (sizeKB / 1024).toFixed(2) + ' MB' : sizeKB + ' KB';

      dropzoneFilename.textContent = file.name;
      dropzoneFilesize.textContent = sizeStr;

      const reader = new FileReader();
      reader.onload = function(e) {
        dropzoneThumb.src = e.target.result;
        previewCardImg.src = e.target.result;
        dropzonePrompt.style.display = 'none';
        dropzonePreview.classList.add('active');
      };
      reader.readAsDataURL(file);
    }
  }

  function limpiarArchivoRetrato(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    fileInput.value = '';
    dropzoneThumb.src = '';
    previewCardImg.src = DEFAULT_IMAGE_SRC;
    dropzonePreview.classList.remove('active');
    dropzonePrompt.style.display = 'flex';
  }

  // -------------------------------------------------------------------------
  // Reiniciar Formulario Completo
  // -------------------------------------------------------------------------
  function reiniciarFormulario() {
    formEl.reset();
    limpiarArchivoRetrato();
    inputReorganizar.value = 'true';
    if (switchReorganizarUI) switchReorganizarUI.classList.add('on');

    // Limpiar selector con buscador
    if (typeof limpiarSeleccionJuego === 'function') {
      selectJuego.value = '';
      if (searchInputJuego) searchInputJuego.value = '';
      if (clearBtnJuego) clearBtnJuego.style.display = 'none';
      if (comboboxContainer) comboboxContainer.classList.remove('has-value', 'is-open', 'is-focused');
      if (dropdownJuego) dropdownJuego.style.display = 'none';
    }

    // Restaurar segmentados a su primer valor
    document.querySelectorAll('.segmented-pills').forEach(group => {
      const targetInput = document.querySelector(group.dataset.target);
      const firstOpt = group.querySelector('.segmented-pill-opt');
      group.querySelectorAll('.segmented-pill-opt').forEach(o => o.classList.remove('active'));
      if (firstOpt) {
        firstOpt.classList.add('active');
        targetInput.value = firstOpt.dataset.val;
      }
    });

    // Reset sliders
    ['v1', 'v2', 'v3'].forEach(id => {
      document.getElementById('slider-' + id).value = 0;
      document.getElementById('input-' + id).value = 0;
    });

    actualizarPuntuacionUI();
    actualizarCamposVistaPrevia();
    mostrarToast('Formulario restablecido a valores iniciales', 'info');
  }

  // -------------------------------------------------------------------------
  // Enviar Formulario Vía AJAX (FormData)
  // -------------------------------------------------------------------------
  async function enviarFormularioPersonaje(event) {
    event.preventDefault();

    const formPersonaje = document.getElementById('form-crear-personaje');
    limpiarErroresFormulario(formPersonaje);

    let hayErrores = false;
    let primerError = null;

    // Validar nombre
    const nombre = inputNombre ? inputNombre.value.trim() : '';
    if (!nombre) {
      marcarCampoError(inputNombre, 'Introduce el nombre del personaje');
      if (!primerError) primerError = inputNombre;
      hayErrores = true;
    }

    // Validar juego
    const juegoId = selectJuego ? selectJuego.value : '';
    if (!juegoId) {
      const targetJuego = searchInputJuego || selectJuego;
      marcarCampoError(targetJuego, 'Selecciona un videojuego');
      if (!primerError) primerError = targetJuego;
      hayErrores = true;
    }

    // Validar puesto
    const puestoVal = inputPuesto ? parseInt(inputPuesto.value, 10) : NaN;
    if (isNaN(puestoVal) || puestoVal < 1) {
      marcarCampoError(inputPuesto, 'Puesto válido mayor o igual a 1');
      if (!primerError) primerError = inputPuesto;
      hayErrores = true;
    }

    // Validar atributos ponderados (0-100)
    const v1Val = inputV1 ? parseFloat(inputV1.value) : NaN;
    if (isNaN(v1Val) || v1Val < 0 || v1Val > 100) {
      marcarCampoError(inputV1, 'Puntuación entre 0 y 100');
      if (!primerError) primerError = inputV1;
      hayErrores = true;
    }

    const v2Val = inputV2 ? parseFloat(inputV2.value) : NaN;
    if (isNaN(v2Val) || v2Val < 0 || v2Val > 100) {
      marcarCampoError(inputV2, 'Puntuación entre 0 y 100');
      if (!primerError) primerError = inputV2;
      hayErrores = true;
    }

    const v3Val = inputV3 ? parseFloat(inputV3.value) : NaN;
    if (isNaN(v3Val) || v3Val < 0 || v3Val > 100) {
      marcarCampoError(inputV3, 'Puntuación entre 0 y 100');
      if (!primerError) primerError = inputV3;
      hayErrores = true;
    }

    if (hayErrores) {
      mostrarToast('Por favor completa los campos obligatorios marcados en rojo', 'error');
      if (primerError) {
        primerError.focus();
        if (primerError === searchInputJuego && typeof abrirDropdownJuego === 'function') {
          abrirDropdownJuego();
        }
      }
      return;
    }

    // Preparar FormData
    const formData = new FormData();
    formData.append('nombre', nombre);
    formData.append('juego_id', juegoId);
    formData.append('caracteristica', textareaDesc.value.trim() || 'Sin descripción');
    formData.append('puesto', inputPuesto.value || defaultPuesto);
    formData.append('cabello', selectCabello.value);
    formData.append('piel', selectPiel.value);
    formData.append('cuerpo', selectCuerpo.value);
    formData.append('tamano', inputTamano.value);
    formData.append('tamTetas', inputTamTetas.value);
    formData.append('tamCulo', inputTamCulo.value);
    formData.append('sex', inputSex.value);
    formData.append('valor1', inputV1.value);
    formData.append('valor2', inputV2.value);
    formData.append('valor3', inputV3.value);
    formData.append('reorganizar', inputReorganizar.value);

    // Archivo adjunto si existe
    if (fileInput.files && fileInput.files[0]) {
      formData.append('archivo', fileInput.files[0]);
    }

    // Estado cargando en el botón
    btnSubmit.disabled = true;
    btnSubmitIcon.className = 'fa-solid fa-circle-notch fa-spin';
    btnSubmitText.textContent = 'Guardando personaje...';

    try {
      const response = await fetch('/personajes/con-imagen', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || 'Ocurrió un error al registrar el personaje.');
      }

      const nuevoPersonaje = await response.json();
      if (nuevoPersonaje && nuevoPersonaje.ascenso && nuevoPersonaje.ascenso.subio) {
        const asc = nuevoPersonaje.ascenso;
        mostrarToast(`🚀 ¡"${nuevoPersonaje.nombre}" ingresó al puesto #${asc.puesto_nuevo} superando a ${asc.desplazado_nombre || 'otro personaje'}!`, 'success');
      } else {
        mostrarToast(`¡Personaje "${nuevoPersonaje.nombre}" guardado con éxito!`, 'success');
      }

      // Pequeña pausa para deleite visual y redirección opcional
      setTimeout(() => {
        window.location.href = '/personajes';
      }, 1800);

    } catch (err) {
      console.error(err);
      mostrarToast(err.message || 'Error de conexión con el servidor', 'error');
      btnSubmit.disabled = false;
      btnSubmitIcon.className = 'fa-solid fa-check';
      btnSubmitText.textContent = 'Guardar Personaje';
    }
  }

  // -------------------------------------------------------------------------
  // Toast Notificaciones
  // -------------------------------------------------------------------------
  let toastTimer = null;
  function mostrarToast(mensaje, tipo = 'info') {
    const toast = document.getElementById('toast-notice');
    const msg = document.getElementById('toast-message');
    const icon = document.getElementById('toast-icon');

    if (toastTimer) clearTimeout(toastTimer);

    toast.classList.remove('toast-success', 'toast-error');
    if (tipo === 'success') {
      toast.classList.add('toast-success');
      icon.className = 'fa-solid fa-circle-check toast-icon';
    } else if (tipo === 'error') {
      toast.classList.add('toast-error');
      icon.className = 'fa-solid fa-circle-xmark toast-icon';
    } else {
      icon.className = 'fa-solid fa-circle-info toast-icon';
    }

    msg.textContent = mensaje;
    toast.classList.add('show');

    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 4000);
  }

  // Inicializar estado de puntuación y vista previa
  actualizarPuntuacionUI();
  actualizarCamposVistaPrevia();