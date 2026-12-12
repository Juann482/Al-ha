// Utilidad global para escapar caracteres HTML de forma segura
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
window.escapeHtml = escapeHtml;

// Resalta el link activo del navbar según la página actual
document.addEventListener('DOMContentLoaded', () => {
  const current = location.pathname.split('/').pop() || 'dashboard.html';
  document.querySelectorAll('.nav-link').forEach(link => {
    if (link.getAttribute('href') === current) link.classList.add('active');
  });

  // Menú móvil (la navbar hace de sidebar plegable)
  const toggle = document.querySelector('.nav-toggle');
  const links = document.querySelector('.nav-links');
  if (toggle && links) toggle.addEventListener('click', () => links.classList.toggle('open'));

  // Switches (formularios)
  document.querySelectorAll('.switch').forEach(s => {
    s.addEventListener('click', () => s.classList.toggle('on'));
  });

  // Grupos de radio-opt (formularios)
  document.querySelectorAll('.radio-group').forEach(group => {
    group.querySelectorAll('.radio-opt').forEach(opt => {
      opt.addEventListener('click', () => {
        group.querySelectorAll('.radio-opt').forEach(o => o.classList.remove('on'));
        opt.classList.add('on');
      });
    });
  });

  // Chips de filtro (galería, listas)
  document.querySelectorAll('.chip-row').forEach(row => {
    row.querySelectorAll('.chip').forEach(c => {
      c.addEventListener('click', () => {
        row.querySelectorAll('.chip').forEach(o => o.classList.remove('on'));
        c.classList.add('on');
        row.dispatchEvent(new CustomEvent('chip-change', { detail: c.dataset.value || c.textContent.trim() }));
      });
    });
  });

  // Indicador visual de orden en tablas (la lógica de orden real la hace tu backend/fetch)
  document.querySelectorAll('thead th[data-sort]').forEach(th => {
    th.addEventListener('click', () => {
      document.querySelectorAll('thead th .car').forEach(c => c.textContent = '');
      let car = th.querySelector('.car');
      if (!car) { car = document.createElement('span'); car.className = 'car'; th.appendChild(car); }
      const dir = th.dataset.dir === 'asc' ? 'desc' : 'asc';
      th.dataset.dir = dir;
      car.textContent = dir === 'asc' ? '▾' : '▴';
      th.dispatchEvent(new CustomEvent('sort-change', { detail: { key: th.dataset.sort, dir } }));
    });
  });
});

// Lightbox genérico reutilizado por la galería y destacados
function openLightbox(url, type) {
  const box = document.getElementById('lightbox');
  const holder = document.getElementById('lightbox-media');
  if (!box || !holder) return;

  const isVideo = type === 'video';

  // Pausar y limpiar video anterior si existe
  const prevVid = holder.querySelector('video');
  if (prevVid) {
    try { prevVid.pause(); prevVid.removeAttribute('src'); prevVid.load(); } catch (_) {}
  }

  if (isVideo) {
    holder.innerHTML = `
      <div class="lightbox-video-wrapper">
        <video src="${url}" loop muted playsinline preload="auto"></video>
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
        <button class="lightbox-fs-btn" type="button" title="Pantalla completa" aria-label="Pantalla completa" onclick="toggleFullscreenMedia(this)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>
          </svg>
        </button>
      </div>
    `;

    const wrap = holder.querySelector('.lightbox-video-wrapper');
    const vid = wrap ? wrap.querySelector('video') : null;
    const loader = wrap ? wrap.querySelector('.lightbox-video-loader') : null;
    const bar = wrap ? wrap.querySelector('.lightbox-loader-bar') : null;
    const textEl = wrap ? wrap.querySelector('.lightbox-loader-text') : null;
    const audioBtn = wrap ? wrap.querySelector('.lightbox-audio-btn') : null;

    if (vid) {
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

      const p = vid.play();
      if (p !== undefined) {
        p.catch(() => {});
      }

      vid.addEventListener('error', () => {
        showLoader('No se pudo reproducir el video');
        if (bar) bar.style.display = 'none';
      });

      if (audioBtn) {
        audioBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          vid.muted = !vid.muted;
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

      vid.addEventListener('click', (e) => {
        e.stopPropagation();
        if (vid.paused) vid.play();
        else vid.pause();
      });
    }
  } else {
    holder.innerHTML = `
      <div class="lightbox-image-wrapper">
        <img src="${url}" alt="" style="cursor:pointer;" onclick="toggleFullscreenMedia(this)">
        <button class="lightbox-fs-btn" type="button" title="Pantalla completa" aria-label="Pantalla completa" onclick="toggleFullscreenMedia(this)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>
          </svg>
        </button>
      </div>
    `;
  }
  actualizarIconoFullscreenLightbox();
  box.classList.add('open');
}

function toggleFullscreenMedia(btnOrEl) {
  const box = document.getElementById('lightbox');
  const wrap = btnOrEl ? (btnOrEl.closest('.lightbox-video-wrapper') || btnOrEl.closest('.lightbox-image-wrapper')) : null;
  const isImg = wrap ? !!wrap.querySelector('img') : false;
  const activeClass = isImg ? 'image-fullscreen-active' : 'video-fullscreen-active';
  const target = wrap || btnOrEl;
  if (!target) return;

  const hasNativeFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
  const isFs = hasNativeFs || (box && (box.classList.contains('video-fullscreen-active') || box.classList.contains('image-fullscreen-active')));

  if (isFs) {
    if (box) box.classList.remove('video-fullscreen-active', 'image-fullscreen-active');
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    }
  } else {
    if (box) box.classList.add(activeClass);
    if (target.requestFullscreen) {
      target.requestFullscreen().catch(() => {});
    } else if (target.webkitRequestFullscreen) {
      target.webkitRequestFullscreen();
    }
  }
  actualizarIconoFullscreenLightbox();
}

function actualizarIconoFullscreenLightbox() {
  const box = document.getElementById('lightbox');
  const btn = document.querySelector('#lightbox .lightbox-fs-btn');
  if (!btn) return;
  const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement || (box && (box.classList.contains('video-fullscreen-active') || box.classList.contains('image-fullscreen-active'))));
  btn.innerHTML = isFs
    ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
         <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/>
       </svg>`
    : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
         <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>
       </svg>`;
  const text = isFs ? 'Salir de pantalla completa' : 'Pantalla completa';
  btn.setAttribute('data-tooltip', text);
  btn.setAttribute('aria-label', text);
  btn.removeAttribute('title');
}

// Sincronizar salida de pantalla completa nativa (tecla ESC o gesto)
['fullscreenchange', 'webkitfullscreenchange'].forEach(evt => {
  document.addEventListener(evt, () => {
    const hasFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    const box = document.getElementById('lightbox');
    if (!hasFs && box) {
      box.classList.remove('video-fullscreen-active', 'image-fullscreen-active');
    }
    actualizarIconoFullscreenLightbox();
  });
});

window.toggleFullscreenMedia = toggleFullscreenMedia;
window.toggleFullscreenVideo = toggleFullscreenMedia;
window.toggleFullscreenImage = toggleFullscreenMedia;

function closeLightbox(e, force = false) {
  if (!force && e && (e.target.closest('#lightbox-media') || e.target.closest('#lightbox-container'))) return;
  const box = document.getElementById('lightbox');
  const holder = document.getElementById('lightbox-media');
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
    if (vid) { try { vid.pause(); vid.src = ''; } catch (_) {} }
    holder.innerHTML = '';
  }
}

