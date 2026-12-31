import { Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl'
import { emptyFeatureCollection } from './geo.js'

setWorkerUrl('/maplibre-gl-worker.cjs')

const EMPTY = emptyFeatureCollection()
const BASEMAP_STYLE = {
  version: 8,
  sources: {
    basemap: {
      type: 'raster',
      tiles: ['/api/tiles/basemap/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors © CARTO',
    },
  },
  layers: [{ id: 'basemap', type: 'raster', source: 'basemap' }],
}

export function createGisMap(container, onMapClick) {
  const map = new MapLibreMap({
    container,
    style: BASEMAP_STYLE,
    center: [72.8775, 19.076],
    zoom: 14,
    pitch: 60,
    bearing: -20,
  })

  map.on('load', () => {
    map.addSource('terrain', {
      type: 'raster-dem',
      tiles: ['/api/tiles/terrain/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 15,
      encoding: 'terrarium',
    })
    map.setTerrain({ source: 'terrain', exaggeration: 1.5 })
    map.setLight({ anchor: 'viewport', position: [1.5, 210, 45] })
    map.addSource('aoi', { type: 'geojson', data: EMPTY })
    map.addLayer({
      id: 'aoi-fill',
      type: 'fill',
      source: 'aoi',
      paint: { 'fill-color': '#38bdf8', 'fill-opacity': 0.18 },
    })
    map.addLayer({
      id: 'aoi-line',
      type: 'line',
      source: 'aoi',
      paint: { 'line-color': '#0ea5e9', 'line-width': 2 },
    })
    map.addSource('generated', { type: 'geojson', data: EMPTY })
    map.addLayer({
      id: 'generated-fill',
      type: 'fill',
      source: 'generated',
      paint: { 'fill-color': '#f59e0b', 'fill-opacity': 0.12 },
    })
    map.addLayer({
      id: 'generated-line',
      type: 'line',
      source: 'generated',
      paint: { 'line-color': '#f59e0b', 'line-width': 2 },
    })
  })

  map.on('click', onMapClick)
  return map
}

export function setSourceData(map, source, data) {
  const existing = map.getSource(source)
  if (existing) existing.setData(data)
}

export function fitMapToCollection(map, collection, bounds) {
  if (bounds) map.fitBounds(bounds, { padding: 80, duration: 500 })
}
