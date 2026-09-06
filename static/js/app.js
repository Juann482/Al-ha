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
  holder.innerHTML = type === 'video'
    ? `<video src="${url}" controls autoplay></video>`
    : `<img src="${url}" alt="">`;
  box.classList.add('open');
}
function closeLightbox(e) {
  if (e && e.target.closest('#lightbox-media')) return;
  const box = document.getElementById('lightbox');
  const holder = document.getElementById('lightbox-media');
  box.classList.remove('open');
  holder.innerHTML = '';
}
