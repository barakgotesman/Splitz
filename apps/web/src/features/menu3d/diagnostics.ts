import { RoomBuildError } from '../../rendering/room/buildError';
import type { RoomCapabilities } from './fallback';

/** Why the classic Home is shown instead of the room. */
export type FallbackReason = 'webgl-missing' | 'renderer-failed' | 'reduced-motion' | 'forced-colors';

/** What went wrong when the renderer failed. */
export interface RoomFailure {
  /** The build step it failed in ("first-render", "shell", ...), or "runtime" for a later error. */
  readonly stage: string;
  /** The error message. */
  readonly message: string;
  /** The first lines of the stack, for a bug report. */
  readonly stack: string;
}

/** Everything the diagnostics record about this visit. */
export interface DiagnosticsLog {
  /** The reason the classic Home is showing, or null while the room runs. */
  readonly reason: FallbackReason | null;
  /** The renderer failure, if there was one. */
  readonly failure: RoomFailure | null;
  /** Short notes in order: a reduced scene was used, the context was lost, and so on. */
  readonly notes: readonly string[];
}

/** The GPU facts the report lists. */
export interface GpuInfo {
  readonly webgl1: boolean;
  readonly webgl2: boolean;
  readonly vendor: string;
  readonly renderer: string;
  readonly unmaskedVendor: string;
  readonly unmaskedRenderer: string;
  readonly maxTextureSize: number;
  readonly maxTextureImageUnits: number;
  readonly maxVertexTextureImageUnits: number;
  readonly maxVaryingVectors: number;
  /** True when fragment shaders have high precision floats; null when unknown. */
  readonly fragmentHighp: boolean | null;
  readonly maxAnisotropy: number | null;
}

/** The device and the player's settings. */
export interface EnvironmentInfo {
  readonly userAgent: string;
  readonly hardwareConcurrency: number | null;
  readonly deviceMemory: number | null;
  readonly devicePixelRatio: number;
  readonly screen: readonly [number, number];
  readonly window: readonly [number, number];
  readonly reducedMotion: boolean;
  readonly forcedColors: boolean;
  readonly lowPower: boolean;
  readonly mobile: boolean;
}

const EMPTY: DiagnosticsLog = { reason: null, failure: null, notes: [] };
let log: DiagnosticsLog = EMPTY;
const listeners = new Set<() => void>();

/**
 * Publishes a new log to everyone listening (the debug panel).
 * @param next - The new log.
 * @returns Nothing.
 */
function publish(next: DiagnosticsLog): void {
  log = next;
  listeners.forEach((listener) => listener());
}

/**
 * Works out why the classic Home is showing. WebGL missing comes first, then a renderer that
 * failed, then the player's own settings.
 * @param caps - What is known about the browser and the settings.
 * @returns The reason, or null when the room can run.
 */
export function fallbackReason(caps: RoomCapabilities): FallbackReason | null {
  if (!caps.webgl) return 'webgl-missing';
  if (caps.rendererFailed) return 'renderer-failed';
  if (caps.reducedMotion) return 'reduced-motion';
  if (caps.forcedColors) return 'forced-colors';
  return null;
}

/**
 * Turns anything that was thrown into a record: the build step (when the room's own error says it), the message and a short stack.
 * @param error - The thrown value.
 * @returns The failure record.
 */
export function describeFailure(error: unknown): RoomFailure {
  const stage = error instanceof RoomBuildError ? error.stage : 'runtime';
  const inner = error instanceof RoomBuildError ? error.original : error;
  const message = inner instanceof Error ? `${inner.name}: ${inner.message}` : String(inner);
  const stack = inner instanceof Error && inner.stack ? inner.stack.split('\n').slice(0, 6).join('\n') : '';
  return { stage, message, stack };
}

/**
 * Records why the classic Home is showing.
 * @param reason - The reason, or null when the room can run.
 * @returns Nothing.
 */
export function recordFallbackReason(reason: FallbackReason | null): void {
  if (reason !== log.reason) publish({ ...log, reason });
}