// =============================================================================
// Sistema Universal de Tooltips Estilizados (Reemplazo moderno de [title])
// =============================================================================
(function initCustomTooltips() {
  let tooltipEl = null;
  let currentTarget = null;
  let hideTimer = null;

  function ensureTooltipElement() {
    if (!tooltipEl || !document.contains(tooltipEl)) {
      tooltipEl = document.getElementById('app-custom-tooltip');
      if (!tooltipEl) {
        tooltipEl = document.createElement('div');
        tooltipEl.id = 'app-custom-tooltip';
        tooltipEl.className = 'app-custom-tooltip';
        tooltipEl.setAttribute('role', 'tooltip');
        tooltipEl.setAttribute('aria-hidden', 'true');
        document.body.appendChild(tooltipEl);
      }
    }
    return tooltipEl;
  }

  function positionTooltip(target, tip) {
    const targetRect = target.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const pad = 10;

    // Calcular posición horizontal centrada respecto al elemento
    let left = targetRect.left + (targetRect.width - tipRect.width) / 2;

    // Ajustar si se desborda por los laterales de la ventana
    if (left < pad) left = pad;
    if (left + tipRect.width > window.innerWidth - pad) {
      left = window.innerWidth - tipRect.width - pad;
    }

    // Por defecto arriba del elemento
    let top = targetRect.top - tipRect.height - 8;
    let isBottom = false;

    // Si no cabe arriba o está muy cerca del borde superior, ubicarlo abajo
    if (top < pad) {
      top = targetRect.bottom + 8;
      isBottom = true;
    }

    if (isBottom) {
      tip.classList.add('pos-bottom');
      tip.classList.remove('pos-top');
    } else {
      tip.classList.add('pos-top');
      tip.classList.remove('pos-bottom');
    }

    tip.style.top = `${Math.round(top)}px`;
    tip.style.left = `${Math.round(left)}px`;
  }

  function show(target) {
    clearTimeout(hideTimer);

    // Extraer texto de title si está presente y removerlo para evitar el popup nativo del navegador
    if (target.hasAttribute('title')) {
      const t = target.getAttribute('title');
      if (t && t.trim()) {
        target.setAttribute('data-tooltip', t.trim());
      }
      target.removeAttribute('title');
      if (!target.getAttribute('aria-label')) {
        target.setAttribute('aria-label', target.getAttribute('data-tooltip') || '');
      }
    }

    const text = target.getAttribute('data-tooltip');
    if (!text || !text.trim()) return;

    currentTarget = target;
    const tip = ensureTooltipElement();
    tip.textContent = text;

    // Si hay un elemento en pantalla completa nativa, asegurar que el tooltip esté dentro
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl && !fsEl.contains(tip)) {
      fsEl.appendChild(tip);
    } else if (!fsEl && tip.parentElement !== document.body) {
      document.body.appendChild(tip);
    }

    tip.classList.add('visible');
    tip.setAttribute('aria-hidden', 'false');
    positionTooltip(target, tip);
  }

  function hide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (tooltipEl) {
        tooltipEl.classList.remove('visible');
        tooltipEl.setAttribute('aria-hidden', 'true');
      }
      currentTarget = null;
    }, 40);
  }

  // Delegación de eventos global en document
  document.addEventListener('mouseover', (e) => {
    const target = e.target.closest('[title], [data-tooltip]');
    if (target) {
      show(target);
    } else if (currentTarget && !e.target.closest('#app-custom-tooltip')) {
      hide();
    }
  }, { passive: true });

  document.addEventListener('mouseout', (e) => {
    if (!currentTarget) return;
    if (!currentTarget.contains(e.relatedTarget)) {
      hide();
    }
  }, { passive: true });

  // Cerrar al hacer clic, scroll o presionar Escape
  document.addEventListener('click', hide, { passive: true });
  window.addEventListener('scroll', hide, { passive: true });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hide();
  }, { passive: true });
})();

// =========================================================================
// Inicializador Universal de Selectores Personalizados (Custom Selects)
// =========================================================================
function initCustomSelects(root = document) {
  const selects = root.querySelectorAll('select.custom-select-styled, select.form-control:not(.combobox-native-select)');
  selects.forEach(selectEl => {
    // Si ya fue inicializado, solo refrescar visual
    if (selectEl.dataset.customSelectInit === 'true') {
      if (selectEl._updateCustomSelect) selectEl._updateCustomSelect();
      return;
    }

    // No aplicar a selects auxiliares de comboboxes
    if (selectEl.closest('.custom-combobox') || selectEl.classList.contains('combobox-native-select')) {
      return;
    }

    selectEl.dataset.customSelectInit = 'true';
    selectEl.style.position = 'absolute';
    selectEl.style.opacity = '0';
    selectEl.style.pointerEvents = 'none';
    selectEl.style.width = '1px';
    selectEl.style.height = '1px';
    selectEl.tabIndex = -1;

    // Crear contenedor .custom-select-wrap
    const wrap = document.createElement('div');
    wrap.className = 'custom-select-wrap';
    if (selectEl.className.includes('is-invalid')) wrap.classList.add('is-invalid');

    // Trigger
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'custom-select-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');

    const textSpan = document.createElement('span');
    textSpan.className = 'custom-select-text';

    const arrowIcon = document.createElement('i');
    arrowIcon.className = 'fa-solid fa-chevron-down custom-select-arrow';

    trigger.appendChild(textSpan);
    trigger.appendChild(arrowIcon);

    // Dropdown Menu
    const menu = document.createElement('div');
    menu.className = 'custom-select-menu';
    menu.setAttribute('role', 'listbox');

    function rebuildOptions() {
      menu.innerHTML = '';
      Array.from(selectEl.options).forEach((opt) => {
        const item = document.createElement('div');
        item.className = 'custom-select-option';
        item.setAttribute('role', 'option');
        item.dataset.value = opt.value;
        if (opt.selected) item.classList.add('is-selected');

        const label = document.createElement('span');
        label.textContent = opt.text;
        item.appendChild(label);

        const check = document.createElement('i');
        check.className = 'fa-solid fa-check opt-check';
        item.appendChild(check);

        item.addEventListener('click', (e) => {
          e.stopPropagation();
          selectEl.value = opt.value;
          selectEl.dispatchEvent(new Event('change', { bubbles: true }));
          updateVisual();
          closeMenu();
        });

        menu.appendChild(item);
      });
    }

    function updateVisual() {
      const selectedOpt = selectEl.options[selectEl.selectedIndex];
      textSpan.textContent = selectedOpt ? selectedOpt.text : 'Seleccionar...';

      menu.querySelectorAll('.custom-select-option').forEach(item => {
        const isMatch = item.dataset.value === selectEl.value;
        item.classList.toggle('is-selected', isMatch);
      });
    }

    function openMenu() {
      document.querySelectorAll('.custom-select-wrap.is-open').forEach(w => {
        if (w !== wrap) w.classList.remove('is-open');
      });

      // Comprobar si conviene abrir hacia arriba
      const rect = trigger.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      if (spaceBelow < 220 && rect.top > 220) {
        wrap.classList.add('open-upwards');
      } else {
        wrap.classList.remove('open-upwards');
      }

      wrap.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
    }

    function closeMenu() {
      wrap.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
    }

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      wrap.classList.contains('is-open') ? closeMenu() : openMenu();
    });

    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        wrap.classList.contains('is-open') ? closeMenu() : openMenu();
      } else if (e.key === 'Escape') {
        closeMenu();
      }
    });

    selectEl.parentNode.insertBefore(wrap, selectEl.nextSibling);
    wrap.appendChild(trigger);
    wrap.appendChild(menu);

    rebuildOptions();
    updateVisual();

    selectEl.addEventListener('change', () => {
      updateVisual();
    });

    selectEl._updateCustomSelect = () => {
      rebuildOptions();
      updateVisual();
    };
  });
}

// Cierre global al hacer click fuera o pulsar Escape
document.addEventListener('click', (e) => {
  if (!e.target.closest('.custom-select-wrap')) {
    document.querySelectorAll('.custom-select-wrap.is-open').forEach(w => w.classList.remove('is-open'));
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.custom-select-wrap.is-open').forEach(w => w.classList.remove('is-open'));
  }
});

// Auto-inicializar cuando el DOM esté listo
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => initCustomSelects());
} else {
  initCustomSelects();
}

window.initCustomSelects = initCustomSelects;

// =========================================================================
// Sistema Global de Notificación (Toast) y Validación Visual de Formularios
// =========================================================================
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
  let icon = 'fa-circle-check';
  if (tipo === 'danger' || tipo === 'error') icon = 'fa-triangle-exclamation';
  else if (tipo === 'warning') icon = 'fa-circle-exclamation';
  else if (tipo === 'info') icon = 'fa-circle-info';

  toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${mensaje}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.transform = 'translateY(16px)';
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 250);
  }, 3400);
}
window.mostrarToast = mostrarToast;

