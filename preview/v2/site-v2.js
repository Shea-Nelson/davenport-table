/* Davenport Table v2 enhancements.
   Runs after hydration. Only sets CSS variables or classes on existing
   elements, and appends its own nodes to <body>. Never edits React text. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');

  // 1. Tilt cards toward the pointer.
  const TILT = '.dt-card, .card-grid > .sheet, .hero .ticket';
  let tilted = null;
  document.addEventListener('pointermove', (e) => {
    if (reduce.matches || !fine.matches) return;
    const el = e.target.closest && e.target.closest(TILT);
    if (tilted && tilted !== el) { tilted.style.removeProperty('--rx'); tilted.style.removeProperty('--ry'); tilted.classList.remove('v2-tilt'); }
    tilted = el;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    el.classList.add('v2-tilt');
    el.style.setProperty('--rx', (-y * 6).toFixed(2) + 'deg');
    el.style.setProperty('--ry', (x * 8).toFixed(2) + 'deg');
    el.style.setProperty('--mx', ((x + 0.5) * 100).toFixed(1) + '%');
    el.style.setProperty('--my', ((y + 0.5) * 100).toFixed(1) + '%');
  }, { passive: true });

  // 2. Hero parallax: the sun, palm and pieces drift with the pointer.
  const hero = document.querySelector('.hero');
  if (hero) hero.addEventListener('pointermove', (e) => {
    if (reduce.matches || !fine.matches) return;
    const r = hero.getBoundingClientRect();
    hero.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    hero.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  }, { passive: true });

  // 3. "Roll for a game" on the shelf pages.
  const start = () => {
    const grid = document.querySelector('.dt-grid');
    if (!grid || document.querySelector('.v2-roll')) return;
    const live = document.createElement('p');
    live.className = 'sr-only v2-live'; live.setAttribute('aria-live', 'polite');
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'v2-roll';
    btn.innerHTML = '<span class="v2-roll__die" aria-hidden="true"></span><span class="v2-roll__txt">Roll for a game</span>';
    btn.setAttribute('aria-label', 'Roll for a game: pick a random game from the list on this page');
    btn.addEventListener('click', () => {
      const cards = [...document.querySelectorAll('.dt-grid > .dt-card')].filter((c) => c.offsetParent !== null);
      if (!cards.length) { live.textContent = 'No games match the current filters.'; return; }
      document.querySelectorAll('.v2-picked').forEach((c) => c.classList.remove('v2-picked'));
      const pick = cards[Math.floor(Math.random() * cards.length)];
      btn.classList.remove('is-rolling'); void btn.offsetWidth; btn.classList.add('is-rolling');
      setTimeout(() => {
        pick.classList.add('v2-picked');
        pick.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'center' });
        const t = pick.querySelector('h2, h3');
        live.textContent = 'Picked ' + (t ? t.textContent : 'a game') + '.';
        const link = pick.querySelector('a');
        if (link) link.focus({ preventScroll: true });
      }, reduce.matches ? 0 : 450);
    });
    document.body.append(btn, live);
  };
  const later = () => setTimeout(start, 900);
  if (document.readyState === 'complete') later(); else addEventListener('load', later);
})();
