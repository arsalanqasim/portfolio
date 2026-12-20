// Only these local states can drive Anton. Chat text never becomes scene commands.
export const CLIPS = {
  idle: 'Idle',
  wave: 'Wave',
  quickdraw: 'QuickDraw',
} as const;

export type CharacterState = keyof typeof CLIPS;

export interface Performance {
  state: CharacterState;
  id: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export const DURATIONS: Record<CharacterState, number> = {
  idle: 6000,
  wave: 2800,
  quickdraw: 3800,
};

// Playback timestamp (ms) in the QuickDraw clip when the revolver fires.
// Adjust to match Blender's exact exported shotTimeSec if needed.
export const QUICKDRAW_SHOT_MS = 1150;

export const WAVE_MESSAGES = ['Hi', 'My name is Anton', 'Ask me'] as const;
