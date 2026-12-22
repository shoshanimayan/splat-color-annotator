import { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import type {
  AppMode,
  BoxAnnotation,
  DraftAnnotation,
  SplatSource,
} from './types/annotations';
import { ModelPicker } from './components/ModelPicker';
import { SidebarView } from './components/SidebarView';
import { SidebarCreate } from './components/SidebarCreate';
import { SplatScene } from './components/SplatScene';

const makeDefaultDraft = (index: number): DraftAnnotation => ({
  label: `Annotation ${index}`,
  center: [0, 0, 0],
  size: [1, 1, 1],
  quaternion: [0, 0, 0, 1],
  color: '#f59e0b',
  strength: 0.65,
});

const turnAllOff = (list: BoxAnnotation[]): BoxAnnotation[] =>
  list.map((a) => ({ ...a, enabled: false }));

export default function App() {
  const [source, setSource] = useState<SplatSource | null>(null);
  const [mode, setMode] = useState<AppMode>('view');
  const [annotations, setAnnotations] = useState<BoxAnnotation[]>([]);
  const [draft, setDraft] = useState<DraftAnnotation | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleSelectFile = async (file: File) => {
    const bytes = new Uint8Array(await file.arrayBuffer());
    setAnnotations([]);
    setDraft(null);
    setEditingId(null);
    setMode('view');
    setSource({ kind: 'file', name: file.name, bytes });
  };

  const startCreate = () => {
    setEditingId(null);
    setDraft(makeDefaultDraft(annotations.length + 1));
    setMode('create');
  };

  const startEdit = (ann: BoxAnnotation) => {
    setEditingId(ann.id);
    setDraft({
      label: ann.label,
      center: [...ann.center],
      size: [...ann.size],
      quaternion: [...ann.quaternion],
      color: ann.color,
      strength: ann.strength,
    });
    setMode('create');
  };

  const deleteAnnotation = (id: string) => {
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
    if (editingId === id) {
      setEditingId(null);
      setDraft(null);
      setMode('view');
    }
  };

  const cancelCreate = () => {
    setAnnotations((prev) => turnAllOff(prev));
    setEditingId(null);
    setDraft(null);
    setMode('view');
  };

  const acceptCreate = () => {
    if (!draft) return;

    if (editingId) {
      // Update existing annotation in place and turn all annotations off
      setAnnotations((prev) =>
        prev.map((a) =>
          a.id === editingId
            ? {
                ...a,
                ...draft,
                label: draft.label.trim() || a.label,
                enabled: false,
              }
            : { ...a, enabled: false }
        )
      );
    } else {
      const created: BoxAnnotation = {
        ...draft,
        id: crypto.randomUUID(),
        label: draft.label.trim() || `Annotation ${annotations.length + 1}`,
        enabled: false,
      };
      setAnnotations((prev) => [...turnAllOff(prev), created]);
    }

    setEditingId(null);
    setDraft(null);
    setMode('view');
  };

  const toggleAnnotation = (id: string) => {
    setAnnotations((prev) =>
      prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a))
    );
  };

  if (!source) {
    return (
      <ModelPicker
        onSelectFile={handleSelectFile}
      />
    );
  }

  // In create mode, all other annotations are disabled and only the draft is active.
  // In view mode, only enabled annotations are active (and overlapping active ones multiply).
  const activeBoxes: BoxAnnotation[] =
    mode === 'create'
      ? draft
        ? [{ ...draft, id: '__draft__', enabled: true }]
        : []
      : annotations.filter((a) => a.enabled);

  return (
    <main className="flex h-dvh w-screen overflow-hidden bg-zinc-950">
      <div className="relative h-full min-h-0 min-w-0 flex-1 overflow-hidden">
        <Canvas
          className="block h-full w-full"
          camera={{ position: [2, 2, 3], fov: 50 }}
          gl={{ antialias: true }}
        >
          <SplatScene
            source={source}
            mode={mode}
            annotations={annotations}
            activeBoxes={activeBoxes}
            draft={draft}
            onChangeDraft={setDraft}
          />
        </Canvas>
      </div>

      {mode === 'view' ? (
        <SidebarView
          annotations={annotations}
          onToggle={toggleAnnotation}
          onEdit={startEdit}
          onDelete={deleteAnnotation}
          onStartCreate={startCreate}
          onChangeModel={() => setSource(null)}
        />
      ) : (
        draft && (
          <SidebarCreate
            draft={draft}
            isEditing={editingId !== null}
            onChangeDraft={setDraft}
            onCancel={cancelCreate}
            onAccept={acceptCreate}
          />
        )
      )}
    </main>
  );
}