function marcarCampoError(inputEl, mensaje = 'Este campo es obligatorio') {
  if (!inputEl) return;
  const parentGroup = inputEl.closest('.modal-edit-group, .field, .form-group') || inputEl.parentElement;
  
  inputEl.classList.add('is-invalid');
  
  // Si está asociado a un combobox o custom-select wrap
  if (parentGroup) {
    const customWrap = parentGroup.querySelector('.custom-select-wrap, .custom-combobox, .combobox-trigger-wrap');
    if (customWrap) customWrap.classList.add('is-invalid');

    parentGroup.classList.add('has-error');
    parentGroup.classList.remove('shake-error');
    void parentGroup.offsetWidth; // Forzar reflow para reiniciar animación
    parentGroup.classList.add('shake-error');

    // Mensaje de error descriptivo inline
    let errEl = parentGroup.querySelector('.field-error-msg');
    if (!errEl) {
      errEl = document.createElement('small');
      errEl.className = 'field-error-msg';
      errEl.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> <span>${mensaje}</span>`;
      parentGroup.appendChild(errEl);
    } else {
      const span = errEl.querySelector('span');
      if (span) span.textContent = mensaje;
    }
  }

  // Limpiar automáticamente cuando el usuario interactúe
  const clearHandler = () => {
    limpiarCampoError(inputEl);
    inputEl.removeEventListener('input', clearHandler);
    inputEl.removeEventListener('change', clearHandler);
  };
  inputEl.addEventListener('input', clearHandler);
  inputEl.addEventListener('change', clearHandler);
}
window.marcarCampoError = marcarCampoError;

function limpiarCampoError(inputEl) {
  if (!inputEl) return;
  const parentGroup = inputEl.closest('.modal-edit-group, .field, .form-group') || inputEl.parentElement;
  inputEl.classList.remove('is-invalid');
  
  if (parentGroup) {
    const customWrap = parentGroup.querySelector('.custom-select-wrap, .custom-combobox, .combobox-trigger-wrap');
    if (customWrap) customWrap.classList.remove('is-invalid');

    parentGroup.classList.remove('has-error', 'shake-error');
    const errEl = parentGroup.querySelector('.field-error-msg');
    if (errEl) errEl.remove();
  }
}
window.limpiarCampoError = limpiarCampoError;

function limpiarErroresFormulario(formEl) {
  if (!formEl) return;
  formEl.querySelectorAll('.is-invalid').forEach(el => el.classList.remove('is-invalid'));
  formEl.querySelectorAll('.has-error, .shake-error').forEach(el => el.classList.remove('has-error', 'shake-error'));
  formEl.querySelectorAll('.field-error-msg').forEach(el => el.remove());
}
window.limpiarErroresFormulario = limpiarErroresFormulario;

// =============================================================================
// 1. Control del Modal de Base de Datos (Exportar / Importar CSV y ZIP)
// =============================================================================
function abrirModalExportarBD(tabInicial = 'export') {
  const modal = document.getElementById('modal-exportar-bd');
  if (modal) {
    modal.classList.add('open');
    cambiarTabModalBD(tabInicial);
    inicializarDropzoneImportacion();
  }
}
window.abrirModalExportarBD = abrirModalExportarBD;

function cerrarModalExportarBD(e) {
  if (e && e.target && !e.target.classList.contains('modal-overlay') && !e.target.closest('.modal-close-btn')) return;
  const modal = document.getElementById('modal-exportar-bd');
  if (modal) modal.classList.remove('open');
}
window.cerrarModalExportarBD = cerrarModalExportarBD;

function cambiarTabModalBD(tab) {
  const btnExport = document.getElementById('btn-tab-export');
  const btnImport = document.getElementById('btn-tab-import');
  const btnSync = document.getElementById('btn-tab-sync');
  const paneExport = document.getElementById('pane-export-bd');
  const paneImport = document.getElementById('pane-import-bd');
  const paneSync = document.getElementById('pane-sync-bd');

  [btnExport, btnImport, btnSync].forEach(b => b && b.classList.remove('active'));
  [paneExport, paneImport, paneSync].forEach(p => { if (p) p.style.display = 'none'; });

  if (tab === 'import') {
    if (btnImport) btnImport.classList.add('active');
    if (paneImport) paneImport.style.display = 'block';
  } else if (tab === 'sync') {
    if (btnSync) btnSync.classList.add('active');
    if (paneSync) paneSync.style.display = 'block';
    cargarEstadoCarpetaDatabase();
  } else {
    if (btnExport) btnExport.classList.add('active');
    if (paneExport) paneExport.style.display = 'block';
  }
}
window.cambiarTabModalBD = cambiarTabModalBD;

let archivoImportacionSeleccionado = null;

function inicializarDropzoneImportacion() {
  const dropzone = document.getElementById('import-dropzone');
  if (!dropzone || dropzone.dataset.initialized) return;
  dropzone.dataset.initialized = 'true';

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
    const dt = e.dataTransfer;
    if (dt && dt.files && dt.files.length) {
      manejarArchivoImportacion(dt.files);
    }
  });
}

function manejarArchivoImportacion(files) {
  if (!files || !files.length) return;
  const file = files[0];
  const extension = file.name.split('.').pop().toLowerCase();

  if (extension !== 'csv' && extension !== 'zip') {
    mostrarToast('Por favor selecciona un archivo con extensión .csv o .zip válido', 'warning');
    return;
  }

  archivoImportacionSeleccionado = file;
  const badgeEl = document.getElementById('import-selected-file');
  const btnEjecutar = document.getElementById('btn-ejecutar-importar');
  const resultadoEl = document.getElementById('import-resultado-container');

  if (resultadoEl) {
    resultadoEl.style.display = 'none';
    resultadoEl.innerHTML = '';
  }

  if (badgeEl) {
    const kb = (file.size / 1024).toFixed(1);
    const iconClass = extension === 'zip' ? 'fa-file-zipper' : 'fa-file-csv';
    badgeEl.innerHTML = `
      <div class="import-file-badge">
        <i class="fa-solid ${iconClass}" style="color:#818cf8;"></i>
        <strong>${file.name}</strong> (${kb} KB)
      </div>
    `;
    badgeEl.style.display = 'block';
  }

  if (btnEjecutar) {
    btnEjecutar.disabled = false;
  }
}
window.manejarArchivoImportacion = manejarArchivoImportacion;

function limpiarArchivoImportacion() {
  archivoImportacionSeleccionado = null;
  const input = document.getElementById('input-archivo-importar');
  if (input) input.value = '';
  const badgeEl = document.getElementById('import-selected-file');
  if (badgeEl) {
    badgeEl.style.display = 'none';
    badgeEl.innerHTML = '';
  }
  const btnEjecutar = document.getElementById('btn-ejecutar-importar');
  if (btnEjecutar) btnEjecutar.disabled = true;
  const resultadoEl = document.getElementById('import-resultado-container');
  if (resultadoEl) {
    resultadoEl.style.display = 'none';
    resultadoEl.innerHTML = '';
  }
}
window.limpiarArchivoImportacion = limpiarArchivoImportacion;

async function ejecutarImportacionBD() {
  if (!archivoImportacionSeleccionado) {
    mostrarToast('Selecciona primero un archivo CSV o ZIP para importar', 'warning');
    return;
  }

  const btnEjecutar = document.getElementById('btn-ejecutar-importar');
  const resultadoEl = document.getElementById('import-resultado-container');

  const textoOriginal = btnEjecutar ? btnEjecutar.innerHTML : '';
  if (btnEjecutar) {
    btnEjecutar.disabled = true;
    btnEjecutar.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Procesando en MySQL...';
  }

  try {
    const formData = new FormData();
    formData.append('archivo', archivoImportacionSeleccionado);

    const resp = await fetch('/exportar/importar', {
      method: 'POST',
      body: formData
    });

    const data = await resp.json();

    if (!resp.ok || (!data.ok && !data.success)) {
      throw new Error(data.detail || data.mensaje || 'Error desconocido al importar a la base de datos');
    }

    if (resultadoEl) {
      const listaDetalles = data.detalles || data.detalle || [];
      let tablasHtml = '';
      if (listaDetalles.length > 0) {
        tablasHtml = `
          <div style="margin-top:10px; font-size:12.5px; border-top:1px solid var(--border-1); padding-top:8px;">
            <div style="font-weight:600; color:var(--text-1); margin-bottom:6px;">Detalle por tabla / archivo:</div>
            <ul style="padding-left:18px; margin:0; color:var(--text-2);">
              ${listaDetalles.map(d => `
                <li style="margin-bottom:3px;">
                  <strong style="color:var(--text-1);">${d.entidad || d.tabla || d.archivo}:</strong>
                  ${d.insertados} insertados, ${d.actualizados} actualizados
                  ${d.errores && d.errores.length ? `<span style="color:#ef4444;"> (${d.errores.length} advertencias)</span>` : ''}
                </li>
              `).join('')}
            </ul>
          </div>
        `;
      }

      resultadoEl.innerHTML = `
        <div style="display:flex; align-items:flex-start; gap:10px;">
          <div style="background:rgba(16, 185, 129, 0.2); color:#34d399; width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; flex-shrink:0;">
            <i class="fa-solid fa-check"></i>
          </div>
          <div style="flex:1;">
            <div style="font-weight:700; color:var(--text-1); font-size:13.5px;">${data.mensaje}</div>
            <div style="font-size:12.5px; color:var(--text-3); margin-top:3px;">
              Total registros procesados: <strong>${data.total_insertados + data.total_actualizados}</strong>
              (${data.total_insertados} nuevos insertados, ${data.total_actualizados} existentes actualizados).
            </div>
            ${tablasHtml}
            <div style="margin-top:12px; display:flex; gap:8px;">
              <button type="button" class="btn btn-primary btn-sm" onclick="window.location.reload()">
                <i class="fa-solid fa-rotate"></i> Recargar datos en la página
              </button>
            </div>
          </div>
        </div>
      `;
      resultadoEl.style.display = 'block';
    }

    mostrarToast('Importación en MySQL realizada exitosamente', 'success');

  } catch (err) {
    if (resultadoEl) {
      resultadoEl.innerHTML = `
        <div style="display:flex; align-items:flex-start; gap:10px;">
          <div style="background:rgba(239, 68, 68, 0.2); color:#ef4444; width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; flex-shrink:0;">
            <i class="fa-solid fa-triangle-exclamation"></i>
          </div>
          <div style="flex:1;">
            <div style="font-weight:700; color:#ef4444; font-size:13.5px;">Fallo en la importación</div>
            <div style="font-size:12.5px; color:var(--text-2); margin-top:3px;">${err.message}</div>
          </div>
        </div>
      `;
      resultadoEl.style.display = 'block';
    }
    mostrarToast('Error al importar archivo: ' + err.message, 'error');
  } finally {
    if (btnEjecutar) {
      btnEjecutar.disabled = false;
      btnEjecutar.innerHTML = textoOriginal;
    }
  }
}
window.ejecutarImportacionBD = ejecutarImportacionBD;

async function cargarEstadoCarpetaDatabase() {
  const listEl = document.getElementById('sync-database-status-list');
  if (!listEl) return;

  listEl.innerHTML = '<span style="color:var(--text-3);"><i class="fa-solid fa-circle-notch fa-spin"></i> Leyendo carpeta database/...</span>';

  try {
    const resp = await fetch('/exportar/sync/estado', { cache: 'no-store' });
    const data = await resp.json();

    if (!resp.ok || !data.success) {
      throw new Error(data.detail || 'No se pudo consultar la carpeta database/');
    }

    if (!data.archivos || data.archivos.length === 0) {
      listEl.innerHTML = '<span style="color:var(--text-3);">La carpeta <code>database/</code> está vacía actualmente. Presiona <strong>Sincronizar Base de Datos</strong> para respaldar todas tus tablas.</span>';
      return;
    }

    listEl.innerHTML = `
      <div style="display:grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap:6px;">
        ${data.archivos.map(a => `
          <div style="background:rgba(255,255,255,0.03); border:1px solid var(--border-1); border-radius:7px; padding:6px 8px; display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <div style="min-width:0;">
              <div style="font-weight:600; color:var(--text-1); font-size:11.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${a.archivo}">
                <i class="fa-solid fa-file-csv" style="color:#34d399; margin-right:4px;"></i>${a.tabla}
              </div>
              <div style="font-size:10.5px; color:var(--text-3);">${a.registros} reg. · ${a.tamano_kb} KB</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  } catch (err) {
    listEl.innerHTML = `<span style="color:#ef4444;">Error: ${err.message}</span>`;
  }
}
window.cargarEstadoCarpetaDatabase = cargarEstadoCarpetaDatabase;

function renderSyncResultado(ok, titulo, subtitulo, detallesHtml = '', incluirRecarga = false) {
  const resultadoEl = document.getElementById('sync-resultado-container');
  if (!resultadoEl) return;

  const iconBg = ok ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)';
  const iconColor = ok ? '#34d399' : '#ef4444';
  const iconCls = ok ? 'fa-check' : 'fa-triangle-exclamation';

  resultadoEl.innerHTML = `
    <div style="display:flex; align-items:flex-start; gap:10px;">
      <div style="background:${iconBg}; color:${iconColor}; width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; flex-shrink:0;">
        <i class="fa-solid ${iconCls}"></i>
      </div>
      <div style="flex:1; min-width:0;">
        <div style="font-weight:700; color:${ok ? 'var(--text-1)' : '#ef4444'}; font-size:13.5px;">${titulo}</div>
        <div style="font-size:12.5px; color:var(--text-3); margin-top:3px;">${subtitulo}</div>
        ${detallesHtml}
        ${incluirRecarga ? `
          <div style="margin-top:10px;">
            <button type="button" class="btn btn-primary btn-sm" onclick="window.location.reload()">
              <i class="fa-solid fa-rotate"></i> Recargar página para ver cambios
            </button>
          </div>
        ` : ''}
      </div>
    </div>
  `;
  resultadoEl.style.display = 'block';
}

async function sincronizarBDACarpeta() {
  const btn = document.getElementById('btn-sync-guardar-bd');
  const textoOriginal = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Guardando CSVs...';
  }

  try {
    const resp = await fetch('/exportar/sync/guardar', { method: 'POST' });
    const data = await resp.json();

    if (!resp.ok || !data.success) {
      throw new Error(data.detail || data.mensaje || 'Error al sincronizar tablas hacia database/');
    }

    const detalles = data.detalles || [];
    const detallesHtml = detalles.length ? `
      <div style="margin-top:8px; font-size:12px; border-top:1px solid var(--border-1); padding-top:6px; max-height:140px; overflow-y:auto;">
        <ul style="padding-left:16px; margin:0; color:var(--text-2);">
          ${detalles.map(d => `<li><strong>${d.tabla}:</strong> ${d.registros} registros guardados en <code>${d.archivo}</code></li>`).join('')}
        </ul>
      </div>
    ` : '';

    renderSyncResultado(
      true,
      data.mensaje,
      `Archivos CSV actualizados en <code>database/</code> (${data.total_tablas} tablas, ${data.total_registros} registros totales).`,
      detallesHtml,
      false
    );
    mostrarToast('Base de datos respaldada en database/', 'success');
    cargarEstadoCarpetaDatabase();
  } catch (err) {
    renderSyncResultado(false, 'Error al sincronizar', err.message);
    mostrarToast('Error al sincronizar BD: ' + err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = textoOriginal;
    }
  }
}
window.sincronizarBDACarpeta = sincronizarBDACarpeta;

async function aplicarCarpetaABaseDatos() {
  const confirmar = typeof confirmarAccion === 'function'
    ? await confirmarAccion({
        titulo: '¿Aplicar datos de database/ a MySQL local?',
        mensaje: 'Se leerán todos los archivos CSV de la carpeta database/ y se insertarán o actualizarán los registros en tu base de datos local.',
        textoConfirmar: 'Sí, aplicar datos',
        tipo: 'info',
      })
    : window.confirm('¿Aplicar todos los archivos CSV de la carpeta database/ a tu base de datos local?');

  if (!confirmar) return;

  const btn = document.getElementById('btn-sync-aplicar-bd');
  const textoOriginal = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Aplicando a MySQL...';
  }

  try {
    const resp = await fetch('/exportar/sync/aplicar', { method: 'POST' });
    const data = await resp.json();

    if (!resp.ok || !data.success) {
      throw new Error(data.detail || data.mensaje || 'Error al aplicar los archivos de database/');
    }

    const detalles = data.detalles || [];
    const detallesHtml = detalles.length ? `
      <div style="margin-top:8px; font-size:12px; border-top:1px solid var(--border-1); padding-top:6px; max-height:140px; overflow-y:auto;">
        <ul style="padding-left:16px; margin:0; color:var(--text-2);">
          ${detalles.map(d => `<li><strong>${d.tabla}:</strong> ${d.insertados} insertados, ${d.actualizados} actualizados, ${d.sin_cambios} sin cambios</li>`).join('')}
        </ul>
      </div>
    ` : '';

    renderSyncResultado(
      true,
      'Base de datos local actualizada',
      data.mensaje,
      detallesHtml,
      true
    );
    mostrarToast('Datos aplicados a MySQL local correctamente', 'success');
  } catch (err) {
    renderSyncResultado(false, 'Error al aplicar datos', err.message);
    mostrarToast('Error al aplicar datos: ' + err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = textoOriginal;
    }
  }
}
window.aplicarCarpetaABaseDatos = aplicarCarpetaABaseDatos;

// =============================================================================
// 2. Paleta de Búsqueda Global Rápida (Ctrl + K / Cmd + K)
// =============================================================================
let searchDebounceTimer = null;
let currentSearchSelectedIdx = -1;

function abrirBuscadorGlobal() {
  const modal = document.getElementById('modal-buscador-global');
  const input = document.getElementById('global-search-input');
  if (!modal) return;
  modal.classList.add('open');
  if (input) {
    input.value = '';
    setTimeout(() => input.focus(), 50);
  }
  renderDefaultSearchResults();
}
window.abrirBuscadorGlobal = abrirBuscadorGlobal;

function cerrarBuscadorGlobal(e) {
  if (e && e.target && !e.target.classList.contains('modal-overlay') && !e.target.closest('.modal-close-btn')) return;
  const modal = document.getElementById('modal-buscador-global');
  if (modal) modal.classList.remove('open');
}
window.cerrarBuscadorGlobal = cerrarBuscadorGlobal;

// Atajo de teclado universal Ctrl+K o Cmd+K
document.addEventListener('keydown', (e) => {
  // Ignorar si el usuario está escribiendo en un input o textarea editable común
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    const modal = document.getElementById('modal-buscador-global');
    if (modal && modal.classList.contains('open')) {
      cerrarBuscadorGlobal();
    } else {
      abrirBuscadorGlobal();
    }
  } else if (e.key === 'Escape') {
    cerrarBuscadorGlobal();
    cerrarModalExportarBD();
    cerrarModalHistorial();
    cerrarModalVersus();
  }
});

function renderDefaultSearchResults() {
  const resultsEl = document.getElementById('global-search-results');
  if (!resultsEl) return;
  resultsEl.innerHTML = `
    <div class="search-palette-hint">
      <span>Escribe el nombre de un personaje o juego para buscar al instante...</span>
      <div class="search-palette-quicklinks">
        <span class="quicklink-label">Acceso directo:</span>
        <a href="/dashboard" class="quicklink-pill"><i class="fa-solid fa-chart-pie"></i> Panel</a>
        <a href="/personajes" class="quicklink-pill"><i class="fa-solid fa-users"></i> Personajes</a>
        <a href="/juegos" class="quicklink-pill"><i class="fa-solid fa-gamepad"></i> Juegos</a>
        <a href="/galeria" class="quicklink-pill"><i class="fa-solid fa-images"></i> Galería</a>
        <a href="/formularios" class="quicklink-pill"><i class="fa-solid fa-plus"></i> Nuevo</a>
      </div>
    </div>
  `;
}

document.addEventListener('DOMContentLoaded', () => {
  const searchInput = document.getElementById('global-search-input');
  if (!searchInput) return;

  let globalSearchAbortController = null;

  searchInput.addEventListener('input', () => {
    clearTimeout(searchDebounceTimer);
    if (globalSearchAbortController) {
      globalSearchAbortController.abort();
      globalSearchAbortController = null;
    }

    const query = searchInput.value.trim();
    if (!query) {
      renderDefaultSearchResults();
      return;
    }

    searchDebounceTimer = setTimeout(async () => {
      try {
        globalSearchAbortController = new AbortController();
        const res = await fetch(`/api/buscar-global?q=${encodeURIComponent(query)}`, {
          signal: globalSearchAbortController.signal
        });
        const data = await res.json();
        renderPaletteResults(data, query);
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.error('Error en búsqueda global:', err);
        }
      }
    }, 120);
  });
});

function renderPaletteResults(data, query) {
  const resultsEl = document.getElementById('global-search-results');
  if (!resultsEl) return;

  const personajes = data.personajes || [];
  const juegos = data.juegos || [];

  if (personajes.length === 0 && juegos.length === 0) {
    resultsEl.innerHTML = `
      <div class="search-palette-hint">
        <p>No se encontraron resultados para «<strong>${query}</strong>».</p>
      </div>
    `;
    return;
  }

  let html = '';

  if (personajes.length > 0) {
    html += `<div class="search-group-title">Personajes (${personajes.length})</div>`;
    personajes.forEach(p => {
      html += `
        <a href="/personajes" class="search-item-row" onclick="cerrarBuscadorGlobal()">
          <img src="${p.imagen}" class="search-item-thumb" alt="${p.nombre}" onerror="this.src='/imagenes/retratos/default.png';">
          <div class="search-item-info">
            <span class="search-item-title">${p.nombre}</span>
            <span class="search-item-sub"><i class="fa-solid fa-gamepad" style="font-size:10px;"></i> ${p.juego} · ${p.total} pts</span>
          </div>
          <span class="search-item-badge">#${p.puesto}</span>
        </a>
      `;
    });
  }

  if (juegos.length > 0) {
    html += `<div class="search-group-title" style="margin-top:10px;">Videojuegos (${juegos.length})</div>`;
    juegos.forEach(j => {
      html += `
        <a href="/juegos" class="search-item-row" onclick="cerrarBuscadorGlobal()">
          <img src="${j.imagen}" class="search-item-thumb" alt="${j.nombre}" onerror="this.src='/imagenes/retratos/default.png';">
          <div class="search-item-info">
            <span class="search-item-title">${j.nombre}</span>
            <span class="search-item-sub">★ ${j.calificacion}/5 · ${j.total_personajes} personajes</span>
          </div>
          <span class="search-item-badge">Puesto #${j.puesto}</span>
        </a>
      `;
    });
  }

  resultsEl.innerHTML = html;
}

// =============================================================================
// 3. Modal de Historial y Gráfica de Evolución Semanal
// =============================================================================
async function abrirModalHistorial(target, nombrePersonajeParam) {
  let personajeId, nombrePersonaje;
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
    nombrePersonaje = el.dataset.charNombre || '';
  } else if (target && typeof target === 'object' && !target.nodeType) {
    personajeId = target.id || target.charId;
    nombrePersonaje = target.nombre || target.charNombre || '';
  } else {
    personajeId = target;
    nombrePersonaje = nombrePersonajeParam || '';
    if (!nombrePersonaje && personajeId) {
      const row = document.getElementById('char-row-' + personajeId) || document.querySelector(`tr[data-char-id="${personajeId}"]`);
      if (row) {
        const btn = row.querySelector('[data-char-nombre]');
        if (btn && btn.dataset) nombrePersonaje = btn.dataset.charNombre || '';
      }
    }
  }

  const modal = document.getElementById('modal-historial-personaje');
  const title = document.getElementById('historial-title');
  const body = document.getElementById('historial-body');
  if (!modal || !body) return;

  if (title) title.textContent = `Evolución: ${nombrePersonaje || 'Personaje'}`;
  body.innerHTML = `
    <div style="text-align:center; padding:35px; color:var(--text-3);">
      <i class="fa-solid fa-circle-notch fa-spin fa-2x"></i>
      <p style="margin-top:10px; font-size:13px;">Consultando trayectoria semanal...</p>
    </div>
  `;
  modal.classList.add('open');

  try {
    const res = await fetch(`/personajes/${personajeId}/historial`);
    const data = await res.json();

    if (!data || !data.encontrado) {
      body.innerHTML = `<div style="text-align:center; padding:30px; color:var(--text-3); font-size:13px;">No se encontró historial para este personaje.</div>`;
      return;
    }

    const p = data.personaje;
    const cortes = data.cortes || [];
    const logros = data.logros || {};

    let chartHtml = '';
    if (cortes.length > 1) {
      // Dibujar gráfico SVG
      const puestos = cortes.map(c => c.puesto);
      const minP = Math.min(...puestos);
      const maxP = Math.max(...puestos);
      const rangeP = (maxP - minP) || 1;
      const width = 500;
      const height = 80;
      const stepX = width / (cortes.length - 1);

      // En el ranking, puesto 1 es el más alto (arriba)
      const points = cortes.map((c, i) => {
        const x = i * stepX;
        const normalized = (c.puesto - minP) / rangeP;
        const y = 15 + normalized * (height - 30);
        return { x, y, puesto: c.puesto, semana: c.semana };
      });

      const polylinePoints = points.map(pt => `${pt.x},${pt.y}`).join(' ');

      chartHtml = `
        <div class="history-chart-card">
          <h4>Trayectoria Semanal (Posición)</h4>
          <svg class="history-svg-chart" viewBox="0 0 ${width} ${height}">
            <polyline fill="none" stroke="var(--accent-1)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${polylinePoints}" />
            ${points.map(pt => `
              <circle cx="${pt.x}" cy="${pt.y}" r="4" fill="#fff" stroke="var(--accent-1)" stroke-width="2.5" />
              <text x="${pt.x}" y="${pt.y - 8}" text-anchor="middle" fill="var(--text-1)" font-size="10" font-weight="700">#${pt.puesto}</text>
            `).join('')}
          </svg>
        </div>
      `;
    }

    body.innerHTML = `
      <div class="history-hero">
        <img src="/imagenes/retratos/${p.imagen}" class="history-hero-avatar" alt="${p.nombre}" onerror="this.src='/imagenes/retratos/default.png';">
        <div class="history-hero-details">
          <h3>${p.nombre}</h3>
          <p><i class="fa-solid fa-gamepad" style="font-size:11px;"></i> ${p.juego} · <strong>${p.total_actual} pts</strong></p>
          <div style="display:flex; align-items:center; gap:8px; margin-top:6px;">
            <span class="hall-badge hall-badge-top1">Puesto #${p.puesto_actual}</span>
            ${logros.semanas_consecutivas ? `<span class="hall-badge hall-badge-elite"><i class="fa-solid fa-fire"></i> Racha: ${logros.semanas_consecutivas} sem</span>` : ''}
          </div>
        </div>
      </div>

      ${chartHtml}

      <div style="font-size:12px; font-weight:700; text-transform:uppercase; color:var(--text-3); margin-bottom:8px; letter-spacing:0.04em;">
        Registro de Cortes Semanales (${cortes.length})
      </div>

      <div class="history-cuts-list">
        ${cortes.length === 0 ? `
          <div style="text-align:center; padding:18px; color:var(--text-3); font-size:12.5px;">
            Este personaje iniciará su curva histórica con el próximo corte semanal programado.
          </div>
        ` : cortes.slice().reverse().map(c => `
          <div class="history-cut-item">
            <span style="font-weight:700; color:var(--text-1);"><i class="fa-regular fa-calendar"></i> Semana ${c.semana}</span>
            <span style="color:var(--text-2);">Puntaje: ${c.total} pts</span>
            <span class="tbl-puesto-badge puesto-oro" style="padding:2px 8px; font-size:11px;">#${c.puesto}</span>
          </div>
        `).join('')}
      </div>
    `;
  } catch (err) {
    console.error('Error al cargar historial:', err);
    body.innerHTML = `<div style="text-align:center; padding:30px; color:#ef4444; font-size:13px;">Error al consultar el historial del personaje.</div>`;
  }
}
window.abrirModalHistorial = abrirModalHistorial;

function cerrarModalHistorial(e) {
  if (e && e.target && !e.target.classList.contains('modal-overlay') && !e.target.closest('.modal-close-btn')) return;
  const modal = document.getElementById('modal-historial-personaje');
  if (modal) modal.classList.remove('open');
}
window.cerrarModalHistorial = cerrarModalHistorial;

// =============================================================================
// 4. Comparador Versus (1 vs 1)
// =============================================================================
let personajesCacheParaVersus = [];

async function cargarPersonajesParaVersus() {
  if (personajesCacheParaVersus && personajesCacheParaVersus.length > 0) {
    return personajesCacheParaVersus;
  }

  // 1. Intentar fetch del endpoint JSON (probando con trailing slash y sin)
  try {
    let res = await fetch('/personajes/?ranking=true', { headers: { 'Accept': 'application/json' } });
    if (!res.ok || (res.headers.get('content-type') && !res.headers.get('content-type').includes('application/json'))) {
      res = await fetch('/personajes?ranking=true', { headers: { 'Accept': 'application/json' } });
    }
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        personajesCacheParaVersus = data;
        return personajesCacheParaVersus;
      }
    }
  } catch (e) {
    console.warn('Fallo fetch a API de personajes, intentando fallback local...', e);
  }

  // 2. Fallback de emergencia si estamos en la vista de ranking de personajes
  const filas = document.querySelectorAll('#table-body tr[id^="char-row-"]');
  if (filas.length > 0) {
    personajesCacheParaVersus = Array.from(filas).map(tr => {
      const id = tr.id.replace('char-row-', '');
      const nombreEl = tr.querySelector('.tbl-personaje-name');
      const juegoEl = tr.querySelector('.tbl-game-link, .tbl-personaje-game');
      const imgEl = tr.querySelector('.tbl-avatar-img');
      const totalNum = parseFloat(tr.dataset.total || '0');
      return {
        id: id,
        nombre: nombreEl ? nombreEl.textContent.trim() : (tr.dataset.name || 'Personaje'),
        puesto: parseInt(tr.dataset.puesto || '0', 10),
        total: totalNum,
        juego_nombre: juegoEl ? juegoEl.textContent.trim() : (tr.dataset.juego || 'Sin juego'),
        imagen_url: imgEl ? imgEl.src : '/imagenes/retratos/default.png',
        cuerpo: tr.dataset.cuerpo || '-',
        cabello: tr.dataset.cabello || '-',
        piel: tr.dataset.piel || '-',
        tamano: tr.dataset.tamano || '-',
        sex: tr.dataset.sex || '-',
        tamTetas: tr.dataset.tamTetas || '-',
        tamCulo: tr.dataset.tamCulo || '-',
        valor1: tr.dataset.valor1 || 0,
        valor2: tr.dataset.valor2 || 0,
        valor3: tr.dataset.valor3 || 0
      };
    });
  }

  return personajesCacheParaVersus;
}

// -----------------------------------------------------------------------------
// Controladores de Combobox Dinámico para Versus (Lado A y Lado B)
// -----------------------------------------------------------------------------
function setupVersusCombobox(side) {
  const container = document.getElementById(`versus-combobox-${side}`);
  const input = document.getElementById(`versus-search-${side}`);
  const clearBtn = document.getElementById(`versus-clear-${side}`);
  const dropdown = document.getElementById(`versus-dropdown-${side}`);
  const optionsList = document.getElementById(`versus-options-${side}`);
  const countEl = document.getElementById(`versus-count-${side}`);
  const hiddenInput = document.getElementById(`versus-select-${side}`);

  if (!container || !input || !dropdown || !optionsList || !hiddenInput) return;
  if (container.dataset.initialized === 'true') return;
  container.dataset.initialized = 'true';

  function renderOptions(query = '') {
    const q = (query || '').toLowerCase().trim();
    const lista = personajesCacheParaVersus || [];
    const filtrados = q ? lista.filter(p => {
      const name = (p.nombre || '').toLowerCase();
      const juego = (p.juego_nombre || '').toLowerCase();
      const puesto = String(p.puesto || '');
      const caract = (p.caracteristica || '').toLowerCase();
      return name.includes(q) || juego.includes(q) || puesto.includes(q) || (`#${puesto}`).includes(q) || caract.includes(q);
    }) : lista;

    if (countEl) countEl.textContent = filtrados.length;

    if (filtrados.length === 0) {
      optionsList.innerHTML = `
        <div class="combobox-empty-state" style="padding:18px 12px; text-align:center; color:var(--text-3); font-size:12px;">
          <i class="fa-solid fa-user-slash" style="margin-bottom:6px; font-size:18px; display:block; opacity:0.6;"></i>
          <div>No se encontraron personajes que coincidan.</div>
        </div>
      `;
      return;
    }

    const currentVal = hiddenInput.value;
    const renderList = filtrados.slice(0, 75);

    optionsList.innerHTML = renderList.map(p => {
      const isSelected = String(p.id) === String(currentVal);
      const pts = parseFloat(p.total || 0).toFixed(2);
      return `
        <div class="versus-opt-item ${isSelected ? 'is-selected' : ''}" data-id="${p.id}">
          <div class="versus-opt-left">
            <img class="versus-opt-avatar" src="${p.imagen_url || '/imagenes/retratos/' + (p.imagen || 'default.png')}" alt="${p.nombre}" onerror="this.src='/imagenes/retratos/default.png';">
            <span class="versus-opt-puesto">#${p.puesto}</span>
            <div class="versus-opt-info">
              <span class="versus-opt-name">${p.nombre}</span>
              <span class="versus-opt-game">${p.juego_nombre || 'Sin juego'}</span>
            </div>
          </div>
          <span class="versus-opt-score">${pts} pts</span>
        </div>
      `;
    }).join('');

    optionsList.querySelectorAll('.versus-opt-item').forEach(el => {
      el.addEventListener('mousedown', (e) => {
        e.preventDefault();
        const charId = el.dataset.id;
        seleccionarPersonajeVersus(side, charId);
      });
    });
  }

  function openDropdown() {
    const otherSide = side === 'a' ? 'b' : 'a';
    closeVersusDropdown(otherSide);

    dropdown.style.display = 'block';
    container.classList.add('is-open', 'is-focused');
    renderOptions(input.value);
  }

  input.addEventListener('focus', () => {
    openDropdown();
    input.select();
  });

  input.addEventListener('click', () => {
    if (dropdown.style.display === 'none') {
      openDropdown();
    }
  });

  input.addEventListener('input', () => {
    openDropdown();
    if (clearBtn) clearBtn.style.display = input.value ? 'flex' : 'none';
    renderOptions(input.value);
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      hiddenInput.value = '';
      input.value = '';
      clearBtn.style.display = 'none';
      actualizarComparadorVersus();
      openDropdown();
      input.focus();
    });
  }
}

