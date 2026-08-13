/* DriveSight demo viewer — BEV + projected camera rendering of an exported clip. */
(() => {
  const CLIP = window.DRIVESIGHT_CLIP;
  if (!CLIP) { document.getElementById('statline').textContent = 'clip.js failed to load.'; return; }

  const INK = '#0000f2', DEEP = '#0029de', ACID = '#edff45', WHITE = '#fff';
  const CLS_COLORS = ['#0000f2', '#e91e8c', '#00993d'];
  const CLS_HEIGHTS = [1.6, 1.75, 1.7];

  const bev = document.getElementById('bev');
  const cam = document.getElementById('cam');
  const strip = document.getElementById('strip');
  const B = 640, CW = CLIP.camera.w, CH = CLIP.camera.h;

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const setup = (c, w, h) => {
    c.width = w * dpr; c.height = h * dpr;
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  };
  const bctx = setup(bev, B, B);
  const cctx = setup(cam, CW, CH);
  const sctx = setup(strip, B, 70);

  const range = CLIP.range;
  const scale = (B / 2 - 12) / range;
  const toScreen = (x, y) => [B / 2 - y * scale, B / 2 - x * scale]; // x fwd = up, y left = left

  // ---- camera model (mirrors drivesight.geometry.make_camera) ----
  const { pos, yaw, pitch, fx, fy, cx, cy } = CLIP.camera;
  const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const fwd = [cyw * cp, syw * cp, -sp];
  const right = [syw, -cyw, 0];
  const down = [
    fwd[1] * right[2] - fwd[2] * right[1],
    fwd[2] * right[0] - fwd[0] * right[2],
    fwd[0] * right[1] - fwd[1] * right[0],
  ];
  function project(p) {
    const d = [p[0] - pos[0], p[1] - pos[1], p[2] - pos[2]];
    const X = right[0] * d[0] + right[1] * d[1] + right[2] * d[2];
    const Y = down[0] * d[0] + down[1] * d[1] + down[2] * d[2];
    const Z = fwd[0] * d[0] + fwd[1] * d[1] + fwd[2] * d[2];
    if (Z <= 0.3) return null;
    return [fx * X / Z + cx, fy * Y / Z + cy, Z];
  }

  const bevCorners = (x, y, l, w, yaw) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), dx = l / 2, dy = w / 2;
    return [[dx, dy], [-dx, dy], [-dx, -dy], [dx, -dy]]
      .map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
  };

  // ---- BEV drawing ----
  function drawBevBox(x, y, l, w, yawB, style) {
    const corners = bevCorners(x, y, l, w, yawB).map(([px, py]) => toScreen(px, py));
    bctx.beginPath();
    corners.forEach(([sx, sy], i) => (i ? bctx.lineTo(sx, sy) : bctx.moveTo(sx, sy)));
    bctx.closePath();
    bctx.setLineDash(style.dash || []);
    bctx.strokeStyle = style.color;
    bctx.lineWidth = style.width || 1.6;
    bctx.stroke();
    bctx.setLineDash([]);
    if (style.heading) { // tick from center to mid-front edge
      const [fx1, fy1] = corners[0], [fx2, fy2] = corners[3];
      const [cx1, cy1] = toScreen(x, y);
      bctx.beginPath();
      bctx.moveTo(cx1, cy1);
      bctx.lineTo((fx1 + fx2) / 2, (fy1 + fy2) / 2);
      bctx.strokeStyle = style.color;
      bctx.lineWidth = 1;
      bctx.stroke();
    }
  }

  function drawBev(frame, opts) {
    bctx.fillStyle = WHITE;
    bctx.fillRect(0, 0, B, B);
    // range rings every 10 m + faint crosshair
    bctx.strokeStyle = 'rgba(0,41,222,.10)';
    bctx.lineWidth = 1;
    for (let r = 10; r <= range; r += 10) {
      bctx.beginPath();
      bctx.arc(B / 2, B / 2, r * scale, 0, Math.PI * 2);
      bctx.stroke();
    }
    bctx.beginPath();
    bctx.moveTo(B / 2, 8); bctx.lineTo(B / 2, B - 8);
    bctx.moveTo(8, B / 2); bctx.lineTo(B - 8, B / 2);
    bctx.stroke();

    if (opts.pts) {
      bctx.fillStyle = 'rgba(0,0,242,.42)';
      for (const p of frame.pts) {
        const [sx, sy] = toScreen(p[0], p[1]);
        bctx.fillRect(sx - 0.8, sy - 0.8, 1.6, 1.6);
      }
    }
    if (opts.gt) for (const g of frame.gt) {
      drawBevBox(g[0], g[1], g[3], g[4], g[6], { color: DEEP, dash: [5, 4], width: 1.3 });
    }
    if (opts.pred) for (const d of frame.pred) {
      drawBevBox(d[0], d[1], d[2], d[3], d[4], { color: CLS_COLORS[d[6]], width: 2, heading: true });
      const [sx, sy] = toScreen(d[0], d[1]);
      bctx.font = '10px "Courier Prime", monospace';
      bctx.fillStyle = CLS_COLORS[d[6]];
      bctx.fillText(d[5].toFixed(2), sx + 6, sy - 6);
    }
    // ego marker
    const ego = bevCorners(0, 0, 4.4, 1.9, 0).map(([px, py]) => toScreen(px, py));
    bctx.beginPath();
    ego.forEach(([sx, sy], i) => (i ? bctx.lineTo(sx, sy) : bctx.moveTo(sx, sy)));
    bctx.closePath();
    bctx.fillStyle = ACID; bctx.fill();
    bctx.strokeStyle = INK; bctx.lineWidth = 1.5; bctx.stroke();
  }

  // ---- camera drawing ----
  function drawCamBox(box3d, color, dash) {
    const [x, y, z, l, w, h, yawB] = box3d;
    const base = bevCorners(x, y, l, w, yawB);
    const corners = [
      ...base.map(([bx, by]) => [bx, by, z - h / 2]),
      ...base.map(([bx, by]) => [bx, by, z + h / 2]),
    ].map(project);
    const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4],
                   [0, 4], [1, 5], [2, 6], [3, 7]];
    cctx.strokeStyle = color;
    cctx.setLineDash(dash || []);
    cctx.lineWidth = 1.4;
    for (const [a, b] of edges) {
      if (!corners[a] || !corners[b]) continue;
      cctx.beginPath();
      cctx.moveTo(corners[a][0], corners[a][1]);
      cctx.lineTo(corners[b][0], corners[b][1]);
      cctx.stroke();
    }
    cctx.setLineDash([]);
  }

  function drawCam(frame, opts) {
    cctx.fillStyle = '#fbfbfd';
    cctx.fillRect(0, 0, CW, CH);
    const horizon = project([1000, 0, pos[2]]);
    if (horizon) {
      cctx.strokeStyle = 'rgba(0,41,222,.18)';
      cctx.lineWidth = 1;
      cctx.beginPath();
      cctx.moveTo(0, horizon[1]); cctx.lineTo(CW, horizon[1]);
      cctx.stroke();
    }
    if (opts.pts) {
      for (const p of frame.pts) {
        const pr = project(p);
        if (!pr || pr[0] < 0 || pr[0] > CW || pr[1] < 0 || pr[1] > CH) continue;
        const size = Math.min(3, 26 / pr[2]);
        cctx.fillStyle = `rgba(0,0,242,${Math.min(0.75, 14 / pr[2])})`;
        cctx.fillRect(pr[0] - size / 2, pr[1] - size / 2, size, size);
      }
    }
    if (opts.gt) for (const g of frame.gt) drawCamBox(g.slice(0, 7), DEEP, [4, 4]);
    if (opts.pred) for (const d of frame.pred) {
      const h = CLS_HEIGHTS[d[6]];
      drawCamBox([d[0], d[1], h / 2, d[2], d[3], h, d[4]], CLS_COLORS[d[6]]);
    }
  }

  // ---- detection strip ----
  function drawStrip(frame) {
    sctx.fillStyle = WHITE;
    sctx.fillRect(0, 0, B, 70);
    const dets = [...frame.pred].sort((a, b) => b[5] - a[5]);
    const bw = 22, gap = 6;
    dets.slice(0, Math.floor(B / (bw + gap))).forEach((d, i) => {
      const h = 8 + d[5] * 44;
      sctx.fillStyle = CLS_COLORS[d[6]];
      sctx.fillRect(10 + i * (bw + gap), 62 - h, bw, h);
      sctx.font = '9px "Courier Prime", monospace';
      sctx.fillStyle = INK;
      sctx.fillText(d[5].toFixed(2), 9 + i * (bw + gap), 68);
    });
    document.getElementById('det-count').textContent = `${frame.pred.length} boxes`;
  }

  // ---- playback ----
  const frames = CLIP.frames;
  const scrub = document.getElementById('scrub');
  const playBtn = document.getElementById('play');
  scrub.max = frames.length - 1;
  let idx = 0, playing = true, lastStep = 0;

  const opts = () => ({
    gt: document.getElementById('show-gt').checked,
    pred: document.getElementById('show-pred').checked,
    pts: document.getElementById('show-pts').checked,
  });

  function render() {
    const f = frames[idx], o = opts();
    drawBev(f, o);
    drawCam(f, o);
    drawStrip(f);
    document.getElementById('frame-label').textContent =
      `frame ${String(idx + 1).padStart(2, '0')}/${frames.length}`;
    scrub.value = idx;
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (playing && now - lastStep > CLIP.dt * 1000) {
      idx = (idx + 1) % frames.length;
      lastStep = now;
      render();
    }
  }

  playBtn.addEventListener('click', () => {
    playing = !playing;
    playBtn.textContent = playing ? 'Pause' : 'Play';
  });
  scrub.addEventListener('input', () => {
    playing = false;
    playBtn.textContent = 'Play';
    idx = +scrub.value;
    render();
  });
  ['show-gt', 'show-pred', 'show-pts'].forEach((id) =>
    document.getElementById(id).addEventListener('change', render));

  document.getElementById('bev-meta').textContent = `±${range} m · rings 10 m`;
  const avgDets = (frames.reduce((s, f) => s + f.pred.length, 0) / frames.length).toFixed(1);
  const avgGt = (frames.reduce((s, f) => s + f.gt.length, 0) / frames.length).toFixed(1);
  document.getElementById('statline').textContent =
    `Clip: ${frames.length} frames at ${1 / CLIP.dt} Hz · avg ${avgGt} objects/frame, ` +
    `${avgDets} detections/frame · model: 1.9M-param CenterNet-style BEV detector (PyTorch, ` +
    `0.3 m cells, trained on-device via MPS), exported frame by frame.`;

  render();
  requestAnimationFrame(loop);
})();
