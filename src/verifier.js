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
    maxKb = 100,
    maxTris = 4000,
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
  const gltf = await new Promise((resolve, reject) => {
    loader.parse(ab, '', resolve, reject);
  });

  gltf.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(gltf.scene);
  if (box.isEmpty()) {
    issues.push('Scene bounding box is empty (no geometry)');
  }

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const minM = box.min.toArray().map((v) => Number(v.toFixed(4)));
  const maxM = box.max.toArray().map((v) => Number(v.toFixed(4)));
  const dimensionsMm = [
    Math.max(1, Math.round(size.x * 1000)),
    Math.max(1, Math.round(size.y * 1000)),
    Math.max(1, Math.round(size.z * 1000)),
  ];

  let vertices = 0;
  let triangles = 0;
  let meshCount = 0;
  const matMap = new Map();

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
      triangles += geom.index ? Math.round(geom.index.count / 3) : Math.round(pos.count / 3);
    }
    if (!norm || norm.count === 0) {
      issues.push(`Mesh "${obj.name || meshCount}" is missing vertex normals`);
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (!m) continue;
      const key = m.name || m.uuid;
      if (!matMap.has(key)) {
        matMap.set(key, {
          name: m.name || 'unnamed',
          metalness: typeof m.metalness === 'number' ? Number(m.metalness.toFixed(3)) : null,
          roughness: typeof m.roughness === 'number' ? Number(m.roughness.toFixed(3)) : null,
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
  if (kb > maxKb) {
    issues.push(`GLB size ${kb} KB exceeds budget ${maxKb} KB`);
  }
  if (triangles > maxTris) {
    issues.push(`Triangle count ${triangles} exceeds budget ${maxTris}`);
  }
  if (Array.isArray(expectedDimensionsMm) && expectedDimensionsMm.length === 3) {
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