function closeVersusDropdown(side) {
  const container = document.getElementById(`versus-combobox-${side}`);
  const dropdown = document.getElementById(`versus-dropdown-${side}`);
  const input = document.getElementById(`versus-search-${side}`);
  const hiddenInput = document.getElementById(`versus-select-${side}`);
  const clearBtn = document.getElementById(`versus-clear-${side}`);

  if (dropdown) dropdown.style.display = 'none';
  if (container) container.classList.remove('is-open', 'is-focused');

  if (hiddenInput && hiddenInput.value) {
    const p = personajesCacheParaVersus.find(item => String(item.id) === String(hiddenInput.value));
    if (p && input) {
      input.value = `#${p.puesto} - ${p.nombre} (${p.juego_nombre || 'Sin juego'})`;
      if (clearBtn) clearBtn.style.display = 'flex';
    }
  } else if (input) {
    input.value = '';
    if (clearBtn) clearBtn.style.display = 'none';
  }
}

function seleccionarPersonajeVersus(side, charId) {
  const hiddenInput = document.getElementById(`versus-select-${side}`);
  const input = document.getElementById(`versus-search-${side}`);
  const clearBtn = document.getElementById(`versus-clear-${side}`);

  if (!hiddenInput || !input) return;

  const p = personajesCacheParaVersus.find(item => String(item.id) === String(charId));
  if (p) {
    hiddenInput.value = p.id;
    input.value = `#${p.puesto} - ${p.nombre} (${p.juego_nombre || 'Sin juego'})`;
    if (clearBtn) clearBtn.style.display = 'flex';
  } else {
    hiddenInput.value = '';
    input.value = '';
    if (clearBtn) clearBtn.style.display = 'none';
  }

  const dropdown = document.getElementById(`versus-dropdown-${side}`);
  const container = document.getElementById(`versus-combobox-${side}`);
  if (dropdown) dropdown.style.display = 'none';
  if (container) container.classList.remove('is-open', 'is-focused');

  actualizarComparadorVersus();
}

