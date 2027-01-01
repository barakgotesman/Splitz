import {
  AmbientLight,
  Color,
  FogExp2,
  Group,
  PerspectiveCamera,
  PointLight,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { CanvasTexture, Intersection, MeshBasicMaterial, Object3D } from 'three';
import { ROOM_CONFIG } from './config';
import { createKit } from './kit';
import { rowSlot } from './layout';
import { addGlow, buildClawMachine, buildHeroCabinet, buildHiScoreMachine, buildTwoStickCabinet } from './machines';
import type { MachineAssets } from './machines';
import { pickMachine, toNdc } from './pick';
import { addRows, buildCabinetRows } from './rows';
import {
  FONT_CRT,
  FONT_SIGN,
  carpetTexture,
  ceilingTexture,
  duelScreenTexture,
  glowTexture,
  haloTexture,
  hiScoreTexture,
  makeDrawing,
  marqueeArtTexture,
  marqueeTexture,
  neonSignTexture,
  paintScreen,
  screenArtTexture,
  sunWallTexture,
  toTexture,
  wallTexture,
} from './textures';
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
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(new Color(C.night), 1);
  const scene = new Scene();
  scene.fog = new FogExp2(ROOM_CONFIG.fog.color, ROOM_CONFIG.fog.density);
  const camera = new PerspectiveCamera(60, 1, 0.05, 60);
  const kit = createKit();
  const { shell } = ROOM_CONFIG;
  const assets: MachineAssets = { kit, glow: kit.own(glowTexture()), halo: kit.own(haloTexture(0.56)) };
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

  // ----- the shell: carpet, end wall mural, side walls, ceiling
  const depth = shell.frontZ - shell.backZ;
  const midZ = (shell.frontZ + shell.backZ) / 2;
  const carpet = kit.own(carpetTexture());
  carpet.repeat.set(ROOM_CONFIG.carpetRepeat.x, ROOM_CONFIG.carpetRepeat.y);
  const floor = kit.plane(shell.halfWidth * 2, depth, kit.textured(carpet));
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
  for (const [side, color] of [[-1, C.cherryGlow], [1, C.teal]] as const) {
    const tube = kit.box(0.07, 0.07, depth, kit.basic(color));
    tube.position.set(side * (shell.halfWidth - 0.08), shell.height - 0.1, midZ);
    scene.add(tube);
    const wallSpill = addGlow(scene, assets, color, depth * 1.1, 1.6, 0.55);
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

  // ----- tube signs on the end wall, either side of the hero
  const wallZ = shell.backZ + 0.03;
  const signs: readonly [LabelSlot['make'], string, number][] = [
    [(l, d) => neonSignTexture(l.signArcade, C.cherryGlow, d), C.cherryGlow, -2.3],
    [(l, d) => neonSignTexture(l.signPlay, C.mint, d), C.mint, 2.3],
  ];
  for (const [make, glowColor, x] of signs) {
    const sign = kit.plane(2.2, 0.55, labelled(make, true, true));
    sign.position.set(x, 3.3, wallZ);
    sign.renderOrder = 6;
    scene.add(sign);
    addGlow(scene, assets, glowColor, 3.4, 1.6, 0.35).position.set(x, 3.3, wallZ - 0.01);
  }

  // ----- the machines: hand-built ones you can tap, and the repeated scenery cabinets
  const machines = new Group();
  scene.add(machines);
  const screenDrawing = makeDrawing(ROOM_CONFIG.textures.screenW, ROOM_CONFIG.textures.screenH);
  const screenTexture = kit.own(toTexture(screenDrawing.canvas));
  const screenMat = kit.textured(screenTexture, { fog: false });
  let content: ScreenContent = { kind: 'attract' };
  let screenKey = '';
  const marqueeMat = labelled((l, d) => marqueeTexture(l.marquee, d), false);
  const hiScoreMat = labelled((l, d) => hiScoreTexture(l.signHiScore, d), false);
  const duelMat = kit.textured(kit.own(duelScreenTexture()), { fog: false });

  /**
   * Adds a machine to the room.
   * @param group - The built machine.
   * @param x - Floor position x.
   * @param z - Floor position z.
   * @param turn - Rotation about the vertical axis.
   * @param poolColor - Colour of the light it throws on the carpet.
   * @returns Nothing.
   */
  function place(group: Group, x: number, z: number, turn: number, poolColor: string): void {
    group.position.set(x, 0, z);
    group.rotation.y = turn;
    machines.add(group);
    const pool = addGlow(scene, assets, poolColor, 3, 2.6, 0.5);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x + Math.sin(turn) * 1.2, 0.014, z + Math.cos(turn) * 1.2);
  }

  /**
   * Places a hand-built machine in its wall slot, facing the aisle.
   * @param group - The built machine.
   * @param slot - Which slot it takes.
   * @param slot.side - -1 for the left wall, 1 for the right.
   * @param slot.slot - Slot number counted from the doorway end.
   * @param poolColor - Colour of its floor glow.
   * @returns Nothing.
   */
  function placeInRow(group: Group, slot: { readonly side: number; readonly slot: number }, poolColor: string): void {
    const [x, z] = rowSlot(slot.side, slot.slot);
    place(group, x, z, -slot.side * (Math.PI / 2), poolColor);
  }

  const [heroX, , heroZ] = ROOM_CONFIG.heroPosition;
  place(buildHeroCabinet(assets, marqueeMat, screenMat), heroX, heroZ, 0, C.mint);
  const sp = ROOM_CONFIG.specials;
  placeInRow(buildTwoStickCabinet(assets, duelMat, '#1E2A8A', C.cobalt, 'twoStick'), sp.twoStick, C.cobalt);
  placeInRow(buildHiScoreMachine(assets, hiScoreMat), sp.hiScore, C.gold);
  placeInRow(buildClawMachine(assets), sp.claw, C.cherryGlow);
  const rows = buildCabinetRows(kit.own(screenArtTexture()), kit.own(marqueeArtTexture()), assets.glow);
  addRows(scene, rows);
  addGlow(scene, assets, C.mint, 3.6, 3, 0.22).position.set(heroX, 1.9, shell.backZ + 0.05);

  // ----- lights: a dim indigo ambient and coloured spills; the machines are the light
  scene.add(new AmbientLight('#5A4E96', 1.5));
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
  light(C.cobalt, 10, 8, 1.6, 2.6, 0);
  light(C.violet, 8, 8, -1.2, 2.4, -2);
  light(C.warm, 8, 9, 0, 3.4, 5);

  // ----- camera, sizing, picking
  let pose: CameraPose = { position: [0, 1.5, 5], lookAt: [0, 1.5, 0], up: [0, 1, 0], fov: 60 };
  let sway = 1;
  let paused = false;
  let disposed = false;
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
    if (camera.fov !== pose.fov) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
  }

  /**
   * Redraws the hero CRT when its content (or the blink phase) changed.
   * @param now - Clock in milliseconds.
   * @returns Nothing.
   */
  function refreshScreen(now: number): void {
    const blink = options.reducedMotion ? 0 : Math.floor(now / 450) % 2;
    const progress = content.kind === 'loading' ? Math.round(content.progress * 64) : 0;
    const key = `${content.kind}:${progress}:${blink}:${dir}`;
    if (key === screenKey) return;
    screenKey = key;
    paintScreen(screenDrawing.canvas, content, labels, dir, options.reducedMotion ? 0 : now);
    screenTexture.needsUpdate = true;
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
    refreshScreen(now);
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
    if (disposed || paused) return;
    draw(now);
    if (!options.reducedMotion) requestFrame();
  }

  /**
   * Asks for a frame if none is pending.
   * @returns Nothing.
   */
  function requestFrame(): void {
    if (raf === 0 && !disposed && !paused) raf = requestAnimationFrame(frame);
  }

  /**
   * Turns a click into a machine using the pure pick function.
   * @param event - The click.
   * @returns Nothing.
   */
  function handleClick(event: MouseEvent): void {
    const rect = canvas.getBoundingClientRect();
    const ndc = toNdc(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);
    if (!ndc) return;
    pointer.set(ndc[0], ndc[1]);
    raycaster.setFromCamera(pointer, camera);
    const hits: PickHit[] = raycaster.intersectObjects(machines.children, true).map((hit: Intersection<Object3D>) => ({
      distance: hit.distance,
      machine: (hit.object.userData.machine as MachineId | undefined) ?? null,
    }));
    const machine = pickMachine(hits);
    if (machine) options.onPick(machine);
  }
  canvas.addEventListener('click', handleClick);

  /**
   * Loads the fonts that the given strings need (Hebrew lives in its own font subset), then redraws every label.
   * @returns Nothing.
   */
  function refreshLabels(): void {
    const text = Object.values(labels).join(' ');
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
      screenKey = '';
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

  return {
    setPose: (next, swayAmount) => {
      pose = next;
      sway = swayAmount;
      requestFrame();
    },
    setScreen: (next) => {
      content = next;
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
      canvas.removeEventListener('click', handleClick);
      kit.dispose();
      for (const owned of rows.owned) owned.dispose();
      for (const mesh of rows.meshes) mesh.dispose();
      for (const slot of slots) slot.texture.dispose();
      scene.clear();
      // No forceContextLoss: it permanently kills the canvas context and breaks React StrictMode remounts.
      renderer.dispose();
    },
  };
}
