import test from 'node:test'
import assert from 'node:assert/strict'
import { bboxFeature, polygonFeature, collectionBounds, polygonCentroid } from '../web/src/geo.js'

test('bboxFeature creates a closed polygon ring', () => {
  const feature = bboxFeature({ west: 1, south: 2, east: 3, north: 4 })
  assert.deepEqual(feature.geometry.coordinates[0], [
    [1, 2],
    [3, 2],
    [3, 4],
    [1, 4],
    [1, 2],
  ])
})

test('polygonFeature closes an open ring', () => {
  const feature = polygonFeature([[1, 2], [3, 2], [3, 4]])
  assert.deepEqual(feature.geometry.coordinates[0][3], [1, 2])
})

test('collectionBounds and polygonCentroid handle GeoJSON coordinates', () => {
  const collection = { type: 'FeatureCollection', features: [bboxFeature({ west: 1, south: 2, east: 3, north: 4 })] }
  assert.deepEqual(collectionBounds(collection), [[1, 2], [3, 4]])
  assert.deepEqual(polygonCentroid(collection.features[0].geometry.coordinates[0]), [2, 3])
})
