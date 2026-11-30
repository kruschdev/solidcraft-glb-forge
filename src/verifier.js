/**
 * @module verifier
 * @description Three.js `GLTFLoader` verification gate for generated `.glb` assets.
 * Checks binary glTF 2.0 header, world meter bounding box (`Box3.setFromObject`),
 * `y = 0` grounding, optional X/Z centering, vertex normals, PBR materials,
 * and configurable KB / triangle ceilings.
 */

import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DEFAULT_GLB_BUDGETS } from './schema.js';

const loader = new GLTFLoader();

/**
 * Inspect and verify a binary `.glb` file via Three.js `GLTFLoader`.
 *
 * @param {string} filePath
 * @param {{
 *   maxKb?: number,
 *   maxTris?: number,
 *   groundingTolM?: number,
 *   centerTolM?: number,
 *   requireCenteredXZ?: boolean,
 *   expectedDimensionsMm?: [number, number, number] | null,
 *   dimensionTolRatio?: number,
 * }} [options]
 * @returns {Promise<{
 *   ok: boolean,
 *   filePath: string,
 *   glbBytes: number,
 *   kb: number,
 *   vertices: number,
 *   triangles: number,
 *   meshCount: number,
 *   materialCount: number,
 *   materials: Array<{ name: string, metalness: number | null, roughness: number | null }>,
 *   dimensionsMm: [number, number, number],
 *   minM: [number, number, number],
 *   maxM: [number, number, number],
 *   issues: string[],
 * }>}
 */
