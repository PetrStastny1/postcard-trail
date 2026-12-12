import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Catalog } from '../content/types.ts'
import { citiesView, clusterCities, fullMapView, landPaths, maxZoomStep, project, zoomView, type MapCluster, type MapView, type PlacedCity } from './europeMap.ts'

const catalog = JSON.parse(readFileSync(new URL('../content/catalog.json', import.meta.url), 'utf8')) as Catalog
const placed: PlacedCity[] = catalog.cities.map((city) => ({ cityId: city.id, ...project(city.coordinates) }))
const target = 44
/** About "10 cities" in words at 14 px bold. */
const groupWidth = 72
const widthOf = (cluster: MapCluster) => (cluster.cityIds.length > 1 ? groupWidth : target)

function expectNoTouchingTargets(clusters: MapCluster[], frame: { width: number; height: number }) {
  for (const [index, first] of clusters.entries()) {
    const half = widthOf(first) / 2
    assert.ok(first.x >= half - 1e-9 && first.x <= frame.width - half + 1e-9, `${first.cityIds} inside the frame horizontally`)
    assert.ok(first.y >= target / 2 && first.y <= frame.height - target / 2, `${first.cityIds} inside the frame vertically`)
    for (const second of clusters.slice(index + 1)) {
      const apart = Math.abs(first.x - second.x) >= (widthOf(first) + widthOf(second)) / 2 - 1e-9 || Math.abs(first.y - second.y) >= target
      assert.ok(apart, `${first.cityIds} and ${second.cityIds} do not touch`)
    }
  }
}

test('every released city lies inside the whole map', () => {
  for (const city of placed) {
    assert.ok(city.x > 0 && city.x < fullMapView.width && city.y > 0 && city.y < fullMapView.height, city.cityId)
  }
})

for (const width of [288, 500, 900]) {
  test(`at ${width} px every city is in exactly one target and no two targets touch`, () => {
    const frame = { width, height: (width * fullMapView.height) / fullMapView.width, target, groupWidth }
    const clusters = clusterCities(placed, fullMapView, frame)
    assert.deepEqual(clusters.flatMap((cluster) => cluster.cityIds).sort(), placed.map((city) => city.cityId).sort())
    expectNoTouchingTargets(clusters, frame)
  })
}

test('a small map groups Vienna with Bratislava, a zoomed view on them splits them', () => {
  const frame = { width: 288, height: (288 * fullMapView.height) / fullMapView.width, target, groupWidth }
  const vienna = clusterCities(placed, fullMapView, frame).find((cluster) => cluster.cityIds.includes('vienna'))
  assert.ok(vienna?.cityIds.includes('bratislava'))

  const centre = project({ lat: 48.18, lon: 16.74 })
  const width = 15
  const height = (width * fullMapView.height) / fullMapView.width
  const view = { x: centre.x - width / 2, y: centre.y - height / 2, width, height }
  const clusters = clusterCities(placed, view, frame)
  assert.deepEqual(
    clusters.filter((cluster) => cluster.cityIds.includes('vienna') || cluster.cityIds.includes('bratislava')).map((cluster) => cluster.cityIds),
    [['bratislava'], ['vienna']],
  )
  assert.ok(!clusters.some((cluster) => cluster.cityIds.includes('paris')), 'cities outside the view are left out')
  expectNoTouchingTargets(clusters, frame)
})

const spacing = target + 8
const frameFor = (width: number) => ({ width, height: (width * fullMapView.height) / fullMapView.width, target, groupWidth })
const inside = (city: PlacedCity, view: MapView) => city.x >= view.x && city.x <= view.x + view.width && city.y >= view.y && city.y <= view.y + view.height

