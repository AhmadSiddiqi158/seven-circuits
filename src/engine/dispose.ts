import { InstancedMesh, Light, Material, SkinnedMesh, Texture, type BufferGeometry, type Object3D } from 'three'

/** Frees everything a subtree holds on the graphics card and removes it from its parent. */
export function disposeTree(root: Object3D): void {
  const materials = new Set<Material>()
  root.traverse((node) => {
    const { geometry, material } = node as { geometry?: BufferGeometry; material?: Material | Material[] }
    geometry?.dispose()
    for (const m of material ? [material].flat() : []) materials.add(m)
    if (node instanceof InstancedMesh) node.dispose()
    if (node instanceof SkinnedMesh) node.skeleton.dispose()
    if (node instanceof Light) node.dispose()
  })
  for (const m of materials) {
    for (const value of Object.values(m)) if (value instanceof Texture) value.dispose()
    m.dispose()
  }
  root.removeFromParent()
}
