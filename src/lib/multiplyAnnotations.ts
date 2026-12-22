import * as THREE from 'three';
import type { BoxAnnotation } from '../types/annotations';

export interface SplatBaseBuffers {
  numSplats: number;
  centers: Float32Array; // [x,y,z, ...]
  scales: Float32Array;  // [sx,sy,sz, ...]
  quats: Float32Array;   // [x,y,z,w, ...]
  opacities: Float32Array;
  baseRGB: Float32Array; // immutable original colors [r,g,b, ...]
}

const _delta = new THREE.Vector3();
const _invQuat = new THREE.Quaternion();
const _tmpColor = new THREE.Color();

/** Compute the per-channel multiplier: lerp(1.0, boxColor, strength) */
export function getBoxTintFactor(box: BoxAnnotation): [number, number, number] {
  _tmpColor.set(box.color);
  const s = THREE.MathUtils.clamp(box.strength, 0, 1);
  return [
    1.0 + (_tmpColor.r - 1.0) * s,
    1.0 + (_tmpColor.g - 1.0) * s,
    1.0 + (_tmpColor.b - 1.0) * s,
  ];
}

/** Find all splat indices inside an oriented bounding box (OBB) */
export function computeBoxIndices(
  box: BoxAnnotation,
  centers: Float32Array,
  numSplats: number
): Int32Array {
  const hits: number[] = [];
  const [cx, cy, cz] = box.center;
  const hx = box.size[0] * 0.5;
  const hy = box.size[1] * 0.5;
  const hz = box.size[2] * 0.5;

  _invQuat.set(...box.quaternion).invert();

  for (let i = 0; i < numSplats; i++) {
    const o = i * 3;
    _delta.set(centers[o] - cx, centers[o + 1] - cy, centers[o + 2] - cz);
    _delta.applyQuaternion(_invQuat);

    if (
      Math.abs(_delta.x) <= hx &&
      Math.abs(_delta.y) <= hy &&
      Math.abs(_delta.z) <= hz
    ) {
      hits.push(i);
    }
  }

  return Int32Array.from(hits);
}

/**
 * Rebuild factorRGB cleanly from baseRGB + currently active boxes.
 * Guarantees zero floating-point drift and zero divide-by-zero issues
 * when boxes are toggled off or strength is 1.0.
 */
export function buildFactorBuffer(
  numSplats: number,
  activeBoxes: BoxAnnotation[],
  centers: Float32Array,
  indexCache: Map<string, Int32Array>
): Float32Array {
  const factorRGB = new Float32Array(numSplats * 3);
  factorRGB.fill(1.0);

  for (const box of activeBoxes) {
    let indices = indexCache.get(box.id);
    if (!indices) {
      indices = computeBoxIndices(box, centers, numSplats);
      indexCache.set(box.id, indices);
    }

    const [fr, fg, fb] = getBoxTintFactor(box);
    for (let k = 0; k < indices.length; k++) {
      const o = indices[k] * 3;
      factorRGB[o] *= fr;
      factorRGB[o + 1] *= fg;
      factorRGB[o + 2] *= fb;
    }
  }

  return factorRGB;
}