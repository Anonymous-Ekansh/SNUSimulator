export interface RectLike { x0: number; z0: number; x1: number; z1: number; }

export interface RoomDef {
  code: string;
  name: string;
  kind: import('./builder').RoomKind;
  /** Optional per-room template variation (for example 'single' or 'shared'). */
  variant?: string;
  /** Larger teaching / special room. */
  large?: boolean;
}

export interface FloorSpec {
  level: number;
  rooms: RoomDef[];
  corridorLabel?: string;
}
