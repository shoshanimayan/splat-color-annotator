import { useMemo } from 'react';
import * as THREE from 'three';
import { HexColorInput, HexColorPicker } from 'react-colorful';
import type { DraftAnnotation } from '../types/annotations';

interface SidebarCreateProps {
  draft: DraftAnnotation;
  isEditing?: boolean;
  onChangeDraft: (next: DraftAnnotation) => void;
  onCancel: () => void;
  onAccept: () => void;
}

const RAD2DEG = 180 / Math.PI;
const DEG2RAD = Math.PI / 180;

export function SidebarCreate({
  draft,
  isEditing,
  onChangeDraft,
  onCancel,
  onAccept,
}: SidebarCreateProps) {
  // Derive Euler degrees from quaternion for slider display
  const eulerDeg = useMemo(() => {
    const q = new THREE.Quaternion(...draft.quaternion);
    const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
    return {
      x: Math.round(e.x * RAD2DEG),
      y: Math.round(e.y * RAD2DEG),
      z: Math.round(e.z * RAD2DEG),
    };
  }, [draft.quaternion]);

  const setScaleAxis = (axis: 0 | 1 | 2, value: number) => {
    const next: [number, number, number] = [...draft.size];
    next[axis] = Math.max(0.05, value);
    onChangeDraft({ ...draft, size: next });
  };

  const setRotationAxis = (axis: 'x' | 'y' | 'z', deg: number) => {
    const nextEuler = new THREE.Euler(
      (axis === 'x' ? deg : eulerDeg.x) * DEG2RAD,
      (axis === 'y' ? deg : eulerDeg.y) * DEG2RAD,
      (axis === 'z' ? deg : eulerDeg.z) * DEG2RAD,
      'XYZ'
    );
    const q = new THREE.Quaternion().setFromEuler(nextEuler);
    onChangeDraft({
      ...draft,
      quaternion: [q.x, q.y, q.z, q.w],
    });
  };

  return (
    <aside className="flex h-full w-[18%] min-w-[230px] max-w-[320px] shrink-0 flex-col border-l border-zinc-800 bg-zinc-900 text-zinc-100">
      <div className="border-b border-zinc-800 px-3 py-2.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-sky-400">
            {isEditing ? 'Edit Annotation' : 'New Annotation'}
        </span>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-3 text-xs">
        <div>
          <label className="mb-1 block text-zinc-400">Label</label>
          <input
            type="text"
            value={draft.label}
            placeholder="e.g. Damaged edge"
            onChange={(e) => onChangeDraft({ ...draft, label: e.target.value })}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-zinc-100 outline-none focus:border-sky-400"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-zinc-400">
            <label>Color</label>
            <div className="flex items-center gap-1.5">
              <span
                className="h-4 w-4 rounded border border-white/20"
                style={{ backgroundColor: draft.color }}
              />
              <HexColorInput
                prefixed
                color={draft.color}
                onChange={(color) => onChangeDraft({ ...draft, color })}
                className="w-20 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 font-mono text-[11px] text-zinc-100 outline-none focus:border-sky-400"
              />
            </div>
          </div>

          <div className="[&_.react-colorful]:h-32 [&_.react-colorful]:w-full [&_.react-colorful__saturation]:rounded-t-lg [&_.react-colorful__hue]:rounded-b-lg">
            <HexColorPicker
              color={draft.color}
              onChange={(color) => onChangeDraft({ ...draft, color })}
            />
          </div>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-zinc-400">
            <span>Tint Strength</span>
            <span className="tabular-nums">{draft.strength.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={draft.strength}
            onChange={(e) =>
              onChangeDraft({ ...draft, strength: Number(e.target.value) })
            }
            className="w-full accent-sky-400"
          />
        </div>

        {/* Scale Controls */}
        <div className="space-y-2 border-t border-zinc-800 pt-3">
          <span className="block font-medium text-zinc-300">Scale</span>
          {(['X', 'Y', 'Z'] as const).map((label, idx) => (
            <div key={label} className="flex items-center gap-2 text-zinc-400">
              <span className="w-3 font-mono text-[11px]">{label}</span>
              <input
                type="range"
                min={0.1}
                max={10}
                step={0.1}
                value={draft.size[idx as 0 | 1 | 2]}
                onChange={(e) =>
                  setScaleAxis(idx as 0 | 1 | 2, Number(e.target.value))
                }
                className="flex-1 accent-sky-400"
              />
              <span className="w-8 text-right tabular-nums text-[11px]">
                {draft.size[idx as 0 | 1 | 2].toFixed(1)}
              </span>
            </div>
          ))}
        </div>

        {/* Rotation Controls */}
        <div className="space-y-2 border-t border-zinc-800 pt-3">
          <span className="block font-medium text-zinc-300">Rotation (°)</span>
          {(['x', 'y', 'z'] as const).map((axis) => (
            <div key={axis} className="flex items-center gap-2 text-zinc-400">
              <span className="w-3 font-mono text-[11px] uppercase">{axis}</span>
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={eulerDeg[axis]}
                onChange={(e) => setRotationAxis(axis, Number(e.target.value))}
                className="flex-1 accent-sky-400"
              />
              <span className="w-9 text-right tabular-nums text-[11px]">
                {eulerDeg[axis]}°
              </span>
            </div>
          ))}
        </div>

        <p className="rounded-lg bg-zinc-950/70 p-2 text-[11px] leading-relaxed text-zinc-400">
          Use the X / Y / Z arrows on the cube to move it.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-zinc-800 p-2.5">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-zinc-700 bg-zinc-800 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700"
        >
          Cancel
        </button>
        <button
            type="button"
            onClick={onAccept}
            className="rounded-lg bg-emerald-400 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-300"
            >
            {isEditing ? 'Save' : 'Accept'}
        </button>
      </div>
    </aside>
  );
}