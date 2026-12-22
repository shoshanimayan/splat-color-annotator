import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { TransformControls } from '@react-three/drei';
import type { ComponentRef } from 'react';
import type { BoxAnnotation, DraftAnnotation } from '../types/annotations';

interface AnnotationBoxProps {
  box: BoxAnnotation | DraftAnnotation;
  editable: boolean;
  onDraggingChange?: (dragging: boolean) => void;
  onChange?: (next: DraftAnnotation) => void;
}

export function AnnotationBox({
  box,
  editable,
  onDraggingChange,
  onChange,
}: AnnotationBoxProps) {
  const meshRef = useRef<THREE.Mesh | null>(null);
  const controlsRef = useRef<ComponentRef<typeof TransformControls> | null>(null);
  const [gizmoTarget, setGizmoTarget] = useState<THREE.Mesh | null>(null);

  const quat = useMemo(
    () => new THREE.Quaternion(...box.quaternion),
    [box.quaternion]
  );

  const handleMeshRef = useCallback((node: THREE.Mesh | null) => {
    meshRef.current = node;
    setGizmoTarget(node);
  }, []);

  // Keep the mesh transform synced when Scale / Rotation sliders change
  useEffect(() => {
    const m = meshRef.current;
    if (!m) return;
    m.position.set(...box.center);
    m.scale.set(...box.size);
    m.quaternion.copy(quat);
  }, [box.center, box.size, quat]);

  // Strip plane quads, center handles, and extra helper lines so only X/Y/Z arrows show
  useEffect(() => {
    const ctrl = controlsRef.current as unknown as {
      getHelper?: () => THREE.Object3D;
      _gizmo?: THREE.Object3D;
    } | null;
    if (!ctrl || !editable) return;

    const root = ctrl.getHelper?.() ?? ctrl._gizmo;
    if (!root) return;

    root.traverse((obj) => {
      const name = obj.name.toLowerCase();
      const isPlane = name.includes('xy') || name.includes('yz') || name.includes('xz');
      const isOriginOrHelper =
        name === 'e' ||
        name.includes('origin') ||
        name.includes('helper') ||
        name.includes('start') ||
        name.includes('end');

      if (isPlane || isOriginOrHelper) {
        obj.visible = false;
      }
    });
  }, [editable, gizmoTarget]);

  const commitPosition = () => {
    const m = meshRef.current;
    if (!m || !onChange) return;
    onChange({
      ...box,
      center: [m.position.x, m.position.y, m.position.z],
    });
  };

  return (
    <>
      <mesh ref={handleMeshRef}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial
          color={box.color}
          transparent
          opacity={editable ? 0.2 : 0.08}
          depthWrite={false}
          wireframe={!editable}
        />
      </mesh>

      {editable && gizmoTarget && (
        <TransformControls
          ref={controlsRef}
          object={gizmoTarget}
          mode="translate"
          space="world"
          showX
          showY
          showZ
          onMouseDown={() => onDraggingChange?.(true)}
          onMouseUp={() => {
            onDraggingChange?.(false);
            commitPosition();
          }}
        />
      )}
    </>
  );
}