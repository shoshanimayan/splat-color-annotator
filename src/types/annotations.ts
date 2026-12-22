export type AppMode = 'view' | 'create';

export type SplatSource =
  | { kind: 'file'; name: string; bytes: Uint8Array }
  | { kind: 'url'; name: string; url: string };

export interface BoxAnnotation {
  id: string;
  label: string;
  center: [number, number, number];
  size: [number, number, number];
  quaternion: [number, number, number, number];
  color: string; // hex
  strength: number; // 0..1
  enabled: boolean;
}

export type DraftAnnotation = Omit<BoxAnnotation, 'id' | 'enabled'>;