test('a group close enough is zoomed only as far as its two cities need to stand apart', () => {
  // Two cities 30 px apart on the nearer axis in a 300 px frame need 52 / 30 ≈ 1.73×, less than the maximum.
  const view: MapView = { x: 0, y: 0, width: 300, height: 300 * (fullMapView.height / fullMapView.width) }
  const pair: PlacedCity[] = [
    { cityId: 'a', x: 140, y: 120 },
    { cityId: 'b', x: 170, y: 125 },
  ]
  const zoomed = zoomView(pair, view, { width: 300, spacing })
  assert.ok(Math.abs(view.width / zoomed.width - spacing / 30) < 1e-9, 'zoom factor')
  const clusters = clusterCities(pair, zoomed, frameFor(300))
  assert.deepEqual(clusters.map((cluster) => cluster.cityIds), [['a'], ['b']])
  assert.ok(Math.abs(clusters[0].x - clusters[1].x) >= spacing - 1e-9)
})

test('each click zooms at most the maximum step and keeps every city of the group in view', () => {
  for (const width of [288, 500, 900]) {
    for (const cluster of clusterCities(placed, fullMapView, frameFor(width)).filter((candidate) => candidate.cityIds.length > 1)) {
      const members = placed.filter((city) => cluster.cityIds.includes(city.cityId))
      const zoomed = zoomView(members, fullMapView, { width, spacing })
      assert.ok(fullMapView.width / zoomed.width <= maxZoomStep + 1e-9, `${cluster.cityIds} at ${width} px zooms at most ${maxZoomStep}×`)
      assert.ok(zoomed.width < fullMapView.width, `${cluster.cityIds} at ${width} px zooms in`)
      for (const city of members) assert.ok(inside(city, zoomed), `${city.cityId} stays in view at ${width} px`)
    }
  }
})

test('Vienna and Bratislava get their own targets after a few clicks on their group', () => {
  const frame = frameFor(288)
  let view = fullMapView
  for (let clicks = 1; clicks <= 4; clicks++) {
    const group = clusterCities(placed, view, frame).find((cluster) => cluster.cityIds.includes('vienna')) as MapCluster
    if (!group.cityIds.includes('bratislava')) return
    view = zoomView(placed.filter((city) => group.cityIds.includes(city.cityId)), view, { width: frame.width, spacing })
  }
  const vienna = clusterCities(placed, view, frame).find((cluster) => cluster.cityIds.includes('vienna'))
  assert.deepEqual(vienna?.cityIds, ['vienna'])
})

test('every click on a group zooms in, also after earlier clicks and on groups pushed in from the frame edge', () => {
  for (let width = 280; width <= 520; width += 2) {
    const frame = frameFor(width)
    const explore = (view: MapView, depth: number) => {
      for (const cluster of clusterCities(placed, view, frame).filter((candidate) => candidate.cityIds.length > 1)) {
        const members = placed.filter((city) => cluster.cityIds.includes(city.cityId))
        const zoomed = zoomView(members, view, { width, spacing })
        assert.ok(zoomed.width < view.width - 1e-9, `${cluster.cityIds} at ${width} px after ${3 - depth} clicks zooms in`)
        if (depth > 0) explore(zoomed, depth - 1)
      }
    }
    explore(fullMapView, 3)
  }
})

test('the overview cut holds every city with a margin, in the aspect ratio of the outline and inside the whole map', () => {
  const view = citiesView(placed)
  assert.ok(Math.abs(view.width / view.height - fullMapView.width / fullMapView.height) < 1e-9)
  assert.ok(view.x >= 0 && view.y >= 0 && view.x + view.width <= fullMapView.width && view.y + view.height <= fullMapView.height)
  for (const city of placed) assert.ok(inside(city, view), city.cityId)
})

test('the land reaches half the map past the east and south sides of the whole map that has land, so no edge of a cut is a drawn coast', () => {
  const points = landPaths[0].slice(1, -1).split(/L|ZM/).map((pair) => pair.split(' ').map(Number))
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  assert.ok(Math.max(...xs) > fullMapView.width * 1.5, 'east')
  assert.ok(Math.max(...ys) > fullMapView.height * 1.5, 'south')
})