// Clic exterior para cerrar dropdowns de Versus
document.addEventListener('click', (e) => {
  const comboA = document.getElementById('versus-combobox-a');
  const comboB = document.getElementById('versus-combobox-b');
  if (comboA && !comboA.contains(e.target)) closeVersusDropdown('a');
  if (comboB && !comboB.contains(e.target)) closeVersusDropdown('b');
});

async function abrirModalVersus(charIdA = null, charIdB = null) {
  const modal = document.getElementById('modal-comparador-versus');
  if (!modal) return;

  modal.classList.add('open');

  const inputA = document.getElementById('versus-search-a');
  const inputB = document.getElementById('versus-search-b');
  if (inputA && (!personajesCacheParaVersus || personajesCacheParaVersus.length === 0)) {
    inputA.placeholder = 'Cargando personajes...';
  }
  if (inputB && (!personajesCacheParaVersus || personajesCacheParaVersus.length === 0)) {
    inputB.placeholder = 'Cargando personajes...';
  }

  const lista = await cargarPersonajesParaVersus();

  if (inputA) inputA.placeholder = 'Buscar personaje A (nombre o juego)...';
  if (inputB) inputB.placeholder = 'Buscar personaje B (nombre o juego)...';

  setupVersusCombobox('a');
  setupVersusCombobox('b');

  if (lista && lista.length > 0) {
    if (charIdA) {
      seleccionarPersonajeVersus('a', charIdA);
    }
    if (charIdB) {
      seleccionarPersonajeVersus('b', charIdB);
    }

    if (charIdA && !charIdB && lista.length > 1) {
      const indexA = lista.findIndex(p => String(p.id) === String(charIdA));
      const rival = (indexA === 0) ? lista[1] : (indexA > 0 ? lista[indexA - 1] : lista.find(p => String(p.id) !== String(charIdA)));
      if (rival) seleccionarPersonajeVersus('b', rival.id);
    }
  }

  actualizarComparadorVersus();
}
window.abrirModalVersus = abrirModalVersus;

