import { useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { PackedSplats, SplatMesh, SparkRenderer } from '@sparkjsdev/spark';
import type {
  AppMode,
  BoxAnnotation,
  DraftAnnotation,
  SplatSource,
} from '../types/annotations';
import {
  buildFactorBuffer,
  type SplatBaseBuffers,
} from '../lib/multiplyAnnotations';
import { AnnotationBox } from './AnnotationBox';

interface SplatSceneProps {
  source: SplatSource;
  mode: AppMode;
  annotations: BoxAnnotation[];
  activeBoxes: BoxAnnotation[];
  draft: DraftAnnotation | null;
  onChangeDraft: (next: DraftAnnotation) => void;
}

const _center = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _color = new THREE.Color();

const _flipX = new THREE.Quaternion().setFromAxisAngle(
  new THREE.Vector3(1, 0, 0),
  Math.PI
);

function worldBoxToSplatLocal(box: BoxAnnotation): BoxAnnotation {
  const [x, y, z] = box.center;
  const q = new THREE.Quaternion(...box.quaternion).premultiply(_flipX);
  return {
    ...box,
    // Inverse of splatMesh.rotation.x = Math.PI negates Y and Z
    center: [x, -y, -z],
    quaternion: [q.x, q.y, q.z, q.w],
  };
}

export function SplatScene({
  source,
  mode,
  annotations,
  activeBoxes,
  draft,
  onChangeDraft,
}: SplatSceneProps) {
  const { gl, scene, camera } = useThree();
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const baseRef = useRef<SplatBaseBuffers | null>(null);
  const indexCacheRef = useRef(new Map<string, Int32Array>());

  const [distanceBounds, setDistanceBounds] = useState({
    minDistance: 0.1,
    maxDistance: 500,
  });

  // Initialize SparkRenderer once per WebGLRenderer
  const sparkRenderer = useMemo(() => new SparkRenderer({ renderer: gl }), [gl]);

  useEffect(() => {
    scene.add(sparkRenderer);
    return () => {
      scene.remove(sparkRenderer);
    };
  }, [scene, sparkRenderer]);

  // Initialize SplatMesh using either raw fileBytes (no blob URL) or a same-origin URL
  const splatMesh = useMemo(() => {
    const packed =
      source.kind === 'file'
        ? new PackedSplats({ fileBytes: source.bytes, fileName: source.name })
        : new PackedSplats({ url: source.url });
    const mesh = new SplatMesh({ packedSplats: packed });
    // Flip inverted COLMAP/RDF Gaussian splat scans right-side up
    mesh.rotation.set(Math.PI, 0, 0);
    return mesh;
  }, [source]);

  // Snapshot immutable base buffers and auto-fit the camera once decoded
  useEffect(() => {
    let cancelled = false;
    baseRef.current = null;
    indexCacheRef.current.clear();

    const fitCameraToBounds = (
      min: THREE.Vector3,
      max: THREE.Vector3,
      padding = 1.35
    ) => {
      const size = new THREE.Vector3().subVectors(max, min);
      const center = new THREE.Vector3()
        .addVectors(min, max)
        .multiplyScalar(0.5);
      const radius = Math.max(size.length() * 0.5, 0.1);

      const persp = camera as THREE.PerspectiveCamera;
      const fovRad = THREE.MathUtils.degToRad(persp.fov || 50);
      const dist = (radius / Math.sin(fovRad * 0.5)) * padding;

      const dir = new THREE.Vector3(0.7, 0.55, 0.9).normalize();
      camera.position.copy(center).addScaledVector(dir, dist);
      camera.near = Math.max(dist / 500, 0.01);
      camera.far = Math.max(dist * 25, 200);
      camera.updateProjectionMatrix();

      setDistanceBounds({
        minDistance: Math.max(radius * 0.05, 0.05),
        maxDistance: Math.max(dist * 6, 500),
      });

      if (controlsRef.current) {
        controlsRef.current.target.copy(center);
        controlsRef.current.update();
      }
    };

    const initBase = async () => {
      await splatMesh.initialized;
      if (cancelled || !splatMesh.packedSplats) return;

      const packed = splatMesh.packedSplats;
      const numSplats = packed.numSplats;

      const centers = new Float32Array(numSplats * 3);
      const scales = new Float32Array(numSplats * 3);
      const quats = new Float32Array(numSplats * 4);
      const opacities = new Float32Array(numSplats);
      const baseRGB = new Float32Array(numSplats * 3);

      const min = new THREE.Vector3(Infinity, Infinity, Infinity);
      const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);

      for (let i = 0; i < numSplats; i++) {
        const s = packed.getSplat(i);
        const o3 = i * 3;
        const o4 = i * 4;

        centers[o3] = s.center.x;
        centers[o3 + 1] = s.center.y;
        centers[o3 + 2] = s.center.z;

        scales[o3] = s.scales.x;
        scales[o3 + 1] = s.scales.y;
        scales[o3 + 2] = s.scales.z;

        quats[o4] = s.quaternion.x;
        quats[o4 + 1] = s.quaternion.y;
        quats[o4 + 2] = s.quaternion.z;
        quats[o4 + 3] = s.quaternion.w;

        opacities[i] = s.opacity;

        baseRGB[o3] = s.color.r;
        baseRGB[o3 + 1] = s.color.g;
        baseRGB[o3 + 2] = s.color.b;

        // Account for splatMesh.rotation.x = Math.PI in world/view bounds
        const wx = s.center.x;
        const wy = -s.center.y;
        const wz = -s.center.z;
        if (wx < min.x) min.x = wx;
        if (wy < min.y) min.y = wy;
        if (wz < min.z) min.z = wz;
        if (wx > max.x) max.x = wx;
        if (wy > max.y) max.y = wy;
        if (wz > max.z) max.z = wz;
      }

      baseRef.current = {
        numSplats,
        centers,
        scales,
        quats,
        opacities,
        baseRGB,
      };

      if (numSplats > 0) {
        fitCameraToBounds(min, max, 1.35);
      }
    };

    scene.add(splatMesh);
    initBase();

    return () => {
      cancelled = true;
      scene.remove(splatMesh);
      splatMesh.dispose();
    };
  }, [scene, splatMesh, camera]);

  // Recompute multiplicative lerp tints whenever activeBoxes change
  useEffect(() => {
    const base = baseRef.current;
    const packed = splatMesh.packedSplats;
    if (!base || !packed) return;

    // Always invalidate draft cache since its transform may have changed
    indexCacheRef.current.delete('__draft__');

    const localActiveBoxes = activeBoxes.map(worldBoxToSplatLocal);
    const factorRGB = buildFactorBuffer(
      base.numSplats,
      localActiveBoxes,
      base.centers,
      indexCacheRef.current
    );

    for (let i = 0; i < base.numSplats; i++) {
      const o3 = i * 3;
      const o4 = i * 4;
      _center.set(base.centers[o3], base.centers[o3 + 1], base.centers[o3 + 2]);
      _scale.set(base.scales[o3], base.scales[o3 + 1], base.scales[o3 + 2]);
      _quat.set(
        base.quats[o4],
        base.quats[o4 + 1],
        base.quats[o4 + 2],
        base.quats[o4 + 3]
      );
      _color.setRGB(
        THREE.MathUtils.clamp(base.baseRGB[o3] * factorRGB[o3], 0, 1),
        THREE.MathUtils.clamp(base.baseRGB[o3 + 1] * factorRGB[o3 + 1], 0, 1),
        THREE.MathUtils.clamp(base.baseRGB[o3 + 2] * factorRGB[o3 + 2], 0, 1)
      );

      packed.setSplat(i, _center, _scale, _quat, base.opacities[i], _color);
    }

    packed.needsUpdate = true;
  }, [activeBoxes, splatMesh]);

  const setOrbitEnabled = (enabled: boolean) => {
    if (controlsRef.current) controlsRef.current.enabled = enabled;
  };

  return (
    <>
      <ambientLight intensity={0.6} />
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enableRotate
        enableZoom
        enablePan
        minDistance={distanceBounds.minDistance}
        maxDistance={distanceBounds.maxDistance}
      />

      {mode === 'create' && draft ? (
        <AnnotationBox
          box={draft}
          editable
          onDraggingChange={(dragging) => setOrbitEnabled(!dragging)}
          onChange={onChangeDraft}
        />
      ) : (
        annotations
          .filter((a) => a.enabled)
          .map((box) => <AnnotationBox key={box.id} box={box} editable={false} />)
      )}
    </>
  );
}