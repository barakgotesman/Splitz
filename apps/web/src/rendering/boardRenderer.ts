import {
  Color,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  WebGLRenderer,
} from 'three';
import type { CanvasTexture } from 'three';
import { BLOB_IDS } from '../storage';
import type { BlobId } from '../storage';
import { RENDER_CONFIG } from './config';
import { blobAccent, blobTexture, glyphTexture } from './textures';
import type { GlyphName } from './textures';
import { GRID } from './types';
import type { BoardScene, CellScene } from './types';

const C = RENDER_CONFIG.colors;

/** What a board renderer offers its React wrapper. */
export interface BoardRenderer {
  /** Replaces the scene to draw and redraws. */
  readonly update: (scene: BoardScene) => void;
  /** Re-reads the canvas size (call after the layout changed) and redraws. */
  readonly resize: () => void;
  /** Frees every WebGL resource. The renderer must not be used afterwards. */
  readonly dispose: () => void;
}

/** Options for {@link createBoardRenderer}. */
export interface BoardRendererOptions {
  /** True to skip the pop and pulse animations. */
  readonly reducedMotion: boolean;
}

/** The meshes that make up one square. */
interface CellMeshes {
  readonly border: Mesh;
  readonly fill: Mesh;
  readonly glyph: Mesh;
  readonly piece: Mesh;
  readonly shield: Mesh;
  readonly overlay: Mesh;
  readonly cursor: Mesh;
  /** When the current piece started popping in, in ms; null when it is settled. */
  popStart: number | null;
  /** Key of the piece drawn last, to detect a new or converted blob. */
  pieceKey: string;
}

/** Colors of a square's fill and border. */
interface CellColors {
  readonly fill: string;
  readonly border: string;
  readonly thick: boolean;
}

/**
 * Picks the fill and border of a square from its scene.
 * @param cell - The square.
 * @returns Colors and whether the border is thick.
 */
function colorsFor(cell: CellScene): CellColors {
  if (cell.mark === 'collapse') return { fill: C.collapse, border: C.collapseBorder, thick: true };
  if (cell.mark === 'open') return { fill: C.open, border: C.openBorder, thick: true };
  if (cell.mark === 'spared') return { fill: C.spared, border: C.sparedBorder, thick: true };
  if (cell.overlay.type === 'collision') return { fill: C.collision, border: C.collisionBorder, thick: true };
  switch (cell.highlight) {
    case 'selected': return { fill: C.selected, border: C.selectedBorder, thick: true };
    case 'split': return { fill: C.split, border: C.splitBorder, thick: true };
    case 'jump': return { fill: C.jump, border: C.jumpBorder, thick: true };
    case 'target': return { fill: C.target, border: C.targetBorder, thick: true };
    case 'none': break;
  }
  if (cell.terrain === 'wall') return { fill: C.wall, border: C.wallBorder, thick: false };
  if (cell.terrain === 'fog') return { fill: C.fog, border: C.fogBorder, thick: false };
  return { fill: C.floor, border: C.floorBorder, thick: false };
}

/**
 * Picks the small glyph drawn in the middle of a square, if any.
 * @param cell - The square.
 * @returns The glyph name, or null.
 */
function glyphFor(cell: CellScene): GlyphName | null {
  if (cell.mark === 'collapse') return 'collapse';
  if (cell.mark === 'open') return 'open';
  if (cell.mark === 'spared') return 'spared';
  if (cell.overlay.type === 'collision') return 'collision';
  if (cell.piece) return null;
  if (cell.highlight === 'split') return 'dot';
  if (cell.highlight === 'jump') return 'diamond';
  if (cell.terrain === 'wall') return 'wall';
  if (cell.terrain === 'fog') return 'fog';
  return null;
}

/**
 * Creates the three.js board renderer: an orthographic camera looking straight at a flat 7x7 grid.
 * It draws exactly the scene it is given and holds no game rules. Pieces pop in when they appear or
 * change owner, marks pulse; both are skipped for reduced motion.
 * @param canvas - The canvas to draw on. Its CSS size decides the drawing size.
 * @param options - Renderer options.
 * @returns The renderer handle.
 * @throws If WebGL is not available.
 */
