import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, Group, Mesh, MeshLambertMaterial } from 'three'
import { cutOut } from '../src/world/shared/cut-out.ts'
import { standAside } from '../src/world/shared/stand-aside.ts'

test('places with different numbers of posts never share a program', () => {
  const nameFor = (posts: number): string => {
    const mesh = new Mesh(new BoxGeometry(), new MeshLambertMaterial()), root = new Group()
    mesh.name = 'metal'
    root.add(mesh)
    standAside(root, new Set(['metal']), Array.from({ length: posts }, (_, x) => ({ x, z: 0, reach: 1, half: 0.3 })), { x: 0, z: 0 })
    cutOut(root, () => true)
    return mesh.material.customProgramCacheKey()
  }
  assert.equal(nameFor(3), nameFor(3))
  assert.notEqual(nameFor(3), nameFor(8))
})
