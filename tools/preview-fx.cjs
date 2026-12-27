// Превью прямо из генератора кадров игры. Запуск из корня: node tools/preview-fx.cjs
// Для упаковки RGB-кадров в GIF нужен ImageMagick.
const { spawnSync } = require('node:child_process');
global.window = global;
for (const name of ['core', 'art/pixel', 'art/font', 'art/fx']) require('../js/' + name);
const { Pix, Font, FxArt } = GS;
const W = 448, H = 428;
const bg = new Pix(W, H).rect(0, 0, W, H, '#0b0821');
const rng = GS.util.rng(27);
const items = [
  ['blast', 'ВЗРЫВ'], ['shatter', 'ЩИТ'], ['error', 'ЦИФРОВОЙ СБОЙ'],
  ['splash', 'ХРЮЧЕВО'], ['cheese', 'СЫРНЫЙ СЛАЙМ'], ['feathers', 'ПЕРЬЯ'],
  ['notes', 'СТУДИЯ SUNO'], ['pages', 'СОБОР'], ['skid', 'ТОРМОЖЕНИЕ'],
];
Font.draw(bg, 'ГЕННАДИЧ И САНЯРА', 13, 11, '#b4ff5a', {scale: 2});
Font.draw(bg, 'АНИМАЦИИ И ЭФФЕКТЫ', W - 13, 16, '#bbb0ef', {align:'right'});
for (let i = 0; i < items.length; i++) {
  const x = 10 + (i % 3) * 144, y = 36 + Math.floor(i / 3) * 129;
  bg.rect(x, y, 140, 125, '#181239');
  for (let k = 0; k < 40; k++) bg.px(x + rng() * 140, y + rng() * 106, '#413668');
  bg.rect(x + 1, y + 106, 138, 1, '#31255e');
  Font.draw(bg, items[i][1], x + 70, y + 112, '#e3dcff', {align:'center'});
}
const frames = [];
const offsets = [10, 11, 6, 19, 16, 23, 18, 19, 8];
for (let f = 0; f < 40; f++) {
  const frame = new Pix(W, H);
  frame.d = bg.d.slice();
  items.forEach(([name], i) => {
    const {w,h,count,paint} = FxArt.clips[name];
    const x = 80 + (i % 3) * 144, y = 86 + Math.floor(i / 3) * 129;
    const q = (f + offsets[i]) % 40;
    const index = Math.floor(q / 40 * (count + 2));
    if (index >= count) return;
    const fx = new Pix(w,h);
    paint(fx, index / count, index);
    if (name === 'skid') {
      for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
        const color = fx.get(dx, dy);
        if (!color) continue;
        frame.rect(x + (dx - 24) * 2, y + (dy - 10) * 2, 2, 2, color);
        frame.rect(x + (23 - dx) * 2, y + (dy - 10) * 2, 2, 2, color);
      }
    } else frame.stamp(fx, x - w / 2, y - h / 2);
  });
  const rgb = Buffer.alloc(W * H * 3);
  frame.d.forEach((v, j) => {
    const [r,g,b,a] = Pix.rgba(v);
    const base = Pix.rgba(bg.d[j]);
    rgb[j * 3] = base[0] + (r - base[0]) * a / 255;
    rgb[j * 3 + 1] = base[1] + (g - base[1]) * a / 255;
    rgb[j * 3 + 2] = base[2] + (b - base[2]) * a / 255;
  });
  frames.push(rgb);
}
const result = spawnSync('magick', ['-size', W + 'x' + H, '-depth','8', '-delay','5','rgb:-',
  '-sample','200%','-loop','0','-layers','Optimize','snaps/fx.gif'], {input: Buffer.concat(frames)});
if (result.status !== 0) throw result.error || Error(result.stderr.toString());
console.log('snaps/fx.gif');
