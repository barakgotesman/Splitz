import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  CylinderGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NormalBlending,
  PlaneGeometry,
  SphereGeometry,
} from 'three';
import type { BufferGeometry, Material, Texture } from 'three';

/** Options of a textured material. */
export interface TexturedOptions {
  /** Draw additively (light that adds to what is behind it). */
  readonly additive?: boolean;
  /** Overall opacity, 0 to 1. */
  readonly opacity?: number;
  /** Tint multiplied with the texture. */
  readonly color?: string;
  /** Keep fog off, so distant neon does not fade into the haze. */
  readonly fog?: boolean;
}

/** A small box of tools that builds meshes while remembering everything that needs freeing. */
export interface Kit {
  /** A lit flat-shaded material, optionally glowing on its own. */
  readonly lambert: (color: string, emissive?: string, emissiveIntensity?: number) => MeshLambertMaterial;
  /** An unlit material. */
  readonly basic: (color: string, opacity?: number) => MeshBasicMaterial;
  /** An unlit textured material that supports transparency and additive light. */
  readonly textured: (texture: Texture, options?: TexturedOptions) => MeshBasicMaterial;
  /** A box mesh. */
  readonly box: (w: number, h: number, d: number, material: Material) => Mesh;
  /** A low-poly cylinder mesh. */
  readonly cylinder: (radiusTop: number, radiusBottom: number, height: number, material: Material, segments?: number) => Mesh;
  /** A low-poly sphere mesh. */
  readonly sphere: (radius: number, material: Material) => Mesh;
  /** A plane mesh facing +z. */
  readonly plane: (w: number, h: number, material: Material) => Mesh;
  /** Registers a texture to be freed on dispose and returns it. */
  readonly own: <T extends Texture>(texture: T) => T;
  /** Frees every geometry, material and texture the kit made or was handed. */
  readonly dispose: () => void;
}

/**
 * Creates a kit. Geometries and materials are cached by their parameters, so many identical
 * parts share one GPU buffer.
 * @returns The kit.
 */
export function createKit(): Kit {
  const geometries = new Map<string, BufferGeometry>();
  const materials = new Map<string, Material>();
  const textures = new Set<Texture>();

  /**
   * Gets a cached geometry or makes it.
   * @param key - Cache key.
   * @param make - Factory.
   * @returns The geometry.
   */
  function geometry(key: string, make: () => BufferGeometry): BufferGeometry {
    let g = geometries.get(key);
    if (!g) {
      g = make();
      geometries.set(key, g);
    }
    return g;
  }

  /**
   * Gets a cached material or makes it.
   * @param key - Cache key.
   * @param make - Factory.
   * @returns The material.
   */
  function material<T extends Material>(key: string, make: () => T): T {
    let m = materials.get(key) as T | undefined;
    if (!m) {
      m = make();
      materials.set(key, m);
    }
    return m;
  }

  const textureIds = new WeakMap<Texture, number>();
  let nextTextureId = 1;

  return {
    lambert: (color, emissive, emissiveIntensity = 1) =>
      material(`l:${color}:${emissive ?? ''}:${emissiveIntensity}`, () =>
        new MeshLambertMaterial({
          color,
          flatShading: true,
          emissive: new Color(emissive ?? '#000000'),
          emissiveIntensity,
        }),
      ),
    basic: (color, opacity = 1) =>
      material(`b:${color}:${opacity}`, () => new MeshBasicMaterial({ color, transparent: opacity < 1, opacity })),
    textured: (texture, options = {}) => {
      textures.add(texture);
      let id = textureIds.get(texture);
      if (id === undefined) {
        id = nextTextureId++;
        textureIds.set(texture, id);
      }
      const { additive = false, opacity = 1, color = '#ffffff', fog = true } = options;
      return material(`t:${id}:${additive}:${opacity}:${color}:${fog}`, () =>
        new MeshBasicMaterial({
          map: texture,
          color,
          transparent: true,
          opacity,
          depthWrite: !additive,
          blending: additive ? AdditiveBlending : NormalBlending,
          fog,
        }),
      );
    },
    box: (w, h, d, mat) => new Mesh(geometry(`box:${w}:${h}:${d}`, () => new BoxGeometry(w, h, d)), mat),
    cylinder: (rt, rb, h, mat, segments = 10) =>
      new Mesh(geometry(`cyl:${rt}:${rb}:${h}:${segments}`, () => new CylinderGeometry(rt, rb, h, segments)), mat),
    sphere: (r, mat) => new Mesh(geometry(`sph:${r}`, () => new SphereGeometry(r, 10, 8)), mat),
    plane: (w, h, mat) => new Mesh(geometry(`plane:${w}:${h}`, () => new PlaneGeometry(w, h)), mat),
    own: (texture) => {
      textures.add(texture);
      return texture;
    },
    dispose: () => {
      for (const g of geometries.values()) g.dispose();
      for (const m of materials.values()) m.dispose();
      for (const t of textures) t.dispose();
      geometries.clear();
      materials.clear();
      textures.clear();
    },
  };
}