function iniciarComparacionVersus(charId) {
  abrirModalVersus(charId);
}
window.iniciarComparacionVersus = iniciarComparacionVersus;

function cerrarModalVersus(e) {
  if (e && e.target && !e.target.classList.contains('modal-overlay') && !e.target.closest('.modal-close-btn')) return;
  const modal = document.getElementById('modal-comparador-versus');
  if (modal) {
    closeVersusDropdown('a');
    closeVersusDropdown('b');
    modal.classList.remove('open');
  }
}
window.cerrarModalVersus = cerrarModalVersus;

function actualizarComparadorVersus() {
  const selA = document.getElementById('versus-select-a');
  const selB = document.getElementById('versus-select-b');
  const container = document.getElementById('versus-comparison-content');
  if (!selA || !selB || !container) return;

  const idA = selA.value;
  const idB = selB.value;

  if (!idA || !idB) {
    container.innerHTML = `
      <div style="text-align:center; padding:45px 15px; color:var(--text-3); font-size:13.5px;">
        <i class="fa-solid fa-arrows-split-up-and-left" style="font-size:24px; color:var(--text-3); margin-bottom:10px; display:block; opacity:0.6;"></i>
        Selecciona ambos personajes en los selectores superiores para ver su comparativa cara a cara.
      </div>
    `;
    return;
  }

  const pA = personajesCacheParaVersus.find(p => String(p.id) === String(idA));
  const pB = personajesCacheParaVersus.find(p => String(p.id) === String(idB));

  if (!pA || !pB) {
    container.innerHTML = `
      <div style="text-align:center; padding:35px 10px; color:var(--text-3); font-size:13.5px;">
        No se encontraron los datos de los personajes seleccionados.
      </div>
    `;
    return;
  }

  const totalA = parseFloat(pA.total || 0);
  const totalB = parseFloat(pB.total || 0);
  const isEmpate = totalA === totalB;
  const aWins = totalA > totalB;
  const bWins = totalB > totalA;

  const v1A = parseFloat(pA.valor1 || 0);
  const v1B = parseFloat(pB.valor1 || 0);
  const v2A = parseFloat(pA.valor2 || 0);
  const v2B = parseFloat(pB.valor2 || 0);
  const v3A = parseFloat(pA.valor3 || 0);
  const v3B = parseFloat(pB.valor3 || 0);

  const cleanVersusText = (str) => {
    if (!str || typeof str !== 'string') return str || '-';
    let s = str;
    for (let i = 0; i < 2; i++) {
      if (/[\u00C0-\u00DF][\u0080-\u00BF]/.test(s) || s.includes('Ã') || s.includes('Â')) {
        try {
          const decoded = decodeURIComponent(escape(s));
          if (decoded) {
            s = decoded;
            continue;
          }
        } catch (e) {}
      }
      break;
    }
    return s
      .replace(/ÃƒÂ±/g, 'ñ')
      .replace(/Ã±/g, 'ñ')
      .replace(/ÃƒÂ¡/g, 'á')
      .replace(/Ã¡/g, 'á')
      .replace(/ÃƒÂ©/g, 'é')
      .replace(/Ã©/g, 'é')
      .replace(/ÃƒÂ­/g, 'í')
      .replace(/Ã­/g, 'í')
      .replace(/ÃƒÂ³/g, 'ó')
      .replace(/Ã³/g, 'ó')
      .replace(/ÃƒÂº/g, 'ú')
      .replace(/Ãº/g, 'ú')
      .replace(/Ãƒâ€˜/g, 'Ñ')
      .replace(/Ã‘/g, 'Ñ');
  };

  const getPuestoBadge = (total, puesto) => {
    let cls = 'puesto-normal';
    if (total >= 80) cls = 'puesto-oro';
    else if (total >= 60) cls = 'puesto-plata';
    else if (total >= 40) cls = 'puesto-bronce';
    return `<span class="tbl-puesto-badge ${cls}">#${puesto} (${total.toFixed(2)} pts)</span>`;
  };

  container.innerHTML = `
    <div class="versus-arena-grid">
      <!-- Tarjeta Personaje A -->
      <div class="versus-char-card ${aWins ? 'is-winner' : ''}">
        <!-- Slot de estado superior reservado (alineación simétrica) -->
        <div class="versus-status-slot">
          ${aWins ? '<span class="versus-winner-pill"><i class="fa-solid fa-trophy"></i> Victoria</span>' : (isEmpate ? '<span class="versus-empate-pill">Empate</span>' : '<span class="versus-rival-pill">Rival</span>')}
        </div>

        <!-- Avatar con corona flotante si es ganador -->
        <div class="versus-avatar-wrap">
          ${aWins ? '<span class="versus-crown-floating" title="Campeón del Duelo"><i class="fa-solid fa-crown"></i></span>' : ''}
          <img src="${pA.imagen_url || '/imagenes/retratos/' + (pA.imagen || 'default.png')}" class="versus-avatar" alt="${pA.nombre}" onerror="this.src='/imagenes/retratos/default.png';">
        </div>

        <div class="versus-card-name">${cleanVersusText(pA.nombre)}</div>
        <div class="versus-card-game"><i class="fa-solid fa-gamepad"></i> ${cleanVersusText(pA.juego_nombre || 'Sin juego')}</div>
        <div style="margin-bottom:12px;">
          ${getPuestoBadge(totalA, pA.puesto)}
        </div>

        <!-- Bloque de estadísticas simétrico -->
        <div class="versus-stats-block">
          <div class="versus-stat-row">
            <span class="versus-stat-label">Calidad:</span>
            <span class="versus-stat-val ${v1A > v1B ? 'is-better' : ''}">${v1A} ${v1A > v1B ? '<span class="stat-arrow">▲</span>' : ''}</span>
          </div>
          <div class="versus-stat-row">
            <span class="versus-stat-label">Cuerpo:</span>
            <span class="versus-stat-val ${v2A > v2B ? 'is-better' : ''}">${v2A} ${v2A > v2B ? '<span class="stat-arrow">▲</span>' : ''}</span>
          </div>
          <div class="versus-stat-row">
            <span class="versus-stat-label">Sexo:</span>
            <span class="versus-stat-val ${v3A > v3B ? 'is-better' : ''}">${v3A} ${v3A > v3B ? '<span class="stat-arrow">▲</span>' : ''}</span>
          </div>
          <div class="versus-stat-row">
            <span class="versus-stat-label">Tipo de cuerpo:</span>
            <span class="versus-stat-val">${cleanVersusText(pA.cuerpo)}</span>
          </div>
          <div class="versus-stat-row">
            <span class="versus-stat-label">Color del cabello:</span>
            <span class="versus-stat-val">${cleanVersusText(pA.cabello)}</span>
          </div>
        </div>
      </div>

      <!-- Divisor central VS -->
      <div class="versus-center-divider">
        <div class="versus-badge-mid">VS</div>
        <div class="versus-diff-card">
          <div style="color:var(--text-3); font-size:10.5px; text-transform:uppercase; letter-spacing:0.04em;">Diferencia</div>
          <div class="versus-diff-val ${aWins ? 'winner-a' : (bWins ? 'winner-b' : '')}">
            ${isEmpate ? '0.00 pts' : `${aWins ? '◀ ' : ''}${Math.abs(totalA - totalB).toFixed(2)} pts${bWins ? ' ▶' : ''}`}
          </div>
        </div>
      </div>

      <!-- Tarjeta Personaje B -->
      <div class="versus-char-card ${bWins ? 'is-winner' : ''}">
        <!-- Slot de estado superior reservado (alineación simétrica) -->
        <div class="versus-status-slot">
          ${bWins ? '<span class="versus-winner-pill"><i class="fa-solid fa-trophy"></i> Victoria</span>' : (isEmpate ? '<span class="versus-empate-pill">Empate</span>' : '<span class="versus-rival-pill">Rival</span>')}
        </div>

        <!-- Avatar con corona flotante si es ganador -->
        <div class="versus-avatar-wrap">
          ${bWins ? '<span class="versus-crown-floating" title="Campeón del Duelo"><i class="fa-solid fa-crown"></i></span>' : ''}
          <img src="${pB.imagen_url || '/imagenes/retratos/' + (pB.imagen || 'default.png')}" class="versus-avatar" alt="${pB.nombre}" onerror="this.src='/imagenes/retratos/default.png';">
        </div>

        <div class="versus-card-name">${cleanVersusText(pB.nombre)}</div>
        <div class="versus-card-game"><i class="fa-solid fa-gamepad"></i> ${cleanVersusText(pB.juego_nombre || 'Sin juego')}</div>
        <div style="margin-bottom:12px;">
          ${getPuestoBadge(totalB, pB.puesto)}
        </div>

        <!-- Bloque de estadísticas simétrico -->
        <div class="versus-stats-block">
          <div class="versus-stat-row">
            <span class="versus-stat-label">Calidad:</span>
            <span class="versus-stat-val ${v1B > v1A ? 'is-better' : ''}">${v1B} ${v1B > v1A ? '<span class="stat-arrow">▲</span>' : ''}</span>
          </div>
          <div class="versus-stat-row">
            <span class="versus-stat-label">Cuerpo:</span>
            <span class="versus-stat-val ${v2B > v2A ? 'is-better' : ''}">${v2B} ${v2B > v2A ? '<span class="stat-arrow">▲</span>' : ''}</span>
          </div>
          <div class="versus-stat-row">
            <span class="versus-stat-label">Sexo:</span>
            <span class="versus-stat-val ${v3B > v3A ? 'is-better' : ''}">${v3B} ${v3B > v3A ? '<span class="stat-arrow">▲</span>' : ''}</span>
          </div>
          <div class="versus-stat-row">
            <span class="versus-stat-label">Tipo de cuerpo:</span>
            <span class="versus-stat-val">${cleanVersusText(pB.cuerpo)}</span>
          </div>
          <div class="versus-stat-row">
            <span class="versus-stat-label">Color del cabello:</span>
            <span class="versus-stat-val">${cleanVersusText(pB.cabello)}</span>
          </div>
        </div>
      </div>
    </div>
  `;
}
window.actualizarComparadorVersus = actualizarComparadorVersus;

