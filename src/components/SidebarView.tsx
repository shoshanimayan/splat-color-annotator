import type { BoxAnnotation } from '../types/annotations';

interface SidebarViewProps {
  annotations: BoxAnnotation[];
  onToggle: (id: string) => void;
  onEdit: (annotation: BoxAnnotation) => void;
  onDelete: (id: string) => void;
  onStartCreate: () => void;
  onChangeModel: () => void;
}

export function SidebarView({
  annotations,
  onToggle,
  onEdit,
  onDelete,
  onStartCreate,
  onChangeModel,
}: SidebarViewProps) {
  return (
    <aside className="flex h-full w-[18%] min-w-[230px] max-w-[320px] shrink-0 flex-col border-l border-zinc-800 bg-zinc-900 text-zinc-100">
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Annotations
        </span>
        <button
          type="button"
          onClick={onChangeModel}
          className="text-[11px] text-zinc-400 transition hover:text-zinc-200"
        >
          Model
        </button>
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
        {annotations.length === 0 ? (
          <p className="py-8 text-center text-xs text-zinc-500">
            No annotations yet
          </p>
        ) : (
          annotations.map((ann) => (
            <div
              key={ann.id}
              className={`flex items-center gap-1 rounded-lg border p-1 transition ${
                ann.enabled
                  ? 'border-zinc-700 bg-zinc-800/90 text-zinc-100'
                  : 'border-zinc-800/70 bg-zinc-950/50 text-zinc-500'
              }`}
            >
              <button
                type="button"
                onClick={() => onToggle(ann.id)}
                className="flex min-w-0 flex-1 items-center gap-2 rounded px-1.5 py-1.5 text-left text-xs transition hover:text-zinc-100"
                title={ann.enabled ? 'Hide annotation' : 'Show annotation'}
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-sm border border-white/20"
                  style={{
                    backgroundColor: ann.color,
                    opacity: ann.enabled ? 1 : 0.3,
                  }}
                />
                <span className="flex-1 truncate font-medium">
                  {ann.label || 'Untitled'}
                </span>
                <span className="text-[10px] uppercase">
                  {ann.enabled ? 'On' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onEdit(ann)}
                aria-label={`Edit ${ann.label || 'annotation'}`}
                title="Edit"
                className="rounded px-1.5 py-1 text-[11px] text-zinc-400 transition hover:bg-zinc-700/70 hover:text-sky-300"
              >
                Edit
              </button>

              <button
                type="button"
                onClick={() => onDelete(ann.id)}
                aria-label={`Delete ${ann.label || 'annotation'}`}
                title="Delete"
                className="rounded px-1.5 py-1 text-[11px] text-zinc-400 transition hover:bg-red-500/20 hover:text-red-400"
              >
                Del
              </button>
            </div>
          ))
        )}
      </div>

      <div className="border-t border-zinc-800 p-2.5">
        <button
          type="button"
          onClick={onStartCreate}
          className="w-full rounded-lg bg-sky-500 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-sky-400"
        >
          Add Annotation
        </button>
      </div>
    </aside>
  );
}