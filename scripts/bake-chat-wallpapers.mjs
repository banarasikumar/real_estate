import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_DIR = path.join(ROOT_DIR, 'apps', 'user-app', 'assets', 'wallpapers');

const BASE_TILE_DP = 180;
const SCALES = [
  { suffix: '', scale: 1 },
  { suffix: '@2x', scale: 2 },
  { suffix: '@3x', scale: 3 },
  { suffix: '@4x', scale: 4 },
];
const WEBP_QUALITY = 0.96;

const THEMES = [
  {
    id: 'atelier',
    doodleStroke: '#786552',
    doodleOpacity: 0.16,
  },
  {
    id: 'obsidian',
    doodleStroke: '#e5c185',
    doodleOpacity: 0.16,
  },
  {
    id: 'terracotta',
    doodleStroke: '#9c6248',
    doodleOpacity: 0.16,
  },
  {
    id: 'sage',
    doodleStroke: '#4d6e5c',
    doodleOpacity: 0.16,
  },
];

function buildDoodleTileSvg(stroke, opacity, targetPx) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${targetPx}" height="${targetPx}" viewBox="0 0 ${BASE_TILE_DP} ${BASE_TILE_DP}">
    <g stroke="${stroke}" stroke-opacity="${opacity}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <!-- 1. Modernist Villa Roofline & Window (top-left) -->
      <g transform="translate(22 22) rotate(-7)">
        <path d="M-15 -2 L2 -11 L15 -3" />
        <path d="M-11 -3 V11 H11 V-3" />
        <rect x="-7" y="1" width="6" height="5" rx="1" />
        <path d="M3 11 V2 H8 V11" />
      </g>

      <!-- 2. Vintage Estate Key (top-mid-left) -->
      <g transform="translate(68 18) rotate(24)">
        <circle cx="-8" cy="0" r="4.2" />
        <circle cx="-8" cy="0" r="1.3" />
        <path d="M-3.5 0 H12 M6.5 0 V4 M10 0 V3" />
      </g>

      <!-- 3. Architectural Compass / North-Star Rose (top-mid-right) -->
      <g transform="translate(116 23)">
        <circle cx="0" cy="0" r="10.5" />
        <circle cx="0" cy="0" r="1.8" />
        <path d="M0 -14 V-7 M0 7 V14 M-14 0 H-7 M7 0 H14" />
        <path d="M0 -8 L2.8 0 L0 8 L-2.8 0 Z" />
      </g>

      <!-- 4. Double-Arched Courtyard Colonnade (top-right) -->
      <g transform="translate(158 21) rotate(5)">
        <path d="M-13 10 V-1 C-13 -5.5 -9.5 -8.5 -5.5 -8.5 C-1.5 -8.5 2 -5.5 2 -1 V10" />
        <path d="M2 10 V-1 C2 -5.5 5.5 -8.5 9.5 -8.5 C13.5 -8.5 17 -5.5 17 -1 V10" />
        <path d="M-16 10 H19 M-14 -10 H17" />
      </g>

      <!-- 5. Spiral Staircase (upper-mid row 1) -->
      <g transform="translate(38 61) rotate(-12)">
        <circle cx="0" cy="0" r="10" />
        <circle cx="0" cy="0" r="2" />
        <path d="M0 -10 V-2 M7 -7 L1.5 -1.5 M10 0 H2 M7 7 L1.5 1.5 M0 10 V2 M-7 7 L-1.5 1.5 M-9 0 H-2" />
      </g>

      <!-- 6. Olive / Botanical Leaf Sprig (upper-mid row 2) -->
      <g transform="translate(86 58) rotate(14)">
        <path d="M-11 10 C-4 2 3 -5 12 -10" />
        <path d="M-6 5 C-10 1 -11 -3 -10 -6 C-6 -5 -3 -2 -4 3" />
        <path d="M0 -1 C-4 -6 -3 -10 0 -13 C3 -10 4 -6 1 -1" />
        <path d="M-2 3 C3 2 7 3 10 6 C6 8 2 7 -2 3" />
        <path d="M5 -5 C9 -6 13 -5 15 -2 C11 0 8 -1 5 -5" />
      </g>

      <!-- 7. Floor-Plan Room with Quarter-Circle Door Swing (upper-mid row 3) -->
      <g transform="translate(132 61)">
        <path d="M-11 -9 V10 H11 V-9 H2" />
        <path d="M-11 -9 H-6" />
        <path d="M-6 -9 C-6 -14 -2 -17 2 -17 V-9" />
        <rect x="-5" y="1" width="9" height="4" rx="0.8" />
      </g>

      <!-- 8. Minimal Drafting Sparkles & Courtyard Arch Window (edge-safe accents) -->
      <g transform="translate(166 63)">
        <path d="M0 -6 L1.4 -1.4 L6 0 L1.4 1.4 L0 6 L-1.4 1.4 L-6 0 L-1.4 -1.4 Z" />
      </g>
      <g transform="translate(13 62)">
        <path d="M0 -4 L1 -1 L4 0 L1 1 L0 4 L-1 1 L-4 0 L-1 -1 Z" />
      </g>

      <!-- 9. Skyline Penthouse Spire (lower-mid row 1) -->
      <g transform="translate(21 102)">
        <path d="M-7 13 V-4 L0 -12 L7 -4 V13" />
        <path d="M0 -16 V-12 M-4 0 H4 M-4 5 H4 M-9 13 H9" />
      </g>

      <!-- 10. Lounge Armchair Silhouette (lower-mid row 2) -->
      <g transform="translate(65 101) rotate(-8)">
        <path d="M-10 -6 H10 V3 H-10 Z" />
        <path d="M-13 -1 V6 H13 V-1" />
        <path d="M-9 6 L-10 11 M9 6 L10 11" />
      </g>

      <!-- 11. Arched French Balcony Window (lower-mid row 3) -->
      <g transform="translate(111 101)">
        <path d="M-8 12 V-4 C-8 -9 -4.5 -12 0 -12 C4.5 -12 8 -9 8 -4 V12" />
        <path d="M-10 12 H10 M0 -12 V12 M-8 1 H8 M-10 7 H10 M-5 7 V12 M5 7 V12" />
      </g>

      <!-- 12. Architect Set Square & Pencil Scale (lower-mid row 4) -->
      <g transform="translate(157 103) rotate(14)">
        <path d="M-11 10 L-11 -11 L11 10 Z" />
        <path d="M-7 6 L-7 -3 L2 6 Z" />
        <path d="M-4 10 V8 M0 10 V8 M4 10 V8" />
      </g>

      <!-- 13. Pendant Glass Lantern (bottom row 1) -->
      <g transform="translate(36 146)">
        <path d="M0 -15 V-9 M-4 -9 H4" />
        <path d="M-4 -9 L-9 2 C-9 6 -5 9 0 9 C5 9 9 6 9 2 L4 -9" />
        <circle cx="0" cy="2" r="2.2" />
      </g>

      <!-- 14. Potted Fiddle-Leaf Plant (bottom row 2) -->
      <g transform="translate(83 147)">
        <path d="M-6 4 H6 L4.5 14 H-4.5 Z" />
        <path d="M0 4 V-9" />
        <path d="M0 -2 C-7 -3 -10 -8 -7 -12 C-2 -11 0 -6 0 -2" />
        <path d="M0 -5 C6 -7 10 -12 7 -15 C2 -14 0 -9 0 -5" />
      </g>

      <!-- 15. Infinity Pool Deck & Ripple Arcs (bottom row 3) -->
      <g transform="translate(127 146) rotate(-5)">
        <rect x="-12" y="-8" width="24" height="15" rx="2.5" />
        <path d="M-7 -2 Q-3.5 -5 0 -2 T7 -2" />
        <path d="M-7 3 Q-3.5 0 0 3 T7 3" />
      </g>

      <!-- 16. Arched Gallery Wall Frame (bottom row 4) -->
      <g transform="translate(164 150) rotate(6)">
        <path d="M-7 10 V-3 C-7 -7 -4 -10 0 -10 C4 -10 7 -7 7 -3 V10 Z" />
        <circle cx="0" cy="-2" r="2.2" />
        <path d="M-5 8 L-1 3 L2 6 L4 4 L6 8" />
      </g>

      <!-- 17. Courtyard Pergola Gate (bottom margin stagger) -->
      <g transform="translate(18 167)">
        <path d="M-9 -6 H9 M-7 -6 V4 M7 -6 V4 M-7 -1 H7 M-11 -9 H11" />
      </g>

      <!-- 18. Micro Drafting Accents (fill empty pockets evenly) -->
      <g transform="translate(55 167)">
        <path d="M0 -4 L1 -1 L4 0 L1 1 L0 4 L-1 1 L-4 0 L-1 -1 Z" />
      </g>
      <circle cx="105" cy="166" r="1.4" />
      <circle cx="145" cy="170" r="1.2" />
      <circle cx="52" cy="40" r="1.3" />
      <circle cx="96" cy="81" r="1.3" />
      <circle cx="139" cy="39" r="1.2" />
      <path d="M139 84 L140 87 L143 88 L140 89 L139 92 L138 89 L135 88 L138 87 Z" />
      <circle cx="15" cy="130" r="1.3" />
    </g>
  </svg>`;
}

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error('Could not find Chrome or Edge executable to bake WebP wallpapers.');
}

function buildHtmlPage() {
  const jobs = [];
  for (const theme of THEMES) {
    for (const s of SCALES) {
      const targetPx = Math.round(BASE_TILE_DP * s.scale);
      jobs.push({
        fileName: `doodle-${theme.id}${s.suffix}.webp`,
        targetPx,
        svgDataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
          buildDoodleTileSvg(theme.doodleStroke, theme.doodleOpacity, targetPx)
        )}`,
      });
    }
  }

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Bake Multi-DPI Doodle Tiles</title></head>
<body>
<script>
const JOBS = ${JSON.stringify(jobs)};
const Q = ${WEBP_QUALITY};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

