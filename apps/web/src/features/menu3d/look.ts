import { MENU3D_CONFIG } from './config';

const LOOK = MENU3D_CONFIG.look;

/** Where the player is looking: a turn to the side and how fast it is still turning. */
export interface LookState {
  /** Angle from straight ahead in radians; positive is right. */
  readonly yaw: number;
  /** Turning speed in radians per millisecond (zero when at rest). */
  readonly velocity: number;
}

/** Looking straight ahead, at rest. */
export const LOOK_REST: LookState = { yaw: 0, velocity: 0 };

/**
 * Keeps a yaw inside what looking around allows.
 * @param yaw - Angle in radians.
 * @returns The angle limited to plus or minus the configured maximum.
 */
export function clampYaw(yaw: number): number {
  return Math.min(LOOK.maxYaw, Math.max(-LOOK.maxYaw, yaw));
}

/**
 * The horizontal field of view for a vertical one and a viewport shape.
 * @param verticalFovDeg - Vertical field of view in degrees.
 * @param aspect - Viewport width divided by height.
 * @returns The horizontal field of view in radians.
 */
export function horizontalFov(verticalFovDeg: number, aspect: number): number {
  return 2 * Math.atan(Math.tan((verticalFovDeg * Math.PI) / 360) * Math.max(aspect, 0.1));
}

/**
 * Converts a horizontal finger movement into a turn. The room follows the finger: dragging right
 * brings what was on the left into view, so the camera turns left. One full canvas width of drag
 * turns the view by one horizontal field of view.
 * @param dxPx - Finger movement in CSS pixels (right is positive).
 * @param widthPx - Canvas width in CSS pixels.
 * @param hfov - Horizontal field of view in radians.
 * @returns The change of yaw in radians.
 */
export function dragToYaw(dxPx: number, widthPx: number, hfov: number): number {
  if (widthPx <= 0) return 0;
  return -(dxPx / widthPx) * hfov;
}

/**
 * Applies a drag to the look state. A drag stops any fling in progress.
 * @param state - Current look.
 * @param deltaYaw - Change of yaw from {@link dragToYaw}.
 * @returns The new look, at rest and inside the limits.
 */
export function dragLook(state: LookState, deltaYaw: number): LookState {
  return { yaw: clampYaw(state.yaw + deltaYaw), velocity: 0 };
}

/**
 * Turns the speed of a finger release into a fling.
 * @param state - Current look.
 * @param velocityPxPerMs - Finger speed at release (right is positive).
 * @param widthPx - Canvas width in CSS pixels.
 * @param hfov - Horizontal field of view in radians.
 * @returns The look with the fling speed set.
 */
export function releaseLook(state: LookState, velocityPxPerMs: number, widthPx: number, hfov: number): LookState {
  const velocity = dragToYaw(velocityPxPerMs, widthPx, hfov) * LOOK.flingGain;
  return { yaw: state.yaw, velocity: Math.abs(velocity) < LOOK.minVelocity ? 0 : velocity };
}

/**
 * Advances a fling by one time step: the turn continues and slows down smoothly (exponential
 * friction), and stops dead at the limit instead of bouncing.
 * @param state - Current look.
 * @param dtMs - Time step in milliseconds.
 * @returns The next look.
 */
export function stepInertia(state: LookState, dtMs: number): LookState {
  if (state.velocity === 0) return state;
  const yaw = state.yaw + state.velocity * dtMs;
  const clamped = clampYaw(yaw);
  if (clamped !== yaw) return { yaw: clamped, velocity: 0 };
  const velocity = state.velocity * Math.exp(-dtMs / LOOK.inertiaTauMs);
  return { yaw, velocity: Math.abs(velocity) < LOOK.minVelocity ? 0 : velocity };
}

/**
 * Turns smoothly towards a target yaw (used to glance at a focused machine). The approach is
 * exponential, so it is fast at first and settles gently.
 * @param state - Current look.
 * @param target - The yaw to face.
 * @param dtMs - Time step in milliseconds.
 * @returns The next look, exactly on the target once it is close enough.
 */
export function glideLook(state: LookState, target: number, dtMs: number): LookState {
  const goal = clampYaw(target);
  const remaining = goal - state.yaw;
  if (Math.abs(remaining) < 0.002) return { yaw: goal, velocity: 0 };
  return { yaw: state.yaw + remaining * (1 - Math.exp(-dtMs / LOOK.glideTauMs)), velocity: 0 };
}
