// Пиксельные клипы. Рисуем один раз при загрузке, в игре меняем только кадр атласа.
GS.FxArt = (() => {
  const tau = 2 * Math.PI, white = '#ffffff', ice = '#94faff', lemon = '#fff297';
  const unit = n => GS.util.clamp(n, 0, 1);
  const out = t => t * (2 - t);
  const polar = (x, y, a, r) => [x + Math.cos(a) * r, y + Math.sin(a) * r];
  const clips = {};
  function clip(name, w, h, count, fps, paint) {
    clips[name] = { w, h, count, fps, paint };
  }
  function star(p, x, y, r, color) {
    if (r < 0.6) return;
    const dx = Math.round(r * .75), dy = Math.round(r);
    p.line(x - dx, y, x + dx, y, color).line(x, y - dy, x, y + dy, color);
    if (r > 3) p.rect(Math.round(x) - 1, Math.round(y) - 1, 3, 3, white);
    p.px(Math.round(x), Math.round(y), white);
  }
  // Неровный венец со светлым центром. Рисунок каждого луча стабилен между кадрами.
  function flare(p, x, y, r, color, rays = 9) {
    if (r <= 0) return;
    const pts = [];
    for (let i = 0; i < rays; ++i) {
      const a = i * tau / rays - 1.75;
      pts.push(polar(x, y, a, r * (.82 + .18 * Math.sin(i * 5 + 2))),
        polar(x, y, a + 2.8 / rays, .35 * r));
    }
    p.poly(pts, color);
  }
  // Огненный шар раскрывается в клубы с раскалённым краем. Середина быстро освобождается.
  clip('blast', 88, 88, 15, 25, (p, t, i) => {
    const x = 44, y = 44;
    if (i < 5) {
      const r = [8, 24, 31, 34, 36][i];
      flare(p, x, y, r, ['#ffe87b', '#ff8039', '#ff6b35', '#ff532d', '#a8343a'][i], 11);
      flare(p, x, y, r * .8, i < 3 ? white : lemon, 11);
    }
    if (i >= 1 && i <= 7) {
      const r = 11 + 26 * out((i - 1) / 6);
      p.ring(x, y, r - (i < 4 ? 2 : 1), r, i < 4 ? '#fff7b5' : '#ffa94c');
      if (i > 4) {
        for (let j = 0; j < 8; j++) {
          const [sx, sy] = polar(x, y, j * tau / 8 + .35, r);
          p.circle(sx, sy, 3 * (i - 4), null);
        }
      }
    }
    for (let j = 0; j < 9; j++) {
      const a = j * tau / 9 + .09 * Math.sin(4 * j);
      const u = unit((i - 1 - (j % 3)) / (10 + j % 3));
      const r = (8 + j % 5) * Math.sin(Math.PI * Math.pow(u, .7));
      if (r < .55) continue;
      const [cx, cy] = polar(x, y - u * u * 13, a, (14 + j % 4 * 3) * out(u));
      const hot = u < .47;
      p.circle(cx, cy, r + 1, hot ? '#ae2839' : '#36213f');
      p.circle(cx, cy - 1, r, hot ? '#ff6327' : '#604261');
      p.circle(cx - 1, cy - r * .32, r * .76, hot ? '#ffb52e' : '#916079');
      p.circle(cx - 2, cy - r * .48, r * .47, hot ? '#fff298' : '#b77b80');
      if (!hot && u < .75) p.circle(cx, cy + r * .36, r * (.75 - u) * 2, '#ff782f');
    }
    if (i < 7) {
      p.circle(x, y, [4, 12, 16, 15, 12, 8, 4][i], i < 4 ? '#fffbd5' : '#ffc33d');
      flare(p, x, y, [8, 23, 24, 21, 17, 12, 6][i], white, 8);
    }
    for (let j = 0; j < 14; j++) {
      const a = j * 2.4, u = unit((i - j % 3) / (10 + j % 5));
      if (u <= 0 || u >= 1) continue;
      const d = (26 + j % 6 * 3) * out(u);
      const dy = (u * u - u) * 24;
      const [sx, sy] = polar(x, y + dy, a, d);
      const col = u < .5 ? lemon : '#ff9134';
      p.line(...polar(x, y + dy, a, d - (1 - u) * 8), sx, sy, col);
      p.rect(sx, sy, u < .7 ? 2 : 1, 2, u < .4 ? white : col);
    }
  });

  // Хрючево и сыр — вязкие брызги с белым бликом, дуги капель зависят от массы.
  function splat(name, dark, mid, light) {
    clip(name, 72, 64, 12, 24, (p, t, i) => {
      const x = 36, y = 32;
      if (i < 4) {
        const r = [9, 20, 24, 21][i];
        flare(p, x, y, r, dark, 8);
        flare(p, x, y, r * .83, light, 8);
        p.circle(x, y, r * .43, i < 2 ? white : mid);
      }
      for (let j = 0; j < 12; ++j) {
        const a = j * tau / 12 + .45, u = unit(t * (1 + j % 4 * .09));
        const cheese = name === 'cheese';
        const [cx, cy] = cheese
          ? [x + (j % 2 ? 1 : -1) * (10 + (j * 9) % 22) * out(u),
             y - (54 + j % 5 * 11) * u + 81 * u * u]
          : polar(x, y - 34 * u + 50 * u * u, a, out(u) * (18 + j % 5 * 3));
        const r = (j % 3 + 2.4) * Math.sqrt(1 - u);
        if (r < .6) continue;
        if (cheese && i > 0) {
          // Под весом капли нить провисает, затем рвётся со стороны центра.
          const cut = unit((u - .34 - (j % 3) * .06) * 2.9);
          const start = x + (cx - x) * cut;
          const sag = 7 * (1 - cut);
          const sy = y + (cy - y) * cut + sag;
          const mx = (cx + start) / 2, my = (cy + sy) / 2 + sag;
          p.line(start, sy + 1, mx, my + 1, dark).line(mx, my + 1, cx, cy + 1, dark);
          p.line(start, sy, mx, my, mid).line(mx, my, cx, cy, light);
          if (j % 3 === 0) p.circle(mx, my + sag * .34, sag * .28, mid);
        }
        p.circle(cx, cy, r + .9, dark).circle(cx, cy - .5, r, mid)
          .circle(cx - .5, cy - r * .5, r * .58, light).px(cx - .6, cy - r * .62, white);
        if (!cheese && j % 2 && i < 7) p.circle(x + (cx - x) * .68, y + (cy - y) * .68, r * .54, light);
      }
    });
  }
  splat('splash', '#a7246b', '#f3579e', '#ffb4db');
  splat('cheese', '#b55416', '#ffb322', '#fff289');

  clip('error', 80, 56, 10, 25, (p, t, i) => {
    const rnd = GS.util.rng(78);
    for (let j = 0; j < 23; ++j) {
      const side = j % 2 ? 1 : -1;
      const u = unit(t * (1 + rnd() * .5));
      const x = 40 + side * (rnd() * 9 + out(u) * (7 + rnd() * 20));
      const y = 28 + (rnd() - .5) * (21 + u * 25);
      const w = Math.round((1 - u) * (rnd() * 15 + 3));
      const col = ['#8050e8', ice, '#bcff69', white][j % 4];
      if (!w) continue;
      p.rect(x - w / 2, y, w, 1 + j % 3, col);
      if (j % 4 === 1) p.rect(x - w / 2 + side * 4, y + 3, w, 1, '#ff4ab8');
    }
    if (i < 5) {
      const w = [16, 28, 36, 24, 11][i];
      p.rect(40 - w, 27, w * 2, i < 2 ? 3 : 1, white);
      star(p, 40, 27, 8 - i, ice);
    }
  });

  function confetti(name, colors) {
    clip(name, 80, 80, 15, 24, (p, t, i) => {
      if (i < 4) {
        flare(p, 40, 40, [9, 23, 27, 19][i], colors[1], 7);
        flare(p, 40, 40, [7, 18, 19, 13][i], white, 7);
      }
      for (let j = 0; j < 8; ++j) {
        const u = unit(t * (1 + .07 * (j % 4)));
        if (!u || u >= 1) continue;
        const a = j * 2.4, c = colors[j % 3];
        const x = Math.round(40 + Math.cos(a) * (22 + j % 4 * 4) * out(u) + 2 * Math.sin(a + 9 * u));
        const y = Math.round(40 + Math.sin(a) * 15 * out(u) - 65 * u + 60 * u * u);
        const s = Math.round(Math.cos(a + 8 * u) * 2);
        if (u > .74) { star(p, x, y, (1 - u) * 10, c); continue; }
        if (name === 'notes') {
          p.ellipse(x - 1, y + 2, 2.6, 2, c).line(x + 1, y + 2, x + 1, y - 4, c)
            .line(x + 1, y - 4, x + 4, y - 3 + s, c).px(x - 2, y + 1, white);
        } else if (name === 'pages') {
          p.poly([[x - 3, y - 4], [x + 3, y - 4 + s], [x + 2, y + 4], [x - 4, y + 3 - s]], c)
            .line(x - 2, y - 2, x + 1, y - 2 + s, '#a6553a').line(x - 2, y, x, y + s, '#a6553a');
        } else {
          p.ellipse(x, y, 1.7 + Math.abs(s), 4, c).line(x + s, y - 3, x - s, y + 5, white);
          p.px(x - 2, y + 1, null).px(x + 1, y - 2, null);
        }
      }
    });
  }
  confetti('pages', ['#ffe898', '#ffba41', '#fffce1']);
  confetti('notes', ['#fd6bd4', '#98eeff', '#c4a0ff']);
  confetti('feathers', ['#fff8cb', '#ff934d', '#e3dcff']);

  // Удар справа. Для левого края отражаем весь клип, включая трещины и осколки.
  clip('shatter', 104, 112, 14, 28, (p, t, i) => {
    const x = 52, y = 56;
    if (i <= 2) {
      const r = 21 + i;
      p.ellipse(x, y, r, 30, '#fcf2ff').ellipse(x, y, r - 2, 28, '#b783ff60');
      for (const [dx, dy] of [[-12, -22], [-19, 7], [5, 28]]) {
        const mx = x + 11, my = y + dy * .4;
        p.line(x + r, y, mx, my, white).line(mx, my, mx - 5, my + 2, white)
          .line(mx - 5, my + 2, x + dx, y + dy, white);
      }
    }
    if (i < 6) star(p, x + 21, y, [6, 13, 16, 13, 8, 3][i], ice);
    for (let j = 0; j < 17 && i >= 3; j++) {
      const a = j * tau / 17, u = unit((i - 3) / (8 + j % 4));
      const d = out(u) * (12 + j % 5 * 3);
      const sx = x + Math.cos(a) * (20 + d) - u * 6;
      const sy = y + Math.sin(a) * (29 + d * .72) + 21 * u * u - 11 * u;
      const b = a + (j % 2 ? 6 : -5) * u;
      const size = (5 + j % 4) * (1 - u);
      if (size < .6) continue;
      const A = polar(sx, sy, b - 1.55, size), B = polar(sx, sy, b + 1.55, size);
      p.poly([A, B, polar(sx, sy, b + 2.95, size * 1.35)], ['#c395ff', '#8e65ee', ice][j % 3]);
      p.line(...A, ...B, white);
      if (j % 3 === 1) star(p, sx + 3, sy, size * .5, ice);
    }
  });
  // Приземление и торможение — след у поверхности, без вспышки на лице.
  clip('skid', 48, 24, 8, 30, (p, t, i) => {
    for (let j = 0; j < 5; j++) {
      const u = unit((i - j % 3) / (6 - j % 2));
      if (!u || u >= 1) continue;
      const x = 23 - out(u) * (7 + j * 3), y = 11 - u * (1 + j * 1.7);
      const r = (1 - u) * (5 - j * .45);
      p.circle(x, y, r + .6, '#73699f').circle(x, y - .8, r, '#d3ceef');
      if (j % 2) p.line(x + 2, y, x + 2 + r * 2, y, '#fff3d4');
    }
    if (i < 4) p.rect(22 - i * 5, 11, 6 + i * 2, 1, lemon);
  });

  const key = 'fx/sequence';
  function generate(scene) {
    if (scene.textures.exists(key)) return;
    const atlas = document.createElement('canvas');
    atlas.width = atlas.height = 1024;
    const ctx = atlas.getContext('2d'), frames = [];
    let x = 0, y = 0, row = 0;
    for (const [name, def] of Object.entries(clips)) {
      const { w, h, count, paint } = def;
      for (let i = 0; i < count; ++i) {
        if (x + w > atlas.width) { x = 0; y += row; row = 0; }
        if (y + h > atlas.height) throw new RangeError('FX atlas overflow');
        const p = new GS.Pix(w, h);
        paint(p, i / count, i);
        ctx.drawImage(p.toCanvas(), x, y);
        frames.push([name + i, 0, x, y, w, h]);
        x += w;
        row = Math.max(row, h);
      }
    }
    const texture = scene.textures.addCanvas(key, atlas);
    for (const frame of frames) texture.add(...frame);
  }
  return { key, clips, generate };
})();