/**
 * Records that the renderer failed, with the error text and where in the build it happened.
 * @param error - The thrown value.
 * @returns Nothing.
 */
export function recordRendererFailure(error: unknown): void {
  publish({ ...log, reason: 'renderer-failed', failure: describeFailure(error) });
}

/**
 * Adds a short note (a reduced scene was used, the context was lost or restored).
 * @param note - The note.
 * @returns Nothing.
 */
export function recordNote(note: string): void {
  publish({ ...log, notes: [...log.notes, note].slice(-20) });
}

/**
 * Forgets everything (for tests).
 * @returns Nothing.
 */
export function resetDiagnostics(): void {
  publish(EMPTY);
}

/**
 * Subscribes to changes (shape required by `useSyncExternalStore`).
 * @param listener - Called after every change.
 * @returns A function that removes the subscription.
 */
export function subscribeDiagnostics(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Reads the current log (shape required by `useSyncExternalStore`).
 * @returns The log.
 */
export function getDiagnostics(): DiagnosticsLog {
  return log;
}

/**
 * Formats a yes/no or unknown value for the report.
 * @param value - The value.
 * @returns "yes", "no" or "unknown".
 */
function yn(value: boolean | null): string {
  return value === null ? 'unknown' : value ? 'yes' : 'no';
}

/**
 * Builds the plain-text report the owner can paste into a bug report.
 * @param log - What was recorded.
 * @param env - The device and settings.
 * @param gpu - The GPU facts, or null when WebGL is not available.
 * @returns The report text.
 */
export function formatReport(log: DiagnosticsLog, env: EnvironmentInfo, gpu: GpuInfo | null): string {
  const lines: string[] = ['Splitz room diagnostics'];
  lines.push(`Fallback reason: ${log.reason ?? 'none (room is running)'}`);
  if (log.failure) {
    lines.push(`Failed in: ${log.failure.stage}`, `Error: ${log.failure.message}`);
    if (log.failure.stack) lines.push('Stack:', log.failure.stack);
  }
  if (log.notes.length > 0) lines.push('Notes:', ...log.notes.map((note) => `- ${note}`));
  lines.push(
    '',
    `User agent: ${env.userAgent}`,
    `CPU cores: ${env.hardwareConcurrency ?? 'unknown'}`,
    `Device memory (GB): ${env.deviceMemory ?? 'unknown'}`,
    `Pixel ratio: ${env.devicePixelRatio}`,
    `Screen: ${env.screen[0]}x${env.screen[1]}`,
    `Window: ${env.window[0]}x${env.window[1]}`,
    `Reduced motion: ${yn(env.reducedMotion)}`,
    `Forced colors / more contrast: ${yn(env.forcedColors)}`,
    `Low-power tier: ${yn(env.lowPower)}`,
    `Mobile: ${yn(env.mobile)}`,
    '',
  );
  if (!gpu) {
    lines.push('WebGL: not available');
  } else {
    lines.push(
      `WebGL2: ${yn(gpu.webgl2)}`,
      `WebGL1: ${yn(gpu.webgl1)}`,
      `Vendor: ${gpu.vendor}`,
      `Renderer: ${gpu.renderer}`,
      `Unmasked vendor: ${gpu.unmaskedVendor || 'not exposed'}`,
      `Unmasked renderer: ${gpu.unmaskedRenderer || 'not exposed'}`,
      `MAX_TEXTURE_SIZE: ${gpu.maxTextureSize}`,
      `MAX_TEXTURE_IMAGE_UNITS: ${gpu.maxTextureImageUnits}`,
      `MAX_VERTEX_TEXTURE_IMAGE_UNITS: ${gpu.maxVertexTextureImageUnits}`,
      `MAX_VARYING_VECTORS: ${gpu.maxVaryingVectors}`,
      `Fragment highp: ${yn(gpu.fragmentHighp)}`,
      `Max anisotropy: ${gpu.maxAnisotropy ?? 'not supported'}`,
    );
  }
  return lines.join('\n');
}