test('with a group target at most a quarter of the map wide, every city gets its own target within five clicks', () => {
  for (let width = 230; width <= 720; width += 10) {
    const frame = { ...frameFor(width), groupWidth: Math.max(target, width / 4) }
    for (const city of placed) {
      let view = citiesView(placed)
      for (let clicks = 0; ; clicks++) {
        const group = clusterCities(placed, view, frame).find((cluster) => cluster.cityIds.includes(city.cityId)) as MapCluster
        if (group.cityIds.length === 1) break
        assert.ok(clicks < 5, `${city.cityId} at ${width} px`)
        view = zoomView(placed.filter((candidate) => group.cityIds.includes(candidate.cityId)), view, { width, spacing })
      }
    }
  }
})

// The zoom-out button in the top left corner with the gap around it: on a phone, and on a computer with its larger targets.
const zoomOutCorners = [
  { device: 'a phone', widths: [280, 331, 346, 520], target: 44, groupWidth: 84, keepClear: { width: 120, height: 56 } },
  { device: 'a computer', widths: [570, 744, 900], target: 48, groupWidth: 109, keepClear: { width: 156, height: 68 } },
]

/** Every view reached by clicks on groups from the overview, at most `depth` clicks deep, with its targets drawn around the button. */
function zoomedViews(frame: { width: number; height: number; target: number; groupWidth: number; keepClear: { width: number; height: number } }, depth: number): MapCluster[][] {
  const explore = (view: MapView, clusters: MapCluster[], left: number): MapCluster[][] =>
    clusters
      .filter((cluster) => cluster.cityIds.length > 1)
      .flatMap((cluster) => {
        const members = placed.filter((city) => cluster.cityIds.includes(city.cityId))
        const zoomed = zoomView(members, view, { width: frame.width, spacing: frame.target + 8 })
        const drawn = clusterCities(placed, zoomed, frame)
        return [drawn, ...(left > 1 ? explore(zoomed, drawn, left - 1) : [])]
      })
  const overview = citiesView(placed)
  // The whole map has no zoom-out button, so nothing is kept clear there.
  return explore(overview, clusterCities(placed, overview, { ...frame, keepClear: undefined }), depth)
}

for (const { device, widths, target: side, groupWidth: groupSide, keepClear } of zoomOutCorners) {
  test(`on ${device} no target of a zoomed map lies under the zoom-out button, none touch and all stay in the frame`, () => {
    for (const width of widths) {
      const frame = { width, height: (width * fullMapView.height) / fullMapView.width, target: side, groupWidth: groupSide, keepClear }
      const views = zoomedViews(frame, 3)
      assert.ok(views.length > 0, `${width} px has groups to zoom`)
      for (const clusters of views) {
        const boxes = clusters.map((cluster) => {
          const half = (cluster.cityIds.length > 1 ? groupSide : side) / 2
          return { name: cluster.cityIds.join(' '), left: cluster.x - half, right: cluster.x + half, top: cluster.y - side / 2, bottom: cluster.y + side / 2 }
        })
        for (const [index, box] of boxes.entries()) {
          assert.ok(box.left >= keepClear.width - 1e-9 || box.top >= keepClear.height - 1e-9, `${box.name} at ${width} px is clear of the button`)
          assert.ok(box.left >= -1e-9 && box.right <= width + 1e-9 && box.top >= -1e-9 && box.bottom <= frame.height + 1e-9, `${box.name} at ${width} px is inside the frame`)
          for (const other of boxes.slice(index + 1)) {
            assert.ok(box.right <= other.left + 1e-9 || other.right <= box.left + 1e-9 || box.bottom <= other.top + 1e-9 || other.bottom <= box.top + 1e-9, `${box.name} and ${other.name} at ${width} px do not touch`)
          }
        }
      }
    }
  })
}