export async function verifyGlbFile(filePath, options = {}) {
  const {
    maxKb = DEFAULT_GLB_BUDGETS.maxKb,
    maxTris = DEFAULT_GLB_BUDGETS.maxTris,
    groundingTolM = 0.002,
    centerTolM = 0.002,
    requireCenteredXZ = true,
    expectedDimensionsMm = null,
    dimensionTolRatio = 0.05,
  } = options;

  const issues = [];
  if (!fs.existsSync(filePath)) {
    return {
      ok: false,
      filePath,
      glbBytes: 0,
      kb: 0,
      vertices: 0,
      triangles: 0,
      meshCount: 0,
      materialCount: 0,
      materials: [],
      dimensionsMm: [0, 0, 0],
      minM: [0, 0, 0],
      maxM: [0, 0, 0],
      issues: [`File does not exist: ${filePath}`],
    };
  }

  const buf = fs.readFileSync(filePath);
  const glbBytes = buf.byteLength;
  const kb = Number((glbBytes / 1024).toFixed(1));

  if (glbBytes < 20 || buf.toString('ascii', 0, 4) !== 'glTF' || buf.readUInt32LE(4) !== 2) {
    return {
      ok: false,
      filePath,
      glbBytes,
      kb,
      vertices: 0,
      triangles: 0,
      meshCount: 0,
      materialCount: 0,
      materials: [],
      dimensionsMm: [0, 0, 0],
      minM: [0, 0, 0],
      maxM: [0, 0, 0],
      issues: ['Invalid binary glTF 2.0 header'],
    };
  }

  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  let gltf;
  try {
    gltf = await new Promise((resolve, reject) => {
      loader.parse(ab, '', resolve, reject);
    });
  } catch (err) {
    return {
      ok: false,
      filePath,
      glbBytes,
      kb,
      vertices: 0,
      triangles: 0,
      meshCount: 0,
      materialCount: 0,
      materials: [],
      dimensionsMm: [0, 0, 0],
      minM: [0, 0, 0],
      maxM: [0, 0, 0],
      issues: [`GLTFLoader parse failed: ${err instanceof Error ? err.message : String(err)}`],
    };
  }

  let vertices = 0;
  let triangles = 0;
  let meshCount = 0;
  const matMap = new Map();
  let minM = [0, 0, 0];
  let maxM = [0, 0, 0];
  let dimensionsMm = [0, 0, 0];

  try {
    gltf.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const boxEmpty = box.isEmpty();
    const boxFinite =
      !boxEmpty &&
      [...box.min.toArray(), ...box.max.toArray()].every((v) => Number.isFinite(v));
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();

    if (boxEmpty) {
      issues.push('Scene bounding box is empty (no geometry)');
    } else if (!boxFinite) {
      issues.push('Scene bounding box contains non-finite (NaN/Infinity) coordinates');
    } else {
      box.getSize(size);
      box.getCenter(center);
      if (size.x <= 0 || size.y <= 0 || size.z <= 0) {
        issues.push(`Degenerate zero-volume mesh bounding box: (${size.x.toFixed(4)}, ${size.y.toFixed(4)}, ${size.z.toFixed(4)})m`);
      }
      minM = box.min.toArray().map((v) => Number(v.toFixed(4)));
      maxM = box.max.toArray().map((v) => Number(v.toFixed(4)));
      dimensionsMm = [
        Math.round(size.x * 1000),
        Math.round(size.y * 1000),
        Math.round(size.z * 1000),
      ];
    }

    gltf.scene.traverse((obj) => {
      if (!obj.isMesh) return;
      meshCount += 1;
      const geom = obj.geometry;
      const pos = geom?.getAttribute?.('position');
      const norm = geom?.getAttribute?.('normal');
      if (!pos || pos.count === 0) {
        issues.push(`Mesh "${obj.name || meshCount}" has no position vertices`);
      } else {
        vertices += pos.count;
        const elemCount = geom.index ? geom.index.count : pos.count;
        if (elemCount % 3 !== 0) {
          issues.push(`Mesh "${obj.name || meshCount}" has non-triangular index/vertex count (${elemCount})`);
        }
        triangles += Math.floor(elemCount / 3);
      }
      if (!norm || norm.count === 0) {
        issues.push(`Mesh "${obj.name || meshCount}" is missing vertex normals`);
      } else if (pos && norm.count !== pos.count) {
        issues.push(`Mesh "${obj.name || meshCount}" normal count (${norm.count}) != position count (${pos.count})`);
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        const key = m.uuid;
        if (!matMap.has(key)) {
          const isPbr = Boolean(
            m.isMeshStandardMaterial &&
              typeof m.metalness === 'number' &&
              Number.isFinite(m.metalness) &&
              typeof m.roughness === 'number' &&
              Number.isFinite(m.roughness),
          );
          if (!isPbr) {
            issues.push(`Material "${m.name || m.uuid}" is not a standard PBR material`);
          }
          matMap.set(key, {
            name: m.name || 'unnamed',
            metalness: typeof m.metalness === 'number' && Number.isFinite(m.metalness) ? Number(m.metalness.toFixed(3)) : null,
            roughness: typeof m.roughness === 'number' && Number.isFinite(m.roughness) ? Number(m.roughness.toFixed(3)) : null,
          });
        }
      }
    });

    if (meshCount === 0) {
      issues.push('No meshes found in glTF scene');
    }
    if (matMap.size === 0) {
      issues.push('No PBR materials found on meshes');
    }
    if (boxFinite) {
      if (Math.abs(box.min.y) > groundingTolM) {
        issues.push(`Not grounded on y=0: minY=${box.min.y.toFixed(4)}m (tol ±${groundingTolM}m)`);
      }
      if (requireCenteredXZ) {
        if (Math.abs(center.x) > centerTolM || Math.abs(center.z) > centerTolM) {
          issues.push(
            `Not centered on X/Z: center=(${center.x.toFixed(4)}, ${center.z.toFixed(4)})m (tol ±${centerTolM}m)`,
          );
        }
      }
    }
    if (glbBytes > maxKb * 1024) {
      issues.push(`GLB size ${(glbBytes / 1024).toFixed(2)} KB exceeds budget ${maxKb} KB`);
    }
    if (triangles > maxTris) {
      issues.push(`Triangle count ${triangles} exceeds budget ${maxTris}`);
    }
    if (boxFinite && Array.isArray(expectedDimensionsMm) && expectedDimensionsMm.length === 3) {
      const axes = ['X', 'Y', 'Z'];
      for (let i = 0; i < 3; i += 1) {
        const exp = expectedDimensionsMm[i];
        const act = dimensionsMm[i];
        const tol = Math.max(2, exp * dimensionTolRatio);
        if (Math.abs(act - exp) > tol) {
          issues.push(`Axis ${axes[i]} size ${act}mm differs from expected ${exp}mm (±${Math.round(tol)}mm)`);
        }
      }
    }
  } finally {
    gltf.scene.traverse((obj) => {
      obj.geometry?.dispose?.();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        for (const val of Object.values(m)) {
          if (val && typeof val === 'object' && typeof val.dispose === 'function' && val.isTexture) {
            val.dispose();
          }
        }
        m.dispose?.();
      }
    });
  }

  return {
    ok: issues.length === 0,
    filePath,
    glbBytes,
    kb,
    vertices,
    triangles,
    meshCount,
    materialCount: matMap.size,
    materials: [...matMap.values()],
    dimensionsMm,
    minM,
    maxM,
    issues,
  };
}
