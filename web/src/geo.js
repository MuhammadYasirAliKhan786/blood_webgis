export function bboxFeature(bbox) {
  const { west, south, east, north } = bbox
  return {
    type: 'Feature',
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [west, south],
        [east, south],
        [east, north],
        [west, north],
        [west, south],
      ]],
    },
    properties: { category: 'aoi' },
  }
}

export function polygonFeature(points) {
  const ring = points.map(([lon, lat]) => [lon, lat])
  if (ring.length > 0) {
    const first = ring[0]
    const last = ring[ring.length - 1]
    if (first[0] !== last[0] || first[1] !== last[1]) ring.push([...first])
  }
  return {
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: [ring] },
    properties: { category: 'aoi' },
  }
}

export function emptyFeatureCollection() {
  return { type: 'FeatureCollection', features: [] }
}

export function collectionBounds(collection) {
  let west = Infinity
  let south = Infinity
  let east = -Infinity
  let north = -Infinity
  function visit(value) {
    if (typeof value?.[0] === 'number' && typeof value?.[1] === 'number') {
      const [lon, lat] = value
      west = Math.min(west, lon)
      south = Math.min(south, lat)
      east = Math.max(east, lon)
      north = Math.max(north, lat)
      return
    }
    if (Array.isArray(value)) value.forEach(visit)
  }
  for (const feature of collection.features ?? []) visit(feature.geometry?.coordinates)
  if (!Number.isFinite(west)) return null
  return [[west, south], [east, north]]
}

export function polygonCentroid(ring) {
  if (!ring?.length) return [0, 0]
  let lon = 0
  let lat = 0
  const points = ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
    ? ring.slice(0, -1)
    : ring
  for (const [x, y] of points) {
    lon += x
    lat += y
  }
  return [lon / points.length, lat / points.length]
}
