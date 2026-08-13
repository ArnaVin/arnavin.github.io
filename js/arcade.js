/* Arcade shell — one canvas, cartridge tabs, shared HUD + per-game high scores.
   Games register via ARCADE.register(id, factory); factory(api) returns
   { reset, update(dt,now), draw(ctx,now), key(name)->bool, tap(), pointer(x,y)?, playing()->bool } */
window.ARCADE = (() => {
  const canvas = document.getElementById('arcade-canvas');
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  const W = 456, H = 360;
  const C = {
    INK: '#0000f2', DEEP: '#0029de', ACID: '#edff45',
    PAPER: '#f5f5f5', WHITE: '#ffffff', BLUE3: '#7b8cff',
    SOFT: 'rgba(0,41,222,.13)', HAIR: 'rgba(0,41,222,.18)',
  };

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const scoreEl = document.getElementById('arc-score');
  const hiEl = document.getElementById('arc-hi');
  const rightEl = document.getElementById('arc-right');
  const titleEl = document.getElementById('arc-title');
  const tabsEl = document.getElementById('arc-tabs');

  const games = [];
  let cur = null, curId = null, hi = 0;

  function overlay(lines) {
    ctx.fillStyle = 'rgba(245,245,245,.82)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = C.INK;
    lines.forEach(([txt, size, dy, bold]) => {
      ctx.font = `${bold ? '700 ' : ''}${size}px "Courier Prime", monospace`;
      ctx.fillText(txt, W / 2, H / 2 + dy);
    });
  }

  function hud(score, right) {
    scoreEl.textContent = score;
    if (score > hi) {
      hi = score;
      try { localStorage.setItem('arc-hi-' + curId, hi); } catch (e) {}
    }
    hiEl.textContent = hi;
    rightEl.textContent = right || '';
  }

  const rr = (x, y, w, h, r) => {
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
    else { ctx.beginPath(); ctx.rect(x, y, w, h); }
  };

  const api = { W, H, C, overlay, hud, rr };

  function register(id, factory) { games.push({ id, factory, inst: null }); }

  function setActive(id) {
    const g = games.find((x) => x.id === id);
    if (!g) return;
    if (!g.inst) g.inst = g.factory(api);
    cur = g.inst; curId = id;
    hi = 0;
    try { hi = +localStorage.getItem('arc-hi-' + id) || 0; } catch (e) {}
    cur.reset();
    titleEl.textContent = 'arnav@arcade — ' + id + '.exe';
    tabsEl.querySelectorAll('button').forEach((b) =>
      b.classList.toggle('active', b.dataset.game === id));
  }

  // --- input ---
  const KEYMAP = {
    arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down',
    arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right',
    ' ': 'action', enter: 'action',
  };
  document.addEventListener('keydown', (e) => {
    if (!cur || !visible) return;
    const n = KEYMAP[e.key.toLowerCase()];
    if (!n) return;
    if (cur.key && cur.key(n)) e.preventDefault();
  });
  canvas.addEventListener('click', () => { if (cur && cur.tap) cur.tap(); });
  canvas.addEventListener('pointermove', (e) => {
    if (!cur || !cur.pointer) return;
    const r = canvas.getBoundingClientRect();
    cur.pointer((e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height));
  });

  let touchStart = null;
  canvas.addEventListener('touchstart', (e) => { touchStart = e.touches[0]; }, { passive: true });
  canvas.addEventListener('touchmove', (e) => {
    if (cur && cur.playing && cur.playing()) e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchend', (e) => {
    if (!touchStart || !cur) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.clientX, dy = t.clientY - touchStart.clientY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 24 && cur.key) {
      cur.key(Math.abs(dx) > Math.abs(dy)
        ? (dx > 0 ? 'right' : 'left')
        : (dy > 0 ? 'down' : 'up'));
    }
    touchStart = null;
  }, { passive: true });

  // --- loop; simulation freezes offscreen ---
  let visible = false, last = 0;
  function onScreen() {
    const r = canvas.getBoundingClientRect();
    return r.bottom > -40 && r.top < window.innerHeight + 40;
  }
  function loop(now) {
    requestAnimationFrame(loop);
    visible = onScreen();
    if (!visible || !cur) { last = now; return; }
    const dt = Math.min(40, now - last || 16.7);
    last = now;
    cur.update(dt, now);
    cur.draw(ctx, now);
  }
  requestAnimationFrame(loop);

  document.addEventListener('DOMContentLoaded', () => {
    games.forEach((g) => {
      const b = document.createElement('button');
      b.dataset.game = g.id;
      b.textContent = g.id + '.exe';
      b.addEventListener('click', () => setActive(g.id));
      tabsEl.appendChild(b);
    });
    if (games[0]) setActive(games[0].id);
  });

  return { register, setActive };
})();
