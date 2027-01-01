import {
  AmbientLight,
  Color,
  FogExp2,
  Group,
  PerspectiveCamera,
  PointLight,
  Raycaster,
  MeshStandardMaterial,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { BufferGeometry, CanvasTexture, Intersection, MeshBasicMaterial, Object3D } from 'three';
import { ROOM_CONFIG } from './config';
import { buildCeiling } from './ceiling';
import { mergeStatic } from './merge';
import { createGameScreens } from './games';
import { buildCrowd } from './people';
import { buildProps } from './props';
import { bulbStripTexture, glareTexture, shaftTexture, sideArtTexture, SIDE_ART_VARIANTS } from './art';
import { createKit } from './kit';
import { machinePlacement, rowSlot } from './layout';
import { addGlow, buildClawMachine, buildHeroCabinet, buildHiScoreMachine, buildTwoStickCabinet } from './machines';
import type { MachineAssets } from './machines';
import { buildKioskMachine, buildOnlineCabinet } from './machinesExtra';
import { machineMarqueeTexture, machineScreenSize, paintMachineScreen } from './screens';
import { pickMachine, toNdc } from './pick';
import { isLowPower, isMobileDevice, textureLimit } from './webgl';
import { RoomBuildError } from './buildError';
import type { BuildStage } from './buildError';
import { addRows, buildCabinetRows } from './rows';
import {
  FONT_CRT,
  FONT_SIGN,
  carpetTexture,
  ceilingTexture,
  glowTexture,
  haloTexture,
  makeDrawing,
  setTextureSizeLimit,
  marqueeTexture,
  marqueeArtTexture,
  sunWallTexture,
  toTexture,
  wallTexture,
} from './textures';
import { MACHINE_IDS } from './types';
import type { CameraPose, MachineId, PickHit, RoomLabels, RoomRenderer, RoomRendererOptions, ScreenContent } from './types';

const C = ROOM_CONFIG.colors;

/** A texture that depends on the strings, so it is redrawn when the language changes. */
interface LabelSlot {
  readonly material: MeshBasicMaterial;
  readonly make: (labels: RoomLabels, dir: 'ltr' | 'rtl') => CanvasTexture;
  texture: CanvasTexture;
}

/** A neon element that flickers a little. */
interface Flicker {
  readonly material: MeshBasicMaterial;
  readonly base: number;
  readonly seed: number;
}

/**
 * Cheap deterministic noise in [0, 1) for the neon flicker.
 * @param n - Any number.
 * @returns A pseudo-random number.
 */
function hash(n: number): number {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Creates the three.js arcade room: a night-time 1980s arcade seen from the doorway, with the
 * hero cabinet in the middle. It draws exactly what it is told (camera pose, screen content,
 * strings) and reports which machine a tap landed on. It holds no routing and no rules.
 * Everything is procedural: geometry from code, textures from canvas, glow from additive quads.
 * @param canvas - The canvas to draw on. Its CSS size decides the drawing size.
 * @param options - Renderer options.
 * @returns The renderer handle.
 * @throws If WebGL is not available.
 */
export function createRoomRenderer(canvas: HTMLCanvasElement, options: RoomRendererOptions): RoomRenderer {
  const track: { stage: BuildStage; cleanup: (() => void) | null } = { stage: 'renderer', cleanup: null };
  try {
    return buildRoom(canvas, options, track);
  } catch (error) {
    // Give back what the half-built room held, then say which step failed.
    try {
      track.cleanup?.();
    } catch {
      // Nothing more can be done.
    }
    throw new RoomBuildError(track.stage, error);
  }
}

/**
 * Builds the room. Split from {@link createRoomRenderer} only so a failure can be reported with the
 * step it happened in (`track.stage`) and so the partly built room is freed.
 * @param canvas - The canvas to draw on.
 * @param options - Renderer options.
 * @param track - Receives the current build step and a cleanup for a failed build.
 * @param track.stage - The build step in progress.
 * @param track.cleanup - Frees what a failed build left behind.
 * @returns The renderer handle.
 * @throws If any step fails.
 */
function buildRoom(canvas: HTMLCanvasElement, options: RoomRendererOptions, track: { stage: BuildStage; cleanup: (() => void) | null }): RoomRenderer {
  const reduced = options.scene === 'reduced';
  const lite = isLowPower() || reduced;
  const mobile = isMobileDevice();
  // Phones and slow devices: no MSAA (it costs the most fill) and let the system choose the GPU.
  const renderer = new WebGLRenderer({ canvas, antialias: !mobile && !lite, alpha: false, powerPreference: lite ? 'default' : 'high-performance' });
  track.cleanup = () => renderer.dispose();
  setTextureSizeLimit(textureLimit(renderer.capabilities.maxTextureSize));
  let shaderFailed = false;
  renderer.debug.onShaderError = () => {
    shaderFailed = true;
  };
  renderer.setClearColor(new Color(C.night), 1);
  const scene = new Scene();
  scene.fog = new FogExp2(ROOM_CONFIG.fog.color, ROOM_CONFIG.fog.density);
  const camera = new PerspectiveCamera(60, 1, 0.05, 60);
  const kit = createKit();
  const { shell } = ROOM_CONFIG;
  const assets: MachineAssets = {
    kit,
    glow: kit.own(glowTexture()),
    halo: kit.own(haloTexture(0.56)),
    heroSide: kit.own(sideArtTexture(0)),
    glare: kit.own(glareTexture()),
  };
  const screens = createGameScreens();
  const slots: LabelSlot[] = [];
  const flickers: Flicker[] = [];
  let labels = options.labels;
  let dir = options.dir;

  /**
   * Makes a material that shows a label-dependent texture and remembers how to redraw it.
   * @param make - Draws the texture from the strings.
   * @param additive - True for light that adds to the wall behind it.
   * @param flicker - True to make it flicker like a neon tube.
   * @returns The material.
   */
  function labelled(make: LabelSlot['make'], additive: boolean, flicker = false): MeshBasicMaterial {
    const texture = kit.own(make(labels, dir));
    const material = kit.textured(texture, { additive, fog: false });
    slots.push({ material, make, texture });
    if (flicker) flickers.push({ material, base: 1, seed: flickers.length * 7.3 + 1 });
    return material;
  }

  track.stage = 'shell';
  // ----- the shell: carpet, end wall mural, side walls, ceiling
  const depth = shell.frontZ - shell.backZ;
  const midZ = (shell.frontZ + shell.backZ) / 2;
  const carpet = kit.own(carpetTexture());
  carpet.repeat.set(ROOM_CONFIG.carpetRepeat.x, ROOM_CONFIG.carpetRepeat.y);
  // Lit standard material plus the carpet as its own emissive map: the neon glows on its own and the lights leave a faint sheen.
  const floorMat = new MeshStandardMaterial({ map: carpet, emissiveMap: carpet, emissive: '#FFFFFF', emissiveIntensity: 0.85, roughness: 0.5, metalness: 0.2 });
  const floor = kit.plane(shell.halfWidth * 2, depth, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, midZ);
  scene.add(floor);

  const back = kit.plane(shell.halfWidth * 2, shell.height, kit.textured(kit.own(sunWallTexture())));
  back.position.set(0, shell.height / 2, shell.backZ);
  scene.add(back);
  const sideMat = kit.textured(kit.own(wallTexture(null)));
  for (const side of [-1, 1]) {
    const sideWall = kit.plane(depth, shell.height, sideMat);
    sideWall.rotation.y = -side * (Math.PI / 2);
    sideWall.position.set(side * shell.halfWidth, shell.height / 2, midZ);
    scene.add(sideWall);
  }
  const ceiling = kit.plane(shell.halfWidth * 2, depth, kit.textured(kit.own(ceilingTexture())));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, shell.height, midZ);
  scene.add(ceiling);

  // Neon strips along the ceiling edge of both walls (pink on the left, cyan on the right), with their spill.
  const stripGlows: MeshBasicMaterial[] = [];
  for (const [side, color] of [[-1, C.cherryGlow], [1, C.teal]] as const) {
    const tube = kit.box(0.07, 0.07, depth, kit.basic(color));
    tube.position.set(side * (shell.halfWidth - 0.08), shell.height - 0.1, midZ);
    scene.add(tube);
    const wallSpill = addGlow(scene, assets, color, depth * 1.1, 1.6, 0.55);
    stripGlows.push(wallSpill.material as MeshBasicMaterial);
    wallSpill.rotation.y = -side * (Math.PI / 2);
    wallSpill.position.set(side * (shell.halfWidth - 0.03), shell.height - 0.55, midZ);
    const ceilingSpill = addGlow(scene, assets, color, 1.8, depth * 1.1, 0.4);
    ceilingSpill.rotation.x = Math.PI / 2;
    ceilingSpill.position.set(side * (shell.halfWidth - 0.7), shell.height - 0.03, midZ);
  }
  // A few warm spots in the dropped ceiling.
  const lamp = kit.basic('#FFE2B8');
  for (const z of [6.5, 2.5, -1.5]) {
    const fixture = kit.box(0.6, 0.04, 0.3, lamp);
    fixture.position.set(0, shell.height - 0.03, z);
    scene.add(fixture);
    const pool = addGlow(scene, assets, C.warm, 3, 3, 0.16);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.012, z);
  }

  track.stage = 'machines';
  // ----- the machines: hand-built ones you can tap, and the repeated scenery cabinets
  const mergedGeometries: BufferGeometry[] = [];
  const machines = new Group();
  scene.add(machines);
  /** One machine's live screen: its canvas, texture and what it shows. */
  interface Surface {
    readonly canvas: HTMLCanvasElement;
    readonly texture: CanvasTexture;
    readonly material: MeshBasicMaterial;
    content: ScreenContent;
    key: string;
  }
  const surfaces = {} as Record<MachineId, Surface>;
  for (const id of MACHINE_IDS) {
    const size = machineScreenSize(id);
    const drawing = makeDrawing(size.w, size.h);
    const texture = kit.own(toTexture(drawing.canvas));
    surfaces[id] = { canvas: drawing.canvas, texture, material: kit.textured(texture, { fog: false }), content: { kind: 'attract' }, key: '' };
  }
  const marqueeAspect: Record<Exclude<MachineId, 'hero'>, number> = { twoStick: 1.22 / 0.27, online: 1.22 / 0.28, hiScore: 1.02 / 0.3, kiosk: 0.8 / 0.28 };
  const heroMarquee = labelled((l, d) => marqueeTexture(l.marquee, d), false);
  const marquees = {} as Record<Exclude<MachineId, 'hero'>, MeshBasicMaterial>;
  for (const id of ['twoStick', 'online', 'hiScore', 'kiosk'] as const) {
    marquees[id] = labelled((l, d) => machineMarqueeTexture(id, l.machines[id], d, marqueeAspect[id]), false);
  }
  /** Floor pools and screen halos that pulse to say "tap me", by machine. */
  const pools = {} as Record<MachineId, { readonly pool: MeshBasicMaterial; readonly halo: MeshBasicMaterial; readonly poolBase: number; readonly haloBase: number }>;
  let focused: MachineId | null = null;

  /**
   * Adds a machine to the room, with its screen halo and its floor glow.
   * @param group - The built machine.
   * @param id - Which machine it is.
   * @param poolColor - Colour of the light it throws on the carpet.
   * @returns Nothing.
   */
  function place(group: Group, id: MachineId, poolColor: string): void {
    const { x, z, turn } = machinePlacement(id);
    group.position.set(x, 0, z);
    group.rotation.y = turn;
    // Each machine gets its own pool and halo material (the opacity differs by a hair) so they pulse independently.
    const index = MACHINE_IDS.indexOf(id);
    const screen = ROOM_CONFIG.screens[id];
    const [cx, cy, cz] = screen.center;
    const ny = Math.sin(screen.tiltUp);
    const nz = Math.cos(screen.tiltUp);
    const halo = kit.plane(screen.width / 0.56, screen.height / 0.56, kit.textured(assets.halo, { additive: true, opacity: 0.8 + index * 0.001, color: poolColor, fog: false }));
    halo.userData.noPick = true;
    halo.renderOrder = 5;
    halo.position.set(cx, cy + ny * 0.02, cz + nz * 0.02);
    halo.rotation.x = -screen.tiltUp;
    group.add(halo);
    mergedGeometries.push(...mergeStatic(group));
    machines.add(group);
    const pool = addGlow(scene, assets, poolColor, 3, 2.6, 0.5 + index * 0.001);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x + Math.sin(turn) * 1.2, 0.014, z + Math.cos(turn) * 1.2);
    pools[id] = { pool: pool.material as MeshBasicMaterial, halo: halo.material as MeshBasicMaterial, poolBase: 0.5 + index * 0.001, haloBase: 0.8 + index * 0.001 };
  }

  place(buildHeroCabinet(assets, heroMarquee, surfaces.hero.material), 'hero', C.mint);
  place(buildTwoStickCabinet(assets, surfaces.twoStick.material, marquees.twoStick), 'twoStick', C.cobalt);
  place(buildOnlineCabinet(assets, surfaces.online.material, marquees.online), 'online', C.teal);
  place(buildHiScoreMachine(assets, surfaces.hiScore.material, marquees.hiScore), 'hiScore', C.gold);
  place(buildKioskMachine(assets, surfaces.kiosk.material, marquees.kiosk), 'kiosk', C.orange);
  // The claw machine is scenery: it is not a destination, so a tap passes through it.
  {
    const claw = buildClawMachine(assets);
    const spot = ROOM_CONFIG.specials.claw;
    const [clawX, clawZ] = rowSlot(spot.side, spot.slot);
    claw.position.set(clawX, 0, clawZ);
    claw.rotation.y = -spot.side * (Math.PI / 2);
    mergedGeometries.push(...mergeStatic(claw));
    machines.add(claw);
    const clawPool = addGlow(scene, assets, C.cherryGlow, 3, 2.6, 0.5);
    clawPool.rotation.x = -Math.PI / 2;
    clawPool.position.set(clawX - spot.side * 1.2, 0.014, clawZ);
  }
  const [heroX, , heroZ] = ROOM_CONFIG.heroPosition;
  const bulbs = kit.own(bulbStripTexture());
  const sideArt = Array.from({ length: SIDE_ART_VARIANTS }, (_, v) => kit.own(sideArtTexture(v)));
  const rows = buildCabinetRows({ games: screens.textures, sideArt, marqueeArt: kit.own(marqueeArtTexture()), bulbs, glare: assets.glare, glow: assets.glow });
  addRows(scene, rows);
  track.stage = 'props';
  const props = buildProps(assets, screens.textures.racer);
  scene.add(props.group);
  track.stage = 'crowd';
  const crowd = reduced ? { group: new Group(), update: () => undefined } : buildCrowd(kit, lite);
  scene.add(crowd.group);
  track.stage = 'ceiling';
  const ceilingFittings = reduced ? { group: new Group(), update: () => undefined, dispose: () => undefined } : buildCeiling(kit, kit.own(shaftTexture()), lite);
  scene.add(ceilingFittings.group);
  addGlow(scene, assets, C.mint, 3.6, 3, 0.22).position.set(heroX, 1.9, shell.backZ + 0.05);

  track.stage = 'lights';
  // ----- lights: a dim indigo ambient and coloured spills; the machines are the light
  scene.add(new AmbientLight('#4A4088', 1.1));
  /**
   * Adds a point light.
   * @param color - Light colour.
   * @param intensity - Strength.
   * @param distance - Reach.
   * @param x - Position x.
   * @param y - Position y.
   * @param z - Position z.
   * @returns Nothing.
   */
  function light(color: string, intensity: number, distance: number, x: number, y: number, z: number): void {
    const l = new PointLight(color, intensity, distance, 1.6);
    l.position.set(x, y, z);
    scene.add(l);
  }
  light(C.mint, 9, 6, 0, 1.8, heroZ + 1.6);
  light(C.cherryGlow, 9, 8, -1.6, 2.6, 2);
  if (!reduced) light(C.cobalt, 10, 8, 1.6, 2.6, 0);
  if (!reduced) {
    light(C.violet, 8, 8, -1.2, 2.4, -2);
    light(C.warm, 8, 9, 0, 3.4, 5);
  }

  track.stage = 'camera';
  // ----- camera, sizing, picking
  let pose: CameraPose = { position: [0, 1.5, 5], lookAt: [0, 1.5, 0], up: [0, 1, 0], fov: 60 };
  let sway = 1;
  let paused = false;
  let disposed = false;
  let contextLost = false;
  let raf = 0;
  let lastCalls = 0;
  const raycaster = new Raycaster();
  const pointer = new Vector2();
  const eye = new Vector3();
  const focus = new Vector3();

  /**
   * Re-reads the canvas size and updates the projection.
   * @returns Nothing.
   */
  function resize(): void {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w === 0 || h === 0) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ROOM_CONFIG.maxPixelRatio));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    options.onAspect(w / h);
    requestFrame();
  }

  /**
   * Puts the camera at the current pose plus the idle drift.
   * @param seconds - Clock in seconds.
   * @returns Nothing.
   */
  function applyCamera(seconds: number): void {
    const s = options.reducedMotion ? 0 : sway;
    const k = ROOM_CONFIG.sway;
    eye.set(
      pose.position[0] + Math.sin(seconds * k.speedX) * k.x * s,
      pose.position[1] + Math.sin(seconds * k.speedY) * k.y * s,
      pose.position[2] + Math.sin(seconds * k.speedZ) * k.z * s,
    );
    focus.set(pose.lookAt[0] + Math.sin(seconds * k.speedZ) * k.x * 0.4 * s, pose.lookAt[1] + Math.sin(seconds * k.speedX) * k.y * 0.5 * s, pose.lookAt[2]);
    camera.position.copy(eye);
    camera.up.set(pose.up[0], pose.up[1], pose.up[2]);
    camera.lookAt(focus);
    // A touch of roll and breathing makes it feel handheld, not like a rail.
    camera.rotateZ(Math.sin(seconds * 0.5) * 0.004 * s);
    if (camera.fov !== pose.fov) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
  }

  /**
   * Redraws every machine screen whose content (or blink phase) changed. Screens that are only
   * resting blink out of step with each other, and not at all on a low-power device, so the
   * repaints never arrive in one burst.
   * @param now - Clock in milliseconds.
   * @returns Nothing.
   */
  function refreshScreens(now: number): void {
    MACHINE_IDS.forEach((id, index) => {
      const surface = surfaces[id];
      const { content } = surface;
      const still = options.reducedMotion || (lite && content.kind === 'attract' && id !== focused);
      const phase = still ? 0 : Math.floor((now + index * 130) / 450) % 2;
      let progress = 0;
      if (content.kind === 'loading') progress = Math.round(content.progress * 64);
      else if (content.kind === 'powerOff') progress = Math.round(content.progress * 48);
      const blinkPart = content.kind === 'loading' || content.kind === 'ready' || content.kind === 'powerOff' ? 0 : phase;
      const key = `${content.kind}:${progress}:${blinkPart}:${dir}`;
      if (key === surface.key) return;
      surface.key = key;
      paintMachineScreen(surface.canvas, id, content, labels, dir, still ? 0 : now + index * 130);
      surface.texture.needsUpdate = true;
    });
  }

  /**
   * Pulses the glow under and around every machine, and lights the focused one harder.
   * @param seconds - Clock in seconds.
   * @returns Nothing.
   */
  function pulseMachines(seconds: number): void {
    const { amount, speed, focusBoost } = ROOM_CONFIG.pulse;
    MACHINE_IDS.forEach((id, index) => {
      const entry = pools[id];
      const wave = options.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(seconds * speed + index * 1.3);
      const level = 1 - amount + amount * wave * 2;
      const boost = id === focused ? focusBoost : 1;
      entry.pool.opacity = Math.min(1, entry.poolBase * level * boost);
      entry.halo.opacity = Math.min(1, entry.haloBase * level * boost);
    });
  }

  /**
   * Draws one frame.
   * @param now - Clock in milliseconds.
   * @returns Nothing.
   */
  function draw(now: number): void {
    const seconds = now / 1000;
    if (!options.reducedMotion) {
      for (const f of flickers) {
        // Mostly steady, with brief dips like a tired neon tube.
        const dip = hash(Math.floor(seconds * 9) + f.seed) > 0.93 ? 1 - ROOM_CONFIG.flicker * 4 : 1 - ROOM_CONFIG.flicker * hash(seconds + f.seed) * 0.5;
        f.material.opacity = f.base * dip;
      }
    }
    if (!options.reducedMotion) {
      // One shared clock drives every animation; the pixel games redraw at about 10 fps.
      screens.update(now);
      props.paint(seconds);
      props.update(seconds);
      crowd.update(seconds);
      ceilingFittings.update(seconds);
      for (const machine of machines.children) (machine.userData.update as ((t: number) => void) | undefined)?.(seconds);
      bulbs.offset.x = (Math.floor(seconds * 6) % 8) / 8;
      const buzz = 0.82 + 0.18 * hash(Math.floor(seconds * 24));
      for (const g of stripGlows) g.opacity = 0.55 * buzz;
    }
    refreshScreens(now);
    pulseMachines(seconds);
    applyCamera(seconds);
    renderer.render(scene, camera);
    lastCalls = renderer.info.render.calls;
  }

  /**
   * The animation frame callback. With motion allowed it keeps going; with reduced motion it draws only when something changed.
   * @param now - Clock in milliseconds.
   * @returns Nothing.
   */
  function frame(now: number): void {
    raf = 0;
    if (disposed || paused || contextLost) return;
    draw(now);
    if (!options.reducedMotion) requestFrame();
  }

  /**
   * Asks for a frame if none is pending.
   * @returns Nothing.
   */
  function requestFrame(): void {
    if (raf === 0 && !disposed && !paused && !contextLost) raf = requestAnimationFrame(frame);
  }

  /**
   * Finds the machine under a screen position using the pure pick function.
   * @param clientX - Pointer x in CSS pixels.
   * @param clientY - Pointer y in CSS pixels.
   * @returns The machine, or null.
   */
  function machineAt(clientX: number, clientY: number): MachineId | null {
    const rect = canvas.getBoundingClientRect();
    const ndc = toNdc(clientX - rect.left, clientY - rect.top, rect.width, rect.height);
    if (!ndc) return null;
    pointer.set(ndc[0], ndc[1]);
    raycaster.setFromCamera(pointer, camera);
    const hits: PickHit[] = raycaster.intersectObjects(machines.children, true).map((hit: Intersection<Object3D>) => ({
      distance: hit.distance,
      machine: (hit.object.userData.machine as MachineId | undefined) ?? null,
    }));
    return pickMachine(hits);
  }

  /** The pointer that is down, if any: where it started and how it has moved. */
  let gesture: { id: number; x0: number; y0: number; lastX: number; lastT: number; velocity: number; dragging: boolean } | null = null;
  let hovered: MachineId | null = null;

  /**
   * Starts tracking a press. A press that turns into a drag looks around; one that does not is a tap.
   * @param event - The pointer event.
   * @returns Nothing.
   */
  function onPointerDown(event: PointerEvent): void {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    gesture = { id: event.pointerId, x0: event.clientX, y0: event.clientY, lastX: event.clientX, lastT: event.timeStamp, velocity: 0, dragging: false };
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Capture is a nicety (the drag keeps working when the finger leaves the canvas).
    }
  }

  /**
   * Follows a drag (looking around) or, for a mouse with no button down, hovers machines.
   * @param event - The pointer event.
   * @returns Nothing.
   */
  function onPointerMove(event: PointerEvent): void {
    if (!gesture) {
      if (event.pointerType !== 'mouse') return;
      const next = machineAt(event.clientX, event.clientY);
      if (next !== hovered) {
        hovered = next;
        canvas.style.cursor = next ? 'pointer' : 'default';
        options.onHover(next);
      }
      return;
    }
    if (event.pointerId !== gesture.id) return;
    if (!gesture.dragging && Math.hypot(event.clientX - gesture.x0, event.clientY - gesture.y0) > ROOM_CONFIG.gesture.dragThresholdPx) gesture.dragging = true;
    if (!gesture.dragging) return;
    const dx = event.clientX - gesture.lastX;
    const dt = Math.max(1, event.timeStamp - gesture.lastT);
    gesture.velocity = gesture.velocity * 0.6 + (dx / dt) * 0.4;
    gesture.lastX = event.clientX;
    gesture.lastT = event.timeStamp;
    options.onDrag(dx, canvas.clientWidth);
  }

  /**
   * Ends a press: a drag hands its release speed to the inertia, a tap picks a machine.
   * @param event - The pointer event.
   * @returns Nothing.
   */
  function onPointerUp(event: PointerEvent): void {
    if (!gesture || event.pointerId !== gesture.id) return;
    const ended = gesture;
    gesture = null;
    if (ended.dragging) {
      // A finger that rested before lifting should not fling.
      options.onDragEnd(event.timeStamp - ended.lastT > 90 ? 0 : ended.velocity);
      return;
    }
    const machine = machineAt(event.clientX, event.clientY);
    if (machine) options.onPick(machine);
  }

  /**
   * Abandons a press the system took away (a call, a gesture of the browser).
   * @param event - The pointer event.
   * @returns Nothing.
   */
  function onPointerCancel(event: PointerEvent): void {
    if (!gesture || event.pointerId !== gesture.id) return;
    if (gesture.dragging) options.onDragEnd(0);
    gesture = null;
  }

  /**
   * Clears the hover when the mouse leaves the room.
   * @returns Nothing.
   */
  function onPointerLeave(): void {
    if (hovered !== null) {
      hovered = null;
      canvas.style.cursor = 'default';
      options.onHover(null);
    }
  }
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('pointerleave', onPointerLeave);

  /**
   * Loads the fonts that the given strings need (Hebrew lives in its own font subset), then redraws every label.
   * @returns Nothing.
   */
  function refreshLabels(): void {
    const text = [labels.marquee, labels.attract, labels.insertCoin, labels.loading, labels.ready, ...Object.values(labels.machines)].join(' ');
    /**
     * Redraws every label texture with the current strings.
     * @returns Nothing.
     */
    function redraw(): void {
      if (disposed) return;
      for (const slot of slots) {
        const next = kit.own(slot.make(labels, dir));
        slot.material.map = next;
        slot.material.needsUpdate = true;
        slot.texture.dispose();
        slot.texture = next;
      }
      for (const id of MACHINE_IDS) surfaces[id].key = '';
      requestFrame();
    }
    if (document.fonts) {
      void Promise.all([document.fonts.load(`64px ${FONT_SIGN}`, text), document.fonts.load(`bold 40px ${FONT_CRT}`, text)])
        .catch(() => undefined)
        .then(redraw);
    } else {
      redraw();
    }
  }
  refreshLabels();
  resize();

  // Context loss (a phone under memory pressure, a GPU reset): stop drawing, and draw again when it is back.
  /**
   * Keeps the browser from giving up on the context, and pauses drawing until it returns.
   * @param event - The lost event.
   * @returns Nothing.
   */
  function onContextLost(event: Event): void {
    event.preventDefault();
    contextLost = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    options.onContext('lost');
  }
  /**
   * Resumes drawing; three.js re-creates its GPU objects on its own.
   * @returns Nothing.
   */
  function onContextRestored(): void {
    contextLost = false;
    for (const id of MACHINE_IDS) surfaces[id].texture.needsUpdate = true;
    options.onContext('restored');
    requestFrame();
  }
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  // One real frame now, so a shader or texture problem fails here, with a reason, instead of as a blank canvas later.
  track.stage = 'first-render';
  draw(performance.now());
  if (shaderFailed) throw new Error('A shader failed to compile or link');

  return {
    setPose: (next, swayAmount) => {
      pose = next;
      sway = swayAmount;
      requestFrame();
    },
    setScreen: (machine, next) => {
      surfaces[machine].content = next;
      requestFrame();
    },
    setFocus: (machine) => {
      focused = machine;
      requestFrame();
    },
    setLabels: (nextLabels, nextDir) => {
      labels = nextLabels;
      dir = nextDir;
      refreshLabels();
    },
    setPaused: (next) => {
      paused = next;
      if (!next) requestFrame();
    },
    resize,
    drawCalls: () => lastCalls,
    dispose: () => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      kit.dispose();
      floorMat.dispose();
      for (const g of [...mergedGeometries, ...props.merged]) g.dispose();
      screens.dispose();
      ceilingFittings.dispose();
      for (const owned of rows.owned) owned.dispose();
      for (const mesh of rows.meshes) mesh.dispose();
      for (const slot of slots) slot.texture.dispose();
      scene.clear();
      // No forceContextLoss: it permanently kills the canvas context and breaks React StrictMode remounts.
      renderer.dispose();
    },
  };
}
