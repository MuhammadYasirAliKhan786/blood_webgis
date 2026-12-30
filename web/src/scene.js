import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

export function createModelScene(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(container.clientWidth, container.clientHeight)
  container.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 5000)
  camera.position.set(30, 25, 30)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.target.set(0, 0, 0)

  scene.add(new THREE.AmbientLight(0xffffff, 1.4))
  const sun = new THREE.DirectionalLight(0xffffff, 2.2)
  sun.position.set(40, 80, 30)
  scene.add(sun)

  const grid = new THREE.GridHelper(200, 40, 0x475569, 0x334155)
  scene.add(grid)

  let modelGroup = null

  function clearModel() {
    if (!modelGroup) return
    scene.remove(modelGroup)
    modelGroup.traverse((object) => {
      if (object.geometry) object.geometry.dispose()
      if (object.material) {
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose())
        else object.material.dispose()
      }
    })
    modelGroup = null
  }

  function renderModel(model) {
    clearModel()
    container.classList.remove('hidden')
    modelGroup = new THREE.Group()
    const box = new THREE.Box3()

    for (const element of model.elements ?? []) {
      const { rect, z, height, color, category } = element
      const geometry = new THREE.BoxGeometry(rect.width, height, rect.depth)
      const material = new THREE.MeshStandardMaterial({
        color: color || '#cbd5e1',
        roughness: category === 'window' ? 0.1 : 0.75,
        metalness: 0.05,
        transparent: category === 'window',
        opacity: category === 'window' ? 0.45 : 1,
      })
      const mesh = new THREE.Mesh(geometry, material)
      mesh.position.set(rect.x + rect.width / 2, z + height / 2, -(rect.y + rect.depth / 2))
      const edges = new THREE.EdgesGeometry(geometry)
      mesh.add(new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.22 })))
      modelGroup.add(mesh)
      box.expandByObject(mesh)
    }

    scene.add(modelGroup)
    if (!box.isEmpty()) {
      const center = box.getCenter(new THREE.Vector3())
      const size = box.getSize(new THREE.Vector3())
      const maxDim = Math.max(size.x, size.y, size.z, 10)
      controls.target.copy(center)
      camera.position.set(center.x + maxDim * 1.2, center.y + maxDim * 0.9, center.z + maxDim * 1.2)
      camera.near = maxDim / 100
      camera.far = maxDim * 20
      camera.updateProjectionMatrix()
      controls.update()
      grid.scale.setScalar(Math.max(1, maxDim / 200))
    }
  }

  function resize() {
    const width = container.clientWidth
    const height = container.clientHeight
    if (!width || !height) return
    renderer.setSize(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }

  new ResizeObserver(resize).observe(container)

  function animate() {
    requestAnimationFrame(animate)
    controls.update()
    renderer.render(scene, camera)
  }
  animate()

  return { renderModel }
}
