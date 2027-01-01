import { Matrix4, Mesh } from 'three';
import type { BufferGeometry, Material, Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Merges the static meshes of a machine into one mesh per material, so a cabinet built from forty
 * boxes costs a handful of draw calls. Meshes that move (anything flagged `userData.animated`, or
 * under a flagged parent), that are drawn in a special order, or that are not plain meshes are left alone.
 * The merged meshes keep the `machine` and `noPick` tags so taps still work.
 * @param root - The machine group. Its own transform is preserved.
 * @returns The merged geometries, which the caller must dispose.
 */
export function mergeStatic(root: Object3D): BufferGeometry[] {
  root.updateMatrixWorld(true);
  const toRoot = new Matrix4().copy(root.matrixWorld).invert();
  const byMaterial = new Map<Material, { meshes: Mesh[]; geometries: BufferGeometry[] }>();

  /**
   * True when the mesh or one of its parents below the root is animated.
   * @param node - The mesh.
   * @returns Whether it must stay separate.
   */
  function isAnimated(node: Object3D): boolean {
    for (let n: Object3D | null = node; n && n !== root; n = n.parent) if (n.userData.animated) return true;
    return false;
  }

  root.traverse((node) => {
    if (!(node instanceof Mesh) || Array.isArray(node.material) || node.renderOrder !== 0 || isAnimated(node)) return;
    const geometry = node.geometry.clone();
    geometry.applyMatrix4(new Matrix4().multiplyMatrices(toRoot, node.matrixWorld));
    const entry = byMaterial.get(node.material) ?? { meshes: [], geometries: [] };
    entry.meshes.push(node);
    entry.geometries.push(geometry);
    byMaterial.set(node.material, entry);
  });

  const created: BufferGeometry[] = [];
  for (const [material, { meshes, geometries }] of byMaterial) {
    const first = meshes[0];
    if (!first) continue;
    if (meshes.length < 2) {
      for (const g of geometries) g.dispose();
      continue;
    }
    const merged = mergeGeometries(geometries);
    for (const g of geometries) g.dispose();
    if (!merged) continue;
    for (const mesh of meshes) mesh.removeFromParent();
    const mesh = new Mesh(merged, material);
    mesh.userData = { ...first.userData };
    root.add(mesh);
    created.push(merged);
  }
  return created;
}