(async () => {
  try {
    for (const job of JOBS) {
      const canvas = document.createElement('canvas');
      canvas.width = job.targetPx;
      canvas.height = job.targetPx;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, job.targetPx, job.targetPx);

      const tileImg = await loadImage(job.svgDataUrl);
      ctx.drawImage(tileImg, 0, 0, job.targetPx, job.targetPx);

      const dataUrl = canvas.toDataURL('image/webp', Q);
      await fetch('/save?name=' + encodeURIComponent(job.fileName), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: dataUrl,
      });
    }
    await fetch('/done', { method: 'POST' });
    document.title = 'DONE';
  } catch (err) {
    await fetch('/error', { method: 'POST', body: String(err && err.stack || err) });
  }
})();
</script>
</body>
</html>`;
}

async function run() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  for (const theme of THEMES) {
    const legacyPath = path.join(OUTPUT_DIR, `${theme.id}.webp`);
    if (fs.existsSync(legacyPath)) {
      fs.unlinkSync(legacyPath);
    }
  }

  const browserExe = findBrowserExecutable();
  const tempProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'bake-webp-tiles-'));
  const html = buildHtmlPage();

  let resolveDone;
  let rejectDone;
  const finishedPromise = new Promise((resolve, reject) => {
    resolveDone = resolve;
    rejectDone = reject;
  });

  const savedFiles = [];

  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    if (req.method === 'GET' && reqUrl.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf8');
      if (req.method === 'POST' && reqUrl.pathname === '/save') {
        const name = reqUrl.searchParams.get('name') || '';
        const safeName = path.basename(name);
        const b64 = body.replace(/^data:image\/webp;base64,/, '');
        const buf = Buffer.from(b64, 'base64');
        const outPath = path.join(OUTPUT_DIR, safeName);
        fs.writeFileSync(outPath, buf);
        savedFiles.push({ name: safeName, outPath, bytes: buf.length });
        res.writeHead(200);
        res.end('ok');
        return;
      }
      if (req.method === 'POST' && reqUrl.pathname === '/done') {
        res.writeHead(200);
        res.end('done');
        resolveDone();
        return;
      }
      if (req.method === 'POST' && reqUrl.pathname === '/error') {
        res.writeHead(500);
        res.end('error');
        rejectDone(new Error(body));
        return;
      }
      res.writeHead(404);
      res.end('not found');
    });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const url = `http://127.0.0.1:${address.port}/`;

  const child = spawn(
    browserExe,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      `--user-data-dir=${tempProfile}`,
      '--virtual-time-budget=12000',
      '--dump-dom',
      url,
    ],
    { stdio: 'ignore' }
  );

  const timeout = setTimeout(() => {
    rejectDone(new Error('Timed out waiting for headless browser WebP generation.'));
  }, 25000);

  try {
    await finishedPromise;
    clearTimeout(timeout);
    console.log(`Baked ${savedFiles.length} multi-DPI doodle tiles (${BASE_TILE_DP}dp base):`);
    for (const item of savedFiles) {
      console.log(`  - ${item.name} (${(item.bytes / 1024).toFixed(1)} KB)`);
    }
  } finally {
    clearTimeout(timeout);
    try {
      child.kill();
    } catch {}
    server.close();
    try {
      fs.rmSync(tempProfile, { recursive: true, force: true });
    } catch {}
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
