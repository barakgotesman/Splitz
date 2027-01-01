import type { CameraPose, ScreenTarget, Vec3 } from '../../rendering/room';
import { ROOM_CONFIG } from '../../rendering/room/config';
import { MENU3D_CONFIG } from './config';

const CAM = MENU3D_CONFIG.camera;

/**
 * Component-wise sum.
 * @param a - First vector.
 * @param b - Second vector.
 * @returns a + b.
 */
function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

/**
 * Component-wise difference.
 * @param a - First vector.
 * @param b - Second vector.
 * @returns a - b.
 */
function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

/**
 * Scales a vector.
 * @param a - The vector.
 * @param k - Factor.
 * @returns a * k.
 */
function scale(a: Vec3, k: number): Vec3 {
  return [a[0] * k, a[1] * k, a[2] * k];
}

/**
 * Dot product.
 * @param a - First vector.
 * @param b - Second vector.
 * @returns a . b.
 */
function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * Cross product.
 * @param a - First vector.
 * @param b - Second vector.
 * @returns a x b.
 */
function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

/**
 * Scales a vector to length one.
 * @param a - The vector (must not be zero).
 * @returns The unit vector.
 */
function normalize(a: Vec3): Vec3 {
  const length = Math.hypot(a[0], a[1], a[2]);
  return length === 0 ? a : scale(a, 1 / length);
}

/**
 * Linear interpolation between two vectors.
 * @param a - Value at t = 0.
 * @param b - Value at t = 1.
 * @param t - Position between them.
 * @returns The blend.
 */
function mix(a: Vec3, b: Vec3, t: number): Vec3 {
  return add(scale(a, 1 - t), scale(b, t));
}

/**
 * Keeps a number inside [0, 1].
 * @param t - Any number.
 * @returns The clamped number.
 */
export function clamp01(t: number): number {
  return Math.min(1, Math.max(0, t));
}

/**
 * Slow start, fast middle, slow finish: the cubic ease-in-out.
 * @param t - Progress from 0 to 1.
 * @returns Eased progress from 0 to 1.
 */
export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Tangent of half a field of view given in degrees.
 * @param fovDeg - Vertical field of view in degrees.
 * @returns tan(fov / 2).
 */
function halfTan(fovDeg: number): number {
  return Math.tan((fovDeg * Math.PI) / 360);
}

/**
 * The resting camera in the doorway. It backs off far enough that the whole hero cabinet fits
 * both the height and the width of the viewport, so a tall phone still sees all of it.
 * @param aspect - Viewport width divided by height.
 * @returns The idle pose.
 */
export function idlePose(aspect: number): CameraPose {
  const t = halfTan(CAM.idleFov);
  const safeAspect = Math.max(aspect, 0.1);
  const distance = Math.max(CAM.idleMinDistance, CAM.idleFitHeight / (2 * t), CAM.idleFitWidth / (2 * t * safeAspect));
  const [hx, , hz] = ROOM_CONFIG.heroPosition;
  return { position: [hx, CAM.eyeHeight, hz + distance], lookAt: [hx, CAM.idleLookAtY, hz], up: [0, 1, 0], fov: CAM.idleFov };
}

/**
 * The pose at the end of the flight: looking straight at the screen, close enough that the
 * screen rectangle covers the viewport. One axis fits exactly; the other overflows and is cropped,
 * so no room is visible at the edges and the real screen can fade in over it.
 * @param target - The screen rectangle.
 * @param aspect - Viewport width divided by height.
 * @returns The screen-filling pose.
 */
export function screenFillPose(target: ScreenTarget, aspect: number): CameraPose {
  const t = halfTan(CAM.endFov);
  const safeAspect = Math.max(aspect, 0.1);
  // Cover: the limiting axis is the one where the screen is smallest relative to the viewport.
  const fitted = Math.min(target.height, target.width / safeAspect);
  const distance = fitted / (2 * t);
  return { position: add(target.center, scale(target.normal, distance)), lookAt: target.center, up: target.up, fov: CAM.endFov };
}

/**
 * A point on the flight: the eye follows a curve that bows up and to the side, the look-at point
 * and the up vector blend smoothly, and the field of view narrows. The motion is eased, so it
 * starts and ends gently. t = 0 is exactly the idle pose and t = 1 exactly the screen-filling pose.
 * @param target - The screen rectangle to fly to.
 * @param aspect - Viewport width divided by height.
 * @param t - Linear progress from 0 to 1 (it is eased inside).
 * @returns The camera pose at that moment.
 */
export function flightPose(target: ScreenTarget, aspect: number, t: number): CameraPose {
  const from = idlePose(aspect);
  const to = screenFillPose(target, aspect);
  const u = easeInOutCubic(t);
  // Quadratic Bezier through a control point lifted above the straight line.
  const control = add(mix(from.position, to.position, 0.5), [CAM.flightSwing, CAM.flightLift, 0]);
  const a = mix(from.position, control, u);
  const b = mix(control, to.position, u);
  return {
    position: mix(a, b, u),
    lookAt: mix(from.lookAt, to.lookAt, u),
    up: normalize(mix(from.up, to.up, u)),
    fov: from.fov + (to.fov - from.fov) * u,
  };
}

/** Where the corners of a rectangle land on the screen, in normalized device coordinates (-1 to 1). */
export interface ScreenExtent {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

/**
 * Projects a screen rectangle through a camera pose, to check how much of the viewport it covers.
 * @param pose - The camera.
 * @param target - The rectangle.
 * @param aspect - Viewport width divided by height.
 * @returns The extent of its corners in normalized device coordinates.
 */
export function screenExtent(pose: CameraPose, target: ScreenTarget, aspect: number): ScreenExtent {
  const forward = normalize(sub(pose.lookAt, pose.position));
  const right = normalize(cross(forward, pose.up));
  const up = cross(right, forward);
  const t = halfTan(pose.fov);
  const halfW = scale(cross(target.up, target.normal), target.width / 2);
  const halfH = scale(target.up, target.height / 2);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    const corner = add(add(target.center, scale(halfW, sx)), scale(halfH, sy));
    const v = sub(corner, pose.position);
    const depth = dot(v, forward);
    const x = dot(v, right) / (depth * t * aspect);
    const y = dot(v, up) / (depth * t);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { minX, maxX, minY, maxY };
}