// =============================================================================
// 5. Utilidades Lightbox: Copiar Enlace y Descargar Archivo
// =============================================================================
function copiarEnlaceDirecto(url) {
  if (!url) return;
  const fullUrl = url.startsWith('http') ? url : window.location.origin + url;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(fullUrl).then(() => {
      mostrarToast('Enlace copiado al portapapeles', 'success');
    }).catch(() => {
      prompt('Copia el enlace manualmente:', fullUrl);
    });
  } else {
    prompt('Copia el enlace:', fullUrl);
  }
}
window.copiarEnlaceDirecto = copiarEnlaceDirecto;

function descargarArchivoDirecto(url, filename = '') {
  if (!url) return;
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || url.split('/').pop() || 'archivo';
  document.body.appendChild(a);
  a.click();
  a.remove();
  mostrarToast('Iniciando descarga del archivo...', 'info');
}
window.descargarArchivoDirecto = descargarArchivoDirecto;

// =============================================================================
// 6. Modal Global de Confirmación Estilizado (Reemplazo moderno de confirm())
// =============================================================================
window.mostrarModalConfirmacion = function(opciones = {}) {
  return new Promise((resolve) => {
    const modal = document.getElementById('modal-confirmacion-global');
    if (!modal) {
      resolve(window.confirm(opciones.mensaje || opciones.subtitulo || '¿Estás seguro de continuar?'));
      return;
    }

    const {
      titulo = 'Confirmar Acción',
      subtitulo = '¿Estás seguro?',
      mensaje = 'Esta acción no se puede deshacer.',
      textoAceptar = 'Aceptar',
      textoCancelar = 'Cancelar',
      tipo = 'danger', // 'danger' | 'warning' | 'info'
      icono = 'fa-trash-can'
    } = opciones;

    const box = modal.querySelector('.confirm-dialog-box');
    const hdrText = document.getElementById('confirm-dialog-hdr-text');
    const hdrIcon = document.getElementById('confirm-dialog-hdr-icon');
    const subEl = document.getElementById('confirm-dialog-title');
    const descEl = document.getElementById('confirm-dialog-desc');
    const bodyIcon = document.getElementById('confirm-dialog-icon');
    const btnOkText = document.getElementById('confirm-dialog-btn-text');
    const btnOkIcon = document.getElementById('confirm-dialog-btn-icon');
    const btnOk = document.getElementById('confirm-dialog-btn-ok');
    const btnCancel = document.getElementById('confirm-dialog-btn-cancel');
    const btnClose = document.getElementById('confirm-dialog-close-btn');

    if (hdrText) hdrText.textContent = titulo;
    if (subEl) subEl.textContent = subtitulo;
    if (descEl) descEl.textContent = mensaje;
    if (btnOkText) btnOkText.textContent = textoAceptar;
    if (btnCancel) btnCancel.textContent = textoCancelar;

    if (bodyIcon) bodyIcon.className = `fa-solid ${icono}`;
    if (btnOkIcon) btnOkIcon.className = `fa-solid ${icono}`;
    if (hdrIcon) {
      hdrIcon.className = tipo === 'danger' 
        ? 'fa-solid fa-triangle-exclamation' 
        : (tipo === 'warning' ? 'fa-solid fa-circle-exclamation' : 'fa-solid fa-circle-info');
    }

    if (box) {
      box.classList.remove('confirm-type-danger', 'confirm-type-warning', 'confirm-type-info');
      box.classList.add(`confirm-type-${tipo}`);
    }

    function cleanup(resultado) {
      modal.classList.remove('open');
      modal.removeEventListener('click', onOverlayClick);
      document.removeEventListener('keydown', onKeyDown);
      btnOk?.removeEventListener('click', onOk);
      btnCancel?.removeEventListener('click', onCancel);
      btnClose?.removeEventListener('click', onCancel);
      resolve(resultado);
    }

    function onOk(e) {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      cleanup(true);
    }

    function onCancel(e) {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      cleanup(false);
    }

    function onOverlayClick(e) {
      if (e.target === modal) {
        cleanup(false);
      }
    }

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        cleanup(false);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        cleanup(true);
      }
    }

    btnOk?.addEventListener('click', onOk);
    btnCancel?.addEventListener('click', onCancel);
    btnClose?.addEventListener('click', onCancel);
    modal.addEventListener('click', onOverlayClick);
    document.addEventListener('keydown', onKeyDown);

    modal.classList.add('open');
    setTimeout(() => btnOk?.focus(), 50);
  });
};


