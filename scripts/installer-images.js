// Génère les images de l'installateur Windows (NSIS) : npx electron scripts/installer-images.js
//  build/installerSidebar.bmp  164×314  (pages d'accueil et de fin, aussi pour la désinstallation)
//  build/installerHeader.bmp   150×57   (bandeau en haut des autres étapes)
// NSIS n'accepte que le format BMP 24 bits : on dessine en HTML/SVG puis on convertit.
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..');
const logo = fs.readFileSync(path.join(ROOT, 'src', 'assets', 'logo.svg'), 'utf8').replace(/width="512" height="512"/, 'width="100%" height="100%"');
const FONT = "'Segoe UI Variable Display', 'Segoe UI', sans-serif"; // guillemets simples : la police est insérée dans un attribut style="…"

const SIDEBAR = `
<div style="width:164px;height:314px;position:relative;overflow:hidden;font-family:${FONT};
  background:radial-gradient(150px 140px at 50% 26%, rgba(124,92,255,.45), transparent 70%), linear-gradient(180deg,#1a2236 0%,#0b0f17 100%)">
  <div style="position:absolute;left:46px;top:42px;width:72px;height:72px;filter:drop-shadow(0 6px 14px rgba(124,92,255,.55))">${logo}</div>
  <div style="position:absolute;top:128px;width:100%;text-align:center;color:#fff;font-size:21px;font-weight:700;letter-spacing:.3px">NovaTerm</div>
  <div style="position:absolute;top:157px;width:100%;text-align:center;color:#9aa8c4;font-size:10.5px;letter-spacing:1.6px">SSH · SFTP · WINDOWS</div>
  <div style="position:absolute;left:34px;right:34px;top:182px;height:2px;border-radius:2px;background:linear-gradient(90deg,#7c5cff,#22d3ee)"></div>
  <svg style="position:absolute;left:0;bottom:0" width="164" height="110" viewBox="0 0 164 110">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7c5cff"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs>
    <path d="M0 110 L164 40 L164 110 Z" fill="url(#g)" opacity=".10"/>
    <path d="M0 110 L164 70 L164 110 Z" fill="url(#g)" opacity=".14"/>
    <text x="16" y="96" fill="#5b6a88" font-family="'Cascadia Code', Consolas, monospace" font-size="11">&gt;_ ssh user@host</text>
  </svg>
</div>`;

// Bandeau de la page de progression : sombre (fond du bandeau NSIS = #0b0f17), logo à droite
const HEADER = `
<div style="width:150px;height:57px;background:linear-gradient(90deg,#0b0f17 0%,#141b2c 100%);display:flex;align-items:center;justify-content:flex-end;padding-right:12px;box-sizing:border-box;position:relative">
  <div style="position:absolute;right:-10px;top:-30px;width:120px;height:120px;background:radial-gradient(circle,rgba(124,92,255,.45),transparent 65%)"></div>
  <div style="width:40px;height:40px;position:relative;filter:drop-shadow(0 4px 10px rgba(124,92,255,.55))">${logo}</div>
</div>`;

// Image Electron (BGRA) → fichier BMP 24 bits (lignes de bas en haut, alignées sur 4 octets)
function toBmp24(img) {
  const { width: w, height: h } = img.getSize();
  const src = img.toBitmap();
  const rowSize = Math.ceil((w * 3) / 4) * 4;
  const data = Buffer.alloc(rowSize * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const s = (y * w + x) * 4, d = (h - 1 - y) * rowSize + x * 3;
      data[d] = src[s]; data[d + 1] = src[s + 1]; data[d + 2] = src[s + 2]; // B, G, R
    }
  }
  const head = Buffer.alloc(54);
  head.write('BM', 0); head.writeUInt32LE(54 + data.length, 2); head.writeUInt32LE(54, 10);
  head.writeUInt32LE(40, 14); head.writeInt32LE(w, 18); head.writeInt32LE(h, 22);
  head.writeUInt16LE(1, 26); head.writeUInt16LE(24, 28); head.writeUInt32LE(data.length, 34);
  head.writeInt32LE(2835, 38); head.writeInt32LE(2835, 42);
  return Buffer.concat([head, data]);
}

async function render(html, w, h, out) {
  const win = new BrowserWindow({ show: false, width: w, height: h, useContentSize: true, frame: false, webPreferences: { offscreen: true } });
  const tmp = path.join(app.getPath('temp'), `novaterm-img-${w}x${h}.html`);
  fs.writeFileSync(tmp, `<!doctype html><html><body style="margin:0;overflow:hidden">${html}</body></html>`);
  await win.loadFile(tmp);
  await new Promise((r) => setTimeout(r, 500));
  let img = await win.webContents.capturePage({ x: 0, y: 0, width: w, height: h });
  if (img.getSize().width !== w) img = img.resize({ width: w, height: h, quality: 'best' });
  fs.writeFileSync(path.join(ROOT, 'build', out), toBmp24(img));
  fs.writeFileSync(path.join(ROOT, 'build', out.replace('.bmp', '.preview.png')), img.toPNG()); // aperçu (non utilisé par l'installateur)
  win.destroy(); fs.rmSync(tmp, { force: true });
  console.log('✔', out, `${w}×${h}`);
}

app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  await render(SIDEBAR, 164, 314, 'installerSidebar.bmp');
  await render(HEADER, 150, 57, 'installerHeader.bmp');
  app.quit();
});
