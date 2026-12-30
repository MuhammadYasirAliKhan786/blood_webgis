import 'maplibre-gl/dist/maplibre-gl.css'
import './styles.css'
import { Marker } from 'maplibre-gl'
import { createGisMap, setSourceData, fitMapToCollection } from './map.js'
import { createModelScene } from './scene.js'
import { bboxFeature, polygonFeature, emptyFeatureCollection, collectionBounds, polygonCentroid } from './geo.js'

const byId = (id) => document.getElementById(id)
const samplePolygon = [
  [72.8770, 19.0755],
  [72.8780, 19.0755],
  [72.8780, 19.0765],
  [72.8770, 19.0765],
]

const state = {
  mode: byId('aoi-mode').value,
  polygon: samplePolygon.map((point) => [...point]),
}

let generated = null
let modelMarker = null

const map = createGisMap(byId('map'), (event) => {
  if (state.mode !== 'polygon') return
  state.polygon.push([event.lngLat.lng, event.lngLat.lat])
  updateAoi(false)
})
const scene = createModelScene(byId('scene'))

function setStatus(message, kind = '') {
  const status = byId('status')
  status.textContent = message
  status.className = kind
}

function readBbox() {
  return {
    west: Number(byId('bbox-west').value),
    south: Number(byId('bbox-south').value),
    east: Number(byId('bbox-east').value),
    north: Number(byId('bbox-north').value),
  }
}

function currentAoiCollection() {
  if (state.mode === 'polygon') {
    if (state.polygon.length < 3) return emptyFeatureCollection()
    return { type: 'FeatureCollection', features: [polygonFeature(state.polygon)] }
  }
  const bbox = readBbox()
  if (![bbox.west, bbox.south, bbox.east, bbox.north].every(Number.isFinite) || bbox.west >= bbox.east || bbox.south >= bbox.north) {
    return emptyFeatureCollection()
  }
  return { type: 'FeatureCollection', features: [bboxFeature(bbox)] }
}

function updateAoi(fit = false) {
  const collection = currentAoiCollection()
  setSourceData(map, 'aoi', collection)
  if (fit) fitMapToCollection(map, collection, collectionBounds(collection))
}

function addRoom(room = {}) {
  const card = document.createElement('div')
  card.className = 'room-card'
  card.innerHTML = `
    <div class="grid-2">
      <label>Name <input data-field="name" /></label>
      <label>Type
        <select data-field="kind">
          <option value="room">Room</option>
          <option value="bedroom">Bedroom</option>
          <option value="bathroom">Bathroom</option>
          <option value="kitchen">Kitchen</option>
          <option value="living">Living room</option>
          <option value="office">Office</option>
        </select>
      </label>
      <label>Width (m) <input data-field="width" type="number" min="1" step="any" /></label>
      <label>Depth (m) <input data-field="depth" type="number" min="1" step="any" /></label>
      <label>Floor <input data-field="floor" type="number" min="1" step="1" /></label>
      <label>Furniture <input data-field="furniture" type="checkbox" /></label>
    </div>
    <div class="room-actions"><button type="button" data-remove>Remove</button></div>
  `
  const field = (name) => card.querySelector(`[data-field="${name}"]`)
  field('name').value = room.name ?? ''
  field('kind').value = room.kind ?? 'room'
  field('width').value = room.width ?? 4
  field('depth').value = room.depth ?? 4
  field('floor').value = room.floor ?? 1
  field('furniture').checked = room.furniture ?? true
  card.querySelector('[data-remove]').addEventListener('click', () => card.remove())
  byId('rooms').appendChild(card)
}

function readRooms() {
  return [...document.querySelectorAll('.room-card')].map((card) => ({
    name: card.querySelector('[data-field="name"]').value,
    kind: card.querySelector('[data-field="kind"]').value,
    width: Number(card.querySelector('[data-field="width"]').value),
    depth: Number(card.querySelector('[data-field="depth"]').value),
    floor: Number(card.querySelector('[data-field="floor"]').value),
    furniture: card.querySelector('[data-field="furniture"]').checked,
  }))
}

