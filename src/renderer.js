/**
 * @module renderer
 * @description Renders a studio-lit WebGL contact sheet (`out/cad-contact-sheet.png`)
 * and per-asset PNG thumbnails (`out/cad/thumbnails/<slug>.png`) using Three.js `GLTFLoader`
 * inside headless Chrome with hardware EGL (`--use-angle=gl-egl`) and strict timeout/teardown.
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_OUT_DIR } from './catalog.js';

const pkgRoot = fileURLToPath(new URL('..', import.meta.url));
const threeDir = path.join(pkgRoot, 'node_modules', 'three');

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeInlineJson(val) {
  return JSON.stringify(val)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function buildStudioHtml(catalog) {
  const cols = 4;
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 24px;
    background: #0b1120;
    color: #e2e8f0;
    font-family: system-ui, -apple-system, sans-serif;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin-bottom: 18px;
    border-bottom: 1px solid rgba(148,163,184,0.22);
    padding-bottom: 12px;
  }
  h1 { margin: 0; font-size: 22px; letter-spacing: -0.01em; color: #f8fafc; }
  .sub { font-size: 12.5px; color: #94a3b8; }
  .grid {
    display: grid;
    grid-template-columns: repeat(${cols}, 1fr);
    gap: 14px;
  }
  .card {
    background: #172033;
    border: 1px solid rgba(148,163,184,0.22);
    border-radius: 10px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .thumb {
    width: 100%;
    height: 220px;
    background: radial-gradient(circle at 50% 35%, #334155 0%, #0f172a 100%);
    display: block;
    object-fit: contain;
  }
  .meta { padding: 10px 12px; display: flex; flex-direction: column; gap: 3px; }
  .title { font-size: 12px; font-weight: 700; color: #f8fafc; line-height: 1.25; }
  .row { display: flex; justify-content: space-between; font-size: 10.5px; color: #94a3b8; }
  .trade { text-transform: uppercase; font-weight: 700; font-size: 9.5px; letter-spacing: 0.06em; padding: 2px 6px; border-radius: 4px; background: rgba(56,189,248,0.16); color: #7dd3fc; }
  .trade.plumbing { background: rgba(56,189,248,0.16); color: #7dd3fc; }
  .trade.electrical { background: rgba(251,191,36,0.16); color: #fcd34d; }
  .trade.hvac { background: rgba(52,211,153,0.16); color: #6ee7b7; }
  .trade.structural { background: rgba(248,113,113,0.16); color: #fca5a5; }
  .trade.surfaces { background: rgba(192,132,252,0.16); color: #d8b4fe; }
  .trade.fenestration { background: rgba(45,212,191,0.16); color: #5eead4; }
  .trade.fixtures { background: rgba(251,146,60,0.18); color: #fdba74; }
  .trade.outdoor { background: rgba(132,204,22,0.18); color: #bef264; }
  .trade.lighting { background: rgba(250,204,21,0.18); color: #fde047; }
</style>
<script type="importmap">
{
  "imports": {
    "three": "/three/build/three.module.js",
    "three/addons/": "/three/examples/jsm/"
  }
}
</script>
</head>
<body>
  <header>
    <h1>SolidCraft GLB Forge — 9-Trade Parametric B-Rep &amp; Real-SKU Catalog</h1>
    <div class="sub">${escapeHtml(catalog.count)} verified MIT .glb assets · ${escapeHtml(catalog.generator)}</div>
  </header>
  <div id="grid" class="grid"></div>
  <script type="module">
    import * as THREE from 'three';
    import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
    import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

    const items = ${safeInlineJson(catalog.items || [])};
    const grid = document.getElementById('grid');

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(480, 340);
    renderer.setPixelRatio(1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    const scene = new THREE.Scene();
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.85;

    const amb = new THREE.AmbientLight(0xffffff, 0.35);
    scene.add(amb);
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x334155, 0.55);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff7ed, 2.2);
    key.position.set(2.8, 5.2, 3.2);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x93c5fd, 0.85);
    rim.position.set(-3.5, 2.5, -2.5);
    scene.add(rim);

    const floor = new THREE.GridHelper(4, 24, 0x475569, 0x1e293b);
    floor.position.y = -0.001;
    scene.add(floor);

    const camera = new THREE.PerspectiveCamera(34, 480 / 340, 0.005, 50);
    const loader = new GLTFLoader();
    const gl = renderer.getContext();
    let rendered = 0;

    for (const item of items) {
      const encodedRel = String(item.modelPath || '')
        .replace(/^\\.\\//, '')
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/');
      const gltf = await loader.loadAsync('/cad/' + encodedRel);
      const root = gltf.scene;
      root.traverse((o) => {
        if (o.isMesh) {
          o.frustumCulled = false;
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      scene.add(root);
      root.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxDim = Math.max(size.x, size.y, size.z, 0.05);
      const dist = maxDim * 1.95;
      // Fit shadow frustum tightly around this model for crisp siding/stone/interior shadows
      const sSpan = maxDim * 1.1;
      key.position.set(center.x + maxDim * 1.8, center.y + maxDim * 3.0, center.z + maxDim * 1.6);
      key.target.position.copy(center);
      key.target.updateMatrixWorld();
      key.shadow.camera.left = -sSpan;
      key.shadow.camera.right = sSpan;
      key.shadow.camera.top = sSpan;
      key.shadow.camera.bottom = -sSpan;
      key.shadow.camera.near = 0.01;
      key.shadow.camera.far = maxDim * 10;
      key.shadow.camera.updateProjectionMatrix();

      // Front-3/4 elevated view (+Z faces front of NEMA boxes, siding, stone veneer)
      camera.position.set(center.x + dist * 0.58, center.y + dist * 0.50, center.z + dist * 0.94);
      camera.lookAt(center);
      camera.updateProjectionMatrix();

      floor.scale.setScalar(Math.max(0.25, maxDim * 1.4));
      // Compile shaders and flush GPU synchronously before reading pixels to avoid blank frames under gl-egl
      renderer.compile(scene, camera);
      renderer.render(scene, camera);
      renderer.render(scene, camera);
      gl.finish();
      const dataUrl = renderer.domElement.toDataURL('image/png');
      scene.remove(root);
      root.traverse((o) => {
        if (o.isMesh) {
          o.geometry?.dispose?.();
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (!m) continue;
            for (const val of Object.values(m)) {
              if (val && typeof val === 'object' && val.isTexture) {
                val.dispose?.();
              }
            }
            m.dispose?.();
          }
        }
      });

      await fetch('/save-thumb/' + encodeURIComponent(item.slug), { method: 'POST', body: dataUrl });
      rendered += 1;

      const card = document.createElement('div');
      card.className = 'card';
      const img = document.createElement('img');
      img.className = 'thumb';
      img.src = dataUrl;
      const meta = document.createElement('div');
      meta.className = 'meta';

      const row1 = document.createElement('div');
      row1.className = 'row';
      const tradeBadge = document.createElement('span');
      const safeTrade = String(item.trade ?? '').replace(/[^a-z0-9-]/gi, '');
      tradeBadge.className = 'trade ' + safeTrade;
      tradeBadge.textContent = String(item.trade ?? '');
      const statsSpan = document.createElement('span');
      const kb = ((item.glbBytes || 0) / 1024).toFixed(1);
      statsSpan.textContent = kb + ' KB · ' + String(item.triangles ?? 0) + ' tris';
      row1.appendChild(tradeBadge);
      row1.appendChild(statsSpan);

      const titleEl = document.createElement('div');
      titleEl.className = 'title';
      titleEl.textContent = String(item.name ?? '');

      const row2 = document.createElement('div');
      row2.className = 'row';
      const dimSpan = document.createElement('span');
      dimSpan.textContent = (Array.isArray(item.dimensionsMm) ? item.dimensionsMm.join('×') : '') + ' mm';
      const codeSpan = document.createElement('span');
      codeSpan.textContent = String(item.codeRef ?? '');
      row2.appendChild(dimSpan);
      row2.appendChild(codeSpan);

      meta.appendChild(row1);
      meta.appendChild(titleEl);
      meta.appendChild(row2);
      card.appendChild(img);
      card.appendChild(meta);
      grid.appendChild(card);
    }

    envTarget.dispose();
    pmrem.dispose();
    renderer.dispose();
    document.title = 'READY:' + rendered;
    await fetch('/done');
  </script>
</body>
</html>`;
}

/**
 * Render `out/cad-contact-sheet.png` and per-variant `out/cad/thumbnails/<slug>.png`.
 *
 * @param {{
 *   outDir?: string,
 *   sheetPath?: string,
 *   chromeBin?: string,
 *   angleBackend?: string,
 *   timeoutMs?: number,
 * }} [options]
 */
export async function renderContactSheet(options = {}) {
  const cadDir = path.resolve(options.outDir || DEFAULT_OUT_DIR);
  const catalogPath = path.join(cadDir, 'catalog.json');
  if (!fs.existsSync(catalogPath)) {
    throw new Error(`Missing ${catalogPath}; run build first.`);
  }

  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const thumbDir = path.join(cadDir, 'thumbnails');
  fs.mkdirSync(thumbDir, { recursive: true });

  const sheetPath = path.resolve(options.sheetPath || path.join(path.dirname(cadDir), 'cad-contact-sheet.png'));
  fs.mkdirSync(path.dirname(sheetPath), { recursive: true });
  const html = buildStudioHtml(catalog);

  let savedCount = 0;
  let doneReceived = false;

  const MAX_THUMB_BODY_BYTES = 10 * 1024 * 1024;
  const resolvedThreeDir = path.resolve(threeDir);
  const resolvedCadDir = path.resolve(cadDir);

  function resolveInside(baseDir, rawRel) {
    let decoded;
    try {
      decoded = decodeURIComponent(rawRel);
    } catch {
      return null;
    }
    if (!decoded || decoded.includes('\0') || decoded.includes('\\')) return null;
    const stripped = decoded.replace(/^\/+/, '');
    const full = path.resolve(baseDir, stripped);
    if (full !== baseDir && !full.startsWith(baseDir + path.sep)) {
      return null;
    }
    return full;
  }

  function pipeFileSafe(full, contentType, res) {
    const stream = fs.createReadStream(full);
    stream.once('open', () => {
      if (!res.headersSent && !res.destroyed) {
        res.writeHead(200, { 'content-type': contentType });
        stream.pipe(res);
      } else {
        stream.destroy();
      }
    });
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(500);
        res.end('Read error');
      } else {
        res.destroy();
      }
    });
    res.on('close', () => {
      if (!stream.destroyed) stream.destroy();
    });
  }

  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (url.pathname === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    if (url.pathname.startsWith('/three/')) {
      const rel = url.pathname.slice('/three/'.length);
      const full = resolveInside(resolvedThreeDir, rel);
      if (!full) {
        res.writeHead(400);
        res.end('Bad path');
        return;
      }
      if (fs.existsSync(full) && fs.statSync(full).isFile()) {
        pipeFileSafe(full, 'application/javascript; charset=utf-8', res);
        return;
      }
    }
    if (url.pathname.startsWith('/cad/')) {
      const rel = url.pathname.slice('/cad/'.length);
      const full = resolveInside(resolvedCadDir, rel);
      if (!full) {
        res.writeHead(400);
        res.end('Bad path');
        return;
      }
      if (fs.existsSync(full) && fs.statSync(full).isFile()) {
        pipeFileSafe(full, 'model/gltf-binary', res);
        return;
      }
    }
    if (url.pathname.startsWith('/save-thumb/') && req.method === 'POST') {
      let decodedSlug;
      try {
        decodedSlug = decodeURIComponent(url.pathname.slice('/save-thumb/'.length));
      } catch {
        res.writeHead(400);
        res.end('Invalid thumbnail slug');
        return;
      }
      const slug = decodedSlug.toLowerCase().replace(/[^a-z0-9-]/gi, '');
      if (!slug) {
        res.writeHead(400);
        res.end('Invalid thumbnail slug');
        return;
      }
      const chunks = [];
      let totalBytes = 0;
      let aborted = false;
      req.on('data', (c) => {
        totalBytes += c.length;
        if (totalBytes > MAX_THUMB_BODY_BYTES) {
          aborted = true;
          res.writeHead(413);
          res.end('Thumbnail payload too large');
          req.destroy();
          return;
        }
        chunks.push(c);
      });
      req.on('end', () => {
        if (aborted) return;
        const body = Buffer.concat(chunks).toString('utf8');
        const b64 = body.replace(/^data:image\/png;base64,/, '');
        fs.writeFileSync(path.join(thumbDir, `${slug}.png`), Buffer.from(b64, 'base64'));
        savedCount += 1;
        res.writeHead(200);
        res.end('ok');
      });
      return;
    }
    if (url.pathname === '/done') {
      doneReceived = true;
      res.writeHead(200);
      res.end('ok');
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const rows = Math.ceil((catalog.items || []).length / 4);
  const windowHeight = Math.max(820, 120 + rows * 315);
  const chromeBin = options.chromeBin || process.env.CHROME_BIN || '/usr/bin/google-chrome';
  const angleBackend = options.angleBackend || process.env.CHROME_ANGLE_BACKEND || 'gl-egl';
  const timeoutMs = options.timeoutMs ?? 90_000;
  const virtualTimeBudget = Math.max(1_000, timeoutMs > 10_000 ? timeoutMs - 5_000 : Math.floor(timeoutMs * 0.8));

  let child = null;
  try {
    const args = [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu-sandbox',
      '--use-gl=angle',
      `--use-angle=${angleBackend}`,
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      `--virtual-time-budget=${virtualTimeBudget}`,
      `--window-size=1680,${windowHeight}`,
      `--screenshot=${sheetPath}`,
      `http://127.0.0.1:${port}/`,
    ];

    const stderrText = await new Promise((resolve, reject) => {
      child = spawn(chromeBin, args, { stdio: ['ignore', 'ignore', 'pipe'] });
      const errChunks = [];
      let settled = false;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            child.kill('SIGKILL');
          } catch {}
          reject(new Error(`Headless Chrome render timed out after ${timeoutMs} ms`));
        }
      }, timeoutMs);

      child.stderr.on('data', (c) => errChunks.push(c));
      child.on('error', (err) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(err);
        }
      });
      child.on('close', (code) => {
        clearTimeout(timer);
        if (settled) return;
        settled = true;
        const stderr = Buffer.concat(errChunks).toString('utf8');
        if (code !== 0) {
          reject(new Error(`Chrome exited ${code}: ${stderr.trim()}`));
        } else {
          resolve(stderr);
        }
      });
    });

    if (!fs.existsSync(sheetPath) || savedCount !== (catalog.items || []).length) {
      throw new Error(
        `Incomplete render: saved ${savedCount}/${(catalog.items || []).length} thumbnails (done=${doneReceived}). ${stderrText.slice(0, 300)}`,
      );
    }

    return {
      ok: true,
      sheetPath,
      sheetKb: Number((fs.statSync(sheetPath).size / 1024).toFixed(1)),
      thumbnailsSaved: savedCount,
      thumbDir,
    };
  } finally {
    if (child && !child.killed) {
      try {
        child.kill('SIGKILL');
      } catch {}
    }
    server.close();
  }
}