export function createBoardRenderer(canvas: HTMLCanvasElement, options: BoardRendererOptions): BoardRenderer {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setClearColor(new Color(C.board), 1);
  // World units are squares; y grows upwards, so row r sits at y = GRID - r - 0.5.
  const camera = new OrthographicCamera(0, GRID, GRID, 0, -10, 10);
  const scene = new Scene();
  const geometry = new PlaneGeometry(1, 1);

  const textures: CanvasTexture[] = [];
  const materials: MeshBasicMaterial[] = [];
  const glyphCache = new Map<GlyphName, MeshBasicMaterial>();
  const blobCache = new Map<BlobId, MeshBasicMaterial>();
  const ringCache = new Map<BlobId, MeshBasicMaterial>();
  const ghostCache = new Map<BlobId, MeshBasicMaterial>();

  /**
   * Registers a material so it is freed on dispose.
   * @param material - The material to track.
   * @returns The same material.
   */
  function track(material: MeshBasicMaterial): MeshBasicMaterial {
    materials.push(material);
    return material;
  }

  /**
   * Makes a textured material and tracks both it and its texture.
   * @param texture - Texture to use.
   * @param opacity - Opacity.
   * @returns The material.
   */
  function textured(texture: CanvasTexture, opacity = 1): MeshBasicMaterial {
    textures.push(texture);
    return track(new MeshBasicMaterial({ map: texture, transparent: true, opacity, depthTest: false }));
  }

  /**
   * Gets the shared material of a glyph, creating it on first use.
   * @param name - Glyph name.
   * @returns The material.
   */
  function glyphMaterial(name: GlyphName): MeshBasicMaterial {
    let material = glyphCache.get(name);
    if (!material) {
      material = textured(glyphTexture(name));
      glyphCache.set(name, material);
    }
    return material;
  }

  for (const blob of BLOB_IDS) {
    const texture = blobTexture(blob);
    blobCache.set(blob, textured(texture));
    // The ghost shares the sprite texture but is translucent.
    ghostCache.set(blob, track(new MeshBasicMaterial({ map: texture, transparent: true, opacity: RENDER_CONFIG.ghostOpacity, depthTest: false })));
    const ring = textured(glyphTexture('ring'));
    ring.color = new Color(blobAccent(blob));
    ringCache.set(blob, ring);
  }

  /**
   * Makes a flat-colored material.
   * @param color - CSS color.
   * @returns The tracked material.
   */
  function solid(color: string): MeshBasicMaterial {
    return track(new MeshBasicMaterial({ color, depthTest: false }));
  }

  /**
   * Creates a mesh for one layer of a square.
   * @param material - Its material.
   * @param order - Draw order; higher is on top.
   * @returns The mesh, added to the scene.
   */
  function layer(material: MeshBasicMaterial, order: number): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  }

  const cells: CellMeshes[] = [];
  for (let index = 0; index < GRID * GRID; index++) {
    const row = Math.floor(index / GRID);
    const col = index % GRID;
    const meshes: CellMeshes = {
      border: layer(solid(C.floorBorder), 1),
      fill: layer(solid(C.floor), 2),
      glyph: layer(glyphMaterial('dot'), 3),
      overlay: layer(ringCache.get('goop') ?? glyphMaterial('ring'), 4),
      piece: layer(blobCache.get('goop') ?? glyphMaterial('dot'), 5),
      shield: layer(glyphMaterial('shield'), 6),
      cursor: layer(glyphMaterial('cursor'), 7),
      popStart: null,
      pieceKey: '',
    };
    for (const mesh of [meshes.border, meshes.fill, meshes.glyph, meshes.overlay, meshes.piece, meshes.shield, meshes.cursor]) {
      mesh.position.set(col + 0.5, GRID - row - 0.5, 0);
    }
    cells.push(meshes);
  }

  let current: BoardScene | null = null;
  let frame = 0;
  let disposed = false;
  let firstUpdate = true;

  /**
   * Applies the current scene to the meshes (colors, textures, visibility) at time `now`.
   * @param now - Clock in milliseconds, for animations.
   * @returns True when another frame is needed to keep animating.
   */
  function paint(now: number): boolean {
    let animating = false;
    if (!current) return false;
    const size = 1 - RENDER_CONFIG.gap;
    current.cells.forEach((cell, index) => {
      const meshes = cells[index];
      if (!meshes) return;
      const colors = colorsFor(cell);
      const bw = colors.thick ? RENDER_CONFIG.borderThick : RENDER_CONFIG.borderThin;
      meshes.border.scale.set(size, size, 1);
      meshes.fill.scale.set(size - bw * 2, size - bw * 2, 1);
      (meshes.border.material as MeshBasicMaterial).color.set(colors.border);
      (meshes.fill.material as MeshBasicMaterial).color.set(colors.fill);

      // Marks pulse so they are noticed; everything else is static.
      const pulsing = cell.mark === 'collapse' || cell.mark === 'open';
      const pulse = pulsing && !options.reducedMotion ? 0.92 + 0.08 * Math.sin((now / RENDER_CONFIG.pulseMs) * Math.PI * 2) : 1;
      if (pulsing && !options.reducedMotion) animating = true;

      const glyph = glyphFor(cell);
      meshes.glyph.visible = glyph !== null;
      if (glyph) {
        meshes.glyph.material = glyphMaterial(glyph);
        const glyphScale = glyph === 'dot' || glyph === 'diamond' ? 0.5 : glyph === 'wall' ? 0.7 : 0.62;
        meshes.glyph.scale.set(glyphScale * pulse, glyphScale * pulse, 1);
      }

      // Secret Moves overlay: a ring for a revealed move, a ghost blob for the pending choice.
      const overlay = cell.overlay;
      meshes.overlay.visible = overlay.type === 'reveal' || overlay.type === 'ghost';
      if (overlay.type === 'reveal') {
        meshes.overlay.material = ringCache.get(overlay.blob) ?? glyphMaterial('ring');
        meshes.overlay.scale.set(size * 0.95, size * 0.95, 1);
      } else if (overlay.type === 'ghost') {
        meshes.overlay.material = ghostCache.get(overlay.blob) ?? glyphMaterial('dot');
        const s = RENDER_CONFIG.spriteScale * size;
        meshes.overlay.scale.set(s, s, 1);
      }

      // Piece, with a pop when it is new or changed owner.
      const piece = cell.piece;
      const key = piece ? piece.blob : '';
      if (key !== meshes.pieceKey) {
        meshes.pieceKey = key;
        meshes.popStart = piece && !firstUpdate && !options.reducedMotion ? now : null;
      }
      meshes.piece.visible = piece !== null;
      meshes.shield.visible = piece?.shielded === true;
      if (piece) {
        meshes.piece.material = blobCache.get(piece.blob) ?? glyphMaterial('dot');
        let scale = RENDER_CONFIG.spriteScale * size;
        if (meshes.popStart !== null) {
          const t = Math.min(1, (now - meshes.popStart) / RENDER_CONFIG.popMs);
          // Ease-out with a small overshoot: a quick, springy pop.
          const eased = 1 - Math.pow(1 - t, 3);
          const overshoot = 1 + 0.12 * Math.sin(t * Math.PI);
          scale *= (RENDER_CONFIG.popFrom + (1 - RENDER_CONFIG.popFrom) * eased) * overshoot;
          if (t >= 1) meshes.popStart = null;
          else animating = true;
        }
        meshes.piece.scale.set(scale, scale, 1);
        meshes.shield.scale.set(size * 0.96, size * 0.96, 1);
      }

      const isCursor = current?.cursor === index;
      meshes.cursor.visible = isCursor;
      if (isCursor) meshes.cursor.scale.set(size, size, 1);
    });
    firstUpdate = false;
    return animating;
  }

  /**
   * Draws one frame and schedules the next only while something is animating.
   * @param now - Timestamp from requestAnimationFrame.
   * @returns Nothing.
   */
  function tick(now: number): void {
    frame = 0;
    if (disposed) return;
    const again = paint(now);
    renderer.render(scene, camera);
    if (again) frame = requestAnimationFrame(tick);
  }

  /**
   * Asks for a redraw on the next animation frame, once.
   * @returns Nothing.
   */
  function requestDraw(): void {
    if (!frame && !disposed) frame = requestAnimationFrame(tick);
  }

  /**
   * Matches the drawing buffer to the canvas' CSS size and the device pixel ratio.
   * @returns Nothing.
   */
  function resize(): void {
    if (disposed) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, RENDER_CONFIG.maxPixelRatio));
    renderer.setSize(width, height, false);
    requestDraw();
  }

  resize();

  return {
    update(next: BoardScene): void {
      current = next;
      requestDraw();
    },
    resize,
    dispose(): void {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      for (const texture of textures) texture.dispose();
      for (const material of materials) material.dispose();
      geometry.dispose();
      // No forced context loss: React StrictMode re-mounts onto the same canvas, and a lost context
      // cannot be recreated there. The context is released when the canvas element is removed.
      renderer.dispose();
    },
  };
}
