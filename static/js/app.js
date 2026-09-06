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
        <video src="${url}" autoplay loop muted playsinline></video>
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
