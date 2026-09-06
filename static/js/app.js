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

// Lightbox genérico reutilizado por la galería
function openLightbox(url, type) {
  const box = document.getElementById('lightbox');
  const holder = document.getElementById('lightbox-media');
  if (!box || !holder) return;
  if (type === 'video') {
    holder.innerHTML = `
      <div class="lightbox-video-wrapper">
        <video src="${url}" autoplay loop muted playsinline controls></video>
        <button class="lightbox-fs-btn" type="button" title="Pantalla completa" aria-label="Pantalla completa" onclick="toggleFullscreenVideo(this)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>
          </svg>
        </button>
      </div>
    `;
  } else {
    holder.innerHTML = `<img src="${url}" alt="">`;
  }
  box.classList.add('open');
}

function toggleFullscreenVideo(btn) {
  const box = document.getElementById('lightbox');
  const wrap = btn ? btn.closest('.lightbox-video-wrapper') : null;
  const vid = wrap ? wrap.querySelector('video') : null;
  const target = wrap || vid;
  if (!target) return;
  const isFs = (document.fullscreenElement || document.webkitFullscreenElement || (box && box.classList.contains('video-fullscreen-active')));
  if (isFs) {
    if (box) box.classList.remove('video-fullscreen-active');
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    }
  } else {
    if (box) box.classList.add('video-fullscreen-active');
    if (target.requestFullscreen) {
      target.requestFullscreen().catch(() => {});
    } else if (target.webkitRequestFullscreen) {
      target.webkitRequestFullscreen();
    }
  }
}
window.toggleFullscreenVideo = toggleFullscreenVideo;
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
  box.classList.remove('open', 'has-sidebar', 'video-fullscreen-active');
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
