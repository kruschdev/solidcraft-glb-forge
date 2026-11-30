/**
 * @module workshop
 * @description Packages per-trade native SolidCraft Parts Libraries (`.sc` designs grouped by
 * category subfolder inside one top-level `.zip` folder) and generates SHA-256-verified
 * `tangency-labs/solidcraft-parts` manifests (`format: "folder"`, `format_version: 1`).
 */

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileRecipeBatch } from './compiler.js';
import { resolveRecipeBatches } from './recipes/index.js';
import { runSolidcraftScript } from './runner.js';

const pkgRoot = fileURLToPath(new URL('..', import.meta.url));
export const DEFAULT_WORKSHOP_DIR = path.join(pkgRoot, 'out', 'workshop');

const MIT_LICENSE_TEXT = `MIT License

Copyright (c) 2026 Kevin Ruschman (@kruschdev)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;

export const TRADE_LIBRARY_META = Object.freeze({
  plumbing: {
    librarySlug: 'plumbing-parts',
    displayName: 'Plumbing Parts',
    description:
      'Parametric residential and light-commercial plumbing parts modelled from ASME B16.5, IPC, and MSS SP-58/110 dimensions: ANSI brass flanges, PVC DWV long-sweep elbows and sanitary tees, a 6-port brass PEX manifold, a full-port ball valve, and a galvanized pipe clevis hanger.',
    tags: ['plumbing', 'piping', 'flanges', 'valves', 'dwv', 'mep', 'aec'],
  },
  electrical: {
    librarySlug: 'electrical-parts',
    displayName: 'Electrical Parts',
    description:
      'Parametric NEC residential and light-commercial electrical enclosures and rough-in hardware: NEMA 1 junction and subpanel boxes, a single-gang GFCI duplex outlet box, a 1-inch Type LB EMT conduit body, and a 200A main breaker load center cutaway.',
    tags: ['electrical', 'enclosures', 'nema', 'conduit', 'panels', 'mep', 'aec'],
  },
  hvac: {
    librarySlug: 'hvac-parts',
    displayName: 'HVAC Parts',
    description:
      'Parametric IMC and SMACNA HVAC sheet-metal and mechanical components: rectangular-to-round duct transitions, a stamped-steel supply register with louvers, a round balancing volume damper with quadrant lever, and a 3-ton inverter heat-pump condenser.',
    tags: ['hvac', 'ductwork', 'dampers', 'registers', 'heat-pump', 'mep', 'aec'],
  },
  structural: {
    librarySlug: 'structural-parts',
    displayName: 'Structural Steel & Framing Connectors',
    description:
      'Parametric AISC and IRC structural connectors and steel framing hardware: a column base plate, 2x10 joist hanger, hurricane tie strap, 6x6 heavy-gauge post-to-beam cap, and a W8x18 wide-flange steel beam with bolted A325 web splice.',
    tags: ['structural', 'framing', 'brackets', 'steel', 'connectors', 'aec'],
  },
  surfaces: {
    librarySlug: 'architectural-surfaces',
    displayName: 'Architectural Surfaces & Assemblies',
    description:
      'Parametric IRC, TCNA, and NWFA architectural surface relief modules and wall cutaways: beveled lap and board-and-batten siding, stacked stone, ashlar and clay brick veneer, hardwood and herringbone parquet, porcelain and subway tile, standing-seam metal roof, granite bullnose slab, and a 2x6 insulated wall cutaway.',
    tags: ['architecture', 'surfaces', 'siding', 'masonry', 'flooring', 'roofing', 'aec'],
  },
  fenestration: {
    librarySlug: 'fenestration-parts',
    displayName: 'Windows, Doors & Millwork',
    description:
      'Parametric IRC and NFRC residential windows, entry doors, patio sliders, French doors, sectional garage doors, skylights, shutters, and architectural millwork trim profiles.',
    tags: ['fenestration', 'windows', 'doors', 'garage', 'millwork', 'architecture', 'aec'],
  },
  fixtures: {
    librarySlug: 'fixtures-appliances',
    displayName: 'Cabinetry, Fixtures & Appliances',
    description:
      'Parametric NKBA kitchen cabinetry, islands, bath vanities, farmhouse and undermount sinks, water closets, showers, tubs, ranges, refrigerators, and built-in laundry appliances.',
    tags: ['fixtures', 'cabinetry', 'appliances', 'kitchen', 'bath', 'interior', 'aec'],
  },
  outdoor: {
    librarySlug: 'outdoor-sitework',
    displayName: 'Outdoor, Decking & Sitework',
    description:
      'Parametric IRC exterior assemblies and sitework: composite decking, aluminum and cable railings, pergolas, privacy fencing, concrete retaining walls, stone pavers, and outdoor kitchens.',
    tags: ['outdoor', 'decking', 'fencing', 'landscape', 'sitework', 'aec'],
  },
  lighting: {
    librarySlug: 'lighting-fixtures',
    displayName: 'Architectural Lighting Fixtures',
    description:
      'Parametric UL-listed residential and commercial architectural lighting: recessed wafer downlights, kitchen pendants, linear chandeliers, bath sconces, track lighting, ceiling fans, and exterior coach lanterns.',
    tags: ['lighting', 'luminaires', 'sconces', 'pendants', 'electrical', 'interior', 'aec'],
  },
});

const FORBIDDEN_EXTS = new Set([
  '.exe', '.dll', '.so', '.dylib', '.sh', '.bash', '.bat', '.cmd', '.ps1',
  '.py', '.js', '.mjs', '.cjs', '.ts', '.wasm', '.jar', '.bin',
]);
const SAFE_PUBLISHER_RE = /^[a-z0-9][a-z0-9-]{0,38}$/;
const SAFE_VERSION_RE = /^[a-zA-Z0-9._-]{1,64}$/;

function escapeMarkdownCell(val) {
  return String(val ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .trim();
}

/**
 * Turn a human part name into a clean, cross-platform filename without `.` / `:` / `"` / `/`.
 * SolidCraft's Parts Library panel displays file names directly as part names.
 */