function buildSpec() {
  const aoi = state.mode === 'polygon'
    ? { polygon: state.polygon.map(([lon, lat]) => ({ lon, lat })) }
    : { bbox: readBbox() }
  return {
    name: byId('project-name').value || 'house',
    aoi,
    floors: Number(byId('floors').value),
    floor_height: Number(byId('floor-height').value),
    wall_thickness: Number(byId('wall-thickness').value),
    rooms: readRooms(),
  }
}

function showModelOnMap(model, geojson) {
  scene.renderModel(model)
  const footprint = geojson.features.find((feature) => feature.properties?.category === 'footprint')
  const ring = footprint?.geometry?.coordinates?.[0]
  const center = ring ? polygonCentroid(ring) : [72.8775, 19.076]
  if (!modelMarker) {
    modelMarker = new Marker({ element: byId('scene'), anchor: 'center' })
      .setLngLat(center)
      .addTo(map)
  } else {
    modelMarker.setLngLat(center)
  }
}

function downloadText(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

async function generate() {
  const spec = buildSpec()
  if (spec.aoi.polygon && spec.aoi.polygon.length < 3) {
    setStatus('Draw at least 3 polygon vertices first.', 'error')
    return
  }
  if (spec.aoi.bbox && (spec.aoi.bbox.west >= spec.aoi.bbox.east || spec.aoi.bbox.south >= spec.aoi.bbox.north)) {
    setStatus('Bounding box must have west < east and south < north.', 'error')
    return
  }
  if (spec.rooms.length === 0) {
    setStatus('Add at least one room.', 'error')
    return
  }
  setStatus('Generating model with Blood...', '')
  byId('generate').disabled = true
  try {
    const response = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(spec),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || `Request failed: ${response.status}`)
    generated = data
    setSourceData(map, 'generated', data.geojson)
    showModelOnMap(data.model, data.geojson)
    byId('downloads').classList.remove('hidden')
    setStatus(`Generated ${data.model.floors.length} floors, ${data.model.rooms.length} rooms, and ${data.model.elements.length} 3D elements.`, 'ok')
  } catch (error) {
    setStatus(error.message, 'error')
  } finally {
    byId('generate').disabled = false
  }
}

byId('aoi-mode').addEventListener('change', (event) => {
  state.mode = event.target.value
  byId('bbox-fields').classList.toggle('hidden', state.mode !== 'bbox')
  byId('aoi-help').textContent = state.mode === 'polygon'
    ? 'Click the map to add polygon vertices. At least 3 points are required.'
    : 'Edit the bounding box coordinates; the map AOI updates automatically.'
  updateAoi(true)
})
for (const id of ['bbox-west', 'bbox-south', 'bbox-east', 'bbox-north']) {
  byId(id).addEventListener('change', () => {
    if (state.mode === 'bbox') updateAoi(true)
  })
}
byId('clear-aoi').addEventListener('click', () => {
  state.polygon = []
  updateAoi(true)
})
byId('add-room').addEventListener('click', () => addRoom())
byId('generate').addEventListener('click', generate)
byId('downloads').addEventListener('click', (event) => {
  const kind = event.target.dataset.download
  if (!kind || !generated) return
  if (kind === 'geojson') downloadText('aoi.geojson', JSON.stringify(generated.geojson), 'application/geo+json')
  if (kind === 'ifc') downloadText('building.ifc', generated.ifc, 'application/x-step')
  if (kind === 'citygml') downloadText('building.xml', generated.citygml, 'application/xml')
  if (kind === 'model') downloadText('model.json', JSON.stringify(generated.model), 'application/json')
})

for (const room of [
  { name: 'Living Room', kind: 'living', width: 8, depth: 6, floor: 1 },
  { name: 'Kitchen', kind: 'kitchen', width: 5, depth: 4, floor: 1 },
  { name: 'Bedroom 1', kind: 'bedroom', width: 4, depth: 4, floor: 1 },
  { name: 'Bathroom 1', kind: 'bathroom', width: 3, depth: 3, floor: 1 },
  { name: 'Bedroom 2', kind: 'bedroom', width: 4, depth: 4, floor: 2 },
  { name: 'Bathroom 2', kind: 'bathroom', width: 3, depth: 3, floor: 2 },
]) addRoom(room)

map.on('load', () => updateAoi(true))
