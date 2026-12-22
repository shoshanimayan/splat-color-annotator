import type { ChangeEvent } from 'react';

interface ModelPickerProps {
  onSelectFile: (file: File) => void;
}

const ACCEPTED = '.ply,.splat,.spz,.ksplat,.sog,.rad';

export function ModelPicker({ onSelectFile }: ModelPickerProps) {
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onSelectFile(file);
  };

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-zinc-950 p-6 text-zinc-100">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-8 text-center shadow-xl">
        <h1 className="text-lg font-semibold">Load Gaussian Splat</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Select a Gaussian Splat <code className="text-zinc-200">.ply</code> (or{' '}
          <code className="text-zinc-200">.spz</code>,{' '}
          <code className="text-zinc-200">.splat</code>,{' '}
          <code className="text-zinc-200">.ksplat</code>) to start annotating.
        </p>

        <label className="mt-6 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-950/70 px-4 py-8 text-sm transition hover:border-sky-400">
          <span className="font-medium text-sky-400">Choose a model file</span>
          <span className="mt-1 text-xs text-zinc-500">{ACCEPTED}</span>
          <input
            type="file"
            accept={ACCEPTED}
            onChange={handleChange}
            className="hidden"
          />
        </label>

       
      </div>
    </div>
  );
}