export function cleanPartFilename(name) {
  const cleaned = String(name ?? '')
    .replace(/[\x00-\x1f\x7f]/g, '')
    .replace(/"/g, ' in')
    .replace(/×/g, 'x')
    .replace(/°/g, ' deg')
    .replace(/Ø/g, 'D')
    .replace(/→/g, ' to ')
    .replace(/[\/\\:*?<>|]/g, '-')
    .replace(/\.\.+/g, '.')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+|\.+$/g, '')
    .trim();
  return cleaned || 'part';
}

export function cleanCategoryFolder(category) {
  const cleaned = String(category ?? '')
    .replace(/[\x00-\x1f\x7f]/g, '')
    .replace(/[\/\\:*?<>|]/g, '-')
    .replace(/\.\.+/g, '.')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+|\.+$/g, '')
    .trim();
  return cleaned || 'General';
}

/**
 * Validate a generated `.zip` archive against `tangency-labs/solidcraft-parts` `folder` v1 rules.
 */
export function verifyWorkshopZip(zipPath, expectedTopFolder) {
  const raw = execFileSync('unzip', ['-Z1', zipPath], { encoding: 'utf8' });
  const entries = raw.split('\n').map((l) => l.trim()).filter(Boolean);
  const issues = [];
  let scCount = 0;

  if (entries.length === 0) {
    issues.push('Archive is empty');
  }

  for (const entry of entries) {
    const segments = entry.split(/[\\/]/).filter((seg, idx, arr) => !(idx === arr.length - 1 && seg === ''));
    if (entry.startsWith('/') || entry.includes('\\') || segments.some((seg) => seg === '..' || seg === '.')) {
      issues.push(`Unsafe path in zip: ${entry}`);
    }
    const top = segments[0];
    if (top !== expectedTopFolder) {
      issues.push(`Entry "${entry}" is not inside single top-level folder "${expectedTopFolder}"`);
    }
    if (!entry.endsWith('/')) {
      const ext = path.extname(entry).toLowerCase();
      if (FORBIDDEN_EXTS.has(ext)) {
        issues.push(`Forbidden executable/script extension "${ext}" in ${entry}`);
      }
      if (ext === '.sc') scCount += 1;
    }
  }

  if (scCount === 0) {
    issues.push('Archive contains zero .sc SolidCraft design files');
  }

  const bytes = fs.readFileSync(zipPath);
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');

  return {
    ok: issues.length === 0,
    scCount,
    entryCount: entries.length,
    sizeBytes: bytes.length,
    sha256,
    issues,
    entries,
  };
}

/**
 * Build native `.sc` Workshop Parts Library `.zip` collections + official manifest JSONs
 * for one or more trades across all 9 Pascal trades.
 */
export async function buildWorkshopLibraries(options = {}) {
  const trades = options.trades && options.trades.length > 0
    ? options.trades
    : ['plumbing', 'electrical', 'hvac'];
  const version = String(options.version || '0.1.0').trim();
  if (!SAFE_VERSION_RE.test(version) || version.includes('..')) {
    throw new Error(`Invalid workshop version "${version}": must match ${SAFE_VERSION_RE}`);
  }
  const publisher = String(options.publisher || 'kruschdev').trim().toLowerCase();
  if (!SAFE_PUBLISHER_RE.test(publisher)) {
    throw new Error(`Invalid workshop publisher "${publisher}": must match ${SAFE_PUBLISHER_RE}`);
  }
  const repo = options.repo || `${publisher}/solidcraft-mep-parts`;
  const releaseTag = options.tag || `v${version}`;
  const minSolidcraft = options.minSolidcraft || '0.51.1';
  const outDir = path.resolve(options.outDir || DEFAULT_WORKSHOP_DIR);

  fs.mkdirSync(outDir, { recursive: true });
  const stagingRoot = path.join(outDir, 'staging');
  const manifestsDir = path.join(outDir, 'manifests', publisher);
  fs.mkdirSync(manifestsDir, { recursive: true });

  const results = [];

  try {
    for (const trade of trades) {
      const meta = Object.hasOwn(TRADE_LIBRARY_META, trade) ? TRADE_LIBRARY_META[trade] : null;
      if (!meta) {
        throw new Error(`Unknown trade "${trade}". Expected one of: ${Object.keys(TRADE_LIBRARY_META).join(', ')}`);
      }

      const batches = resolveRecipeBatches({ trade });
      const tradeWorkDir = path.join(stagingRoot, `_raw_${trade}`);
      const folderDir = path.join(stagingRoot, meta.displayName);
      fs.rmSync(tradeWorkDir, { recursive: true, force: true });
      fs.rmSync(folderDir, { recursive: true, force: true });
      fs.mkdirSync(folderDir, { recursive: true });

      const partRows = [];
      /** @type {Map<string, Set<string>>} */
      const usedFilesByCategory = new Map();
      for (const { recipe, variants } of batches) {
        options.onProgress?.(`[${trade}] Saving native .sc designs for ${recipe.id} (${variants.length} variant(s))...`);
        const { commands, resolvedVariants } = compileRecipeBatch(recipe, variants, {
          exportStep: false,
          exportSc: true,
        });

        await runSolidcraftScript({
          commands,
          outDir: tradeWorkDir,
          localBin: options.localBin,
          sshHost: options.sshHost,
          remoteBin: options.remoteBin,
        });

        const catFolder = cleanCategoryFolder(recipe.category);
        const catKey = catFolder.toLowerCase();
        const catDir = path.join(folderDir, catFolder);
        fs.mkdirSync(catDir, { recursive: true });
        if (!usedFilesByCategory.has(catKey)) {
          usedFilesByCategory.set(catKey, new Set());
        }
        const usedFiles = usedFilesByCategory.get(catKey);

        for (const rv of resolvedVariants) {
          const srcSc = path.join(tradeWorkDir, rv.scRel);
          if (!fs.existsSync(srcSc)) {
            throw new Error(`Missing native .sc output for ${rv.slug}`);
          }
          const basePartName = cleanPartFilename(rv.name);
          const safeSlug = cleanPartFilename(rv.slug);
          let partFile = `${basePartName}.sc`;
          if (usedFiles.has(partFile.toLowerCase())) {
            partFile = `${basePartName} (${safeSlug}).sc`;
            let suffix = 2;
            while (usedFiles.has(partFile.toLowerCase())) {
              partFile = `${basePartName} (${safeSlug}-${suffix}).sc`;
              suffix += 1;
            }
          }
          usedFiles.add(partFile.toLowerCase());
          const dstSc = path.join(catDir, partFile);
          fs.copyFileSync(srcSc, dstSc);
          partRows.push({
            category: catFolder,
            file: `${catFolder}/${partFile}`,
            name: rv.name,
            codeRef: rv.codeRef,
            params: rv.params,
          });
        }
      }

      // Write README.md + LICENSE inside top-level folder (hidden from Parts Library panel, great for users)
      const readmeLines = [
        `# ${meta.displayName} for SolidCraft`,
        '',
        meta.description,
        '',
        `All parts are native parametric SolidCraft (\`.sc\`) designs built with \`solidcraft-cli v${minSolidcraft}\`. Drag any part from the SolidCraft **Parts Library** panel into an assembly as a linked component, or open it directly to edit its parameters.`,
        '',
        '## Included Parts',
        '',
        '| Category | Part | Reference |',
        '| --- | --- | --- |',
        ...partRows.map(
          (p) => `| ${escapeMarkdownCell(p.category)} | ${escapeMarkdownCell(p.name)} | ${escapeMarkdownCell(p.codeRef)} |`,
        ),
        '',
        '## License',
        '',
        'MIT. Created by Kevin Ruschman (@kruschdev).',
        '',
      ];
      fs.writeFileSync(path.join(folderDir, 'README.md'), readmeLines.join('\n'));
      fs.writeFileSync(path.join(folderDir, 'LICENSE'), MIT_LICENSE_TEXT);

      // Create official `folder` v1 .zip archive
      const assetName = `${meta.librarySlug}-${version}.zip`;
      const zipPath = path.join(outDir, assetName);
      fs.rmSync(zipPath, { force: true });
      execFileSync('zip', ['-r', '-q', zipPath, meta.displayName], { cwd: stagingRoot });

      // Clean temporary raw dir
      fs.rmSync(tradeWorkDir, { recursive: true, force: true });

      const verification = verifyWorkshopZip(zipPath, meta.displayName);
      if (!verification.ok) {
        throw new Error(`Workshop zip failed compliance check (${assetName}): ${verification.issues.join('; ')}`);
      }

      // Emit official tangency-labs/solidcraft-parts manifest
      const manifest = {
        $schema: '../../schema/library.schema.json',
        manifest_version: 1,
        id: `${publisher}.${meta.librarySlug}`,
        name: meta.displayName,
        publisher,
        repo,
        release: {
          tag: releaseTag,
          asset: assetName,
          sha256: verification.sha256,
          size: verification.sizeBytes,
        },
        format: 'folder',
        format_version: 1,
        min_solidcraft: minSolidcraft,
        license: 'MIT',
        description: meta.description,
        tags: [...meta.tags],
        homepage: `https://github.com/${repo}`,
        tier: 'unverified',
      };

      const manifestPath = path.join(manifestsDir, `${meta.librarySlug}.json`);
      fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

      options.onProgress?.(
        `  OK ${assetName}: ${verification.scCount} native .sc parts, ${(verification.sizeBytes / 1024).toFixed(1)} KB, sha256=${verification.sha256.slice(0, 16)}...`,
      );

      results.push({
        trade,
        id: manifest.id,
        name: meta.displayName,
        assetName,
        zipPath,
        manifestPath,
        scCount: verification.scCount,
        sizeBytes: verification.sizeBytes,
        sha256: verification.sha256,
        entries: verification.entries,
        manifest,
      });
    }
  } finally {
    fs.rmSync(stagingRoot, { recursive: true, force: true });
  }

  return {
    outDir,
    manifestsDir,
    libraries: results,
  };
}
