/** What a person in the room is doing. */
export type CrowdRole = 'joystick' | 'watcher' | 'pinball' | 'hockey' | 'claw' | 'walker';

/** Where a person stands: in front of a cabinet in a wall row, or at an exact spot. */
export type CrowdPlace =
  | { readonly kind: 'row'; readonly side: number; readonly slot: number; readonly dx?: number; readonly dz?: number }
  | { readonly kind: 'at'; readonly x: number; readonly z: number; readonly turn: number };

/** One person: proportions, clothes, hair and what they are doing. */
export interface CrowdSpec {
  readonly role: CrowdRole;
  readonly place: CrowdPlace;
  /** Body height in metres (children about 1.25, adults 1.6 to 1.9). */
  readonly height: number;
  readonly skin: string;
  readonly hair: string;
  readonly hairStyle: 'short' | 'long' | 'cap' | 'bun' | 'none';
  readonly top: string;
  readonly bottom: string;
  readonly backpack?: string;
  /** Offsets the animation so nobody moves in step. */
  readonly phase: number;
}

/** The people in the room: eleven, so it feels busy without costing much (about six meshes each). */
export const CROWD: readonly CrowdSpec[] = [
  { role: 'joystick', place: { kind: 'row', side: -1, slot: 3 }, height: 1.78, skin: '#E2B48C', hair: '#2A1A10', hairStyle: 'short', top: '#3B49DF', bottom: '#20243A', phase: 0.3 },
  { role: 'watcher', place: { kind: 'row', side: -1, slot: 3, dx: 0.65, dz: 0.45 }, height: 1.3, skin: '#F1C7A0', hair: '#C9822A', hairStyle: 'short', top: '#FFC700', bottom: '#2A2F55', backpack: '#CC004B', phase: 1.7 },
  { role: 'joystick', place: { kind: 'row', side: -1, slot: 1 }, height: 1.66, skin: '#8A5A3A', hair: '#120A06', hairStyle: 'bun', top: '#CC004B', bottom: '#1E1A2E', phase: 2.4 },
  { role: 'joystick', place: { kind: 'row', side: 1, slot: 1 }, height: 1.84, skin: '#C68B5E', hair: '#1A120C', hairStyle: 'cap', top: '#05A870', bottom: '#2A2F55', backpack: '#18E0E0', phase: 3.1 },
  { role: 'joystick', place: { kind: 'row', side: -1, slot: 2, dz: -0.3 }, height: 1.72, skin: '#D9A077', hair: '#0E0A08', hairStyle: 'short', top: '#18E0E0', bottom: '#20243A', phase: 0.9 },
  { role: 'joystick', place: { kind: 'row', side: -1, slot: 2, dz: 0.3 }, height: 1.24, skin: '#D9A077', hair: '#0E0A08', hairStyle: 'cap', top: '#FF2A6D', bottom: '#2A2F55', phase: 2.0 },
  { role: 'claw', place: { kind: 'row', side: 1, slot: 2 }, height: 1.2, skin: '#F1C7A0', hair: '#7A4A2A', hairStyle: 'bun', top: '#FFC700', bottom: '#8A3BFF', phase: 1.2 },
  { role: 'pinball', place: { kind: 'row', side: 1, slot: 3 }, height: 1.74, skin: '#A87450', hair: '#1A120C', hairStyle: 'short', top: '#CC004B', bottom: '#1E1A2E', phase: 3.7 },
  { role: 'hockey', place: { kind: 'at', x: 2.9, z: -1.9, turn: Math.PI }, height: 1.8, skin: '#E2B48C', hair: '#3A2418', hairStyle: 'short', top: '#3B49DF', bottom: '#20243A', phase: 0.5 },
  { role: 'hockey', place: { kind: 'at', x: 2.9, z: -4.95, turn: 0 }, height: 1.62, skin: '#7A4B2F', hair: '#0E0A08', hairStyle: 'bun', top: '#05FFA1', bottom: '#1E1A2E', phase: 2.9 },
  { role: 'walker', place: { kind: 'at', x: -0.7, z: 0.8, turn: Math.PI }, height: 1.7, skin: '#F1C7A0', hair: '#4A3020', hairStyle: 'short', top: '#EDEDF8', bottom: '#3B49DF', backpack: '#FFC700', phase: 0 },
];
