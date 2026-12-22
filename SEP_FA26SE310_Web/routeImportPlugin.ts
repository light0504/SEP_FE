import type { Plugin } from 'vite'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

type Coordinate = [number, number]
type Waypoint = { name: string; coordinate: Coordinate }
type GuidePoint = { afterStopIndex: number; coordinate: Coordinate }

function googleUrl(input: string): URL {
  const url = new URL(input)
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
    !(url.hostname === 'maps.app.goo.gl' || (['www.google.com', 'maps.google.com', 'google.com'].includes(url.hostname) && url.pathname.startsWith('/maps/dir')))) {
    throw new Error('Chỉ hỗ trợ liên kết chỉ đường Google Maps.')
  }
  return url
}

async function expand(input: string): Promise<URL> {
  let url = googleUrl(input)
  for (let i = 0; i < 5 && url.hostname === 'maps.app.goo.gl'; i++) {
    const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15000) })
    const location = response.headers.get('location')
    if (!location) throw new Error('Không thể mở liên kết Google Maps.')
    url = googleUrl(new URL(location, url).href)
  }
  if (url.hostname === 'maps.app.goo.gl') throw new Error('Không thể mở liên kết Google Maps.')
  return url
}

function coordinate(lat: number, lon: number): Coordinate {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    throw new Error('Tọa độ Google Maps không hợp lệ.')
  }
  return [lat, lon]
}

function parsePair(text: string): Coordinate | null {
  const match = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*,\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))$/.exec(text.trim())
  return match ? coordinate(Number(match[1]), Number(match[2])) : null
}

export function parseGoogleDirections(url: URL): { stops: Waypoint[]; mode: 'driving' } {
  const path = url.pathname.slice('/maps/dir/'.length).split('/').filter(Boolean)
  const end = path.findIndex(part => part.startsWith('@') || part.startsWith('data='))
  const data = decodeURIComponent(path.find(part => part.startsWith('data=')) ?? '')
  const encodedMode = [...data.matchAll(/!3e(\d+)(?=!|$)/g)].at(-1)?.[1]
  const queryMode = url.searchParams.get('travelmode')?.toLowerCase()
  const legacyMode = url.searchParams.get('dirflg')?.toLowerCase()
  if (encodedMode === '2' || queryMode === 'walking' || legacyMode === 'w') throw new Error('Liên kết là tuyến đi bộ. Hãy chia sẻ tuyến ô tô.')
  if ((encodedMode && encodedMode !== '0') || (queryMode && queryMode !== 'driving') || (legacyMode && legacyMode !== 'd')) {
    throw new Error('Chỉ hỗ trợ tuyến ô tô.')
  }
  const queryStops = url.searchParams.has('origin') || url.searchParams.has('destination')
  const labels = queryStops
    ? [url.searchParams.get('origin') ?? '', ...(url.searchParams.get('waypoints')?.split('|') ?? []), url.searchParams.get('destination') ?? '']
    : (end < 0 ? path : path.slice(0, end)).map(name => decodeURIComponent(name.replace(/\+/g, ' ')))
  const locations = [...data.matchAll(/!1m0(?=!|$)|!1m5!1m1!1s[^!]+!2m2!1d(-?[\d.]+)!2d(-?[\d.]+)/g)]
  if (labels.length < 2 || labels.length > 25 || labels.some(label => !label.trim())) {
    throw new Error('Liên kết cần có từ 2 đến 25 điểm đi và đến cụ thể.')
  }
  const stops = labels.map((name, index) => {
    const direct = parsePair(name)
    if (direct) return { name: direct.join(', '), coordinate: direct }
    const location = locations.length === labels.length ? locations[index] : undefined
    if (!location?.[1] || !location?.[2]) throw new Error(`Chưa có tọa độ của điểm ${index + 1}. Hãy dùng link chỉ đường chứa tọa độ.`)
    return { name, coordinate: coordinate(Number(location[2]), Number(location[1])) }
  })
  return { stops, mode: 'driving' }
}

async function importRoute(input: string, guides: GuidePoint[]) {
  const url = await expand(input)
  const { stops, mode } = parseGoogleDirections(url)
  if (stops.length + guides.length > 25) throw new Error('Tối đa 25 điểm bao gồm các điểm bổ sung.')
  for (const guide of guides) {
    if (!guide || !Number.isInteger(guide.afterStopIndex) || guide.afterStopIndex < 0 || guide.afterStopIndex >= stops.length - 1 || !Array.isArray(guide.coordinate) || guide.coordinate.length !== 2) {
      throw new Error('Điểm bổ sung không hợp lệ.')
    }
    coordinate(guide.coordinate[0], guide.coordinate[1])
  }
  const stopIndices: number[] = []
  const routingPoints = stops.flatMap((stop, index) => {
    stopIndices.push(index + guides.filter(guide => guide.afterStopIndex < index).length)
    return [stop.coordinate, ...guides.filter(guide => guide.afterStopIndex === index).map(guide => guide.coordinate)]
  })
  const coordinates = routingPoints.map(point => [point[1], point[0]].join(',')).join(';')
  const options = new URLSearchParams({ overview: 'full', geometries: 'geojson', continue_straight: 'true' })
  const response = await fetch(`https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordinates}?${options}`, {
    signal: AbortSignal.timeout(25000), redirect: 'error', headers: { 'User-Agent': 'SeatChain-local-route-preview/1.0' },
  })
  if (!response.ok) throw new Error('Không thể dựng đường đi từ OpenStreetMap.')
  const result = await response.json() as { code: string; waypoints?: { location: [number, number]; distance: number }[]; routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[] }
  const route = result.routes?.[0]
  if (result.code !== 'Ok' || !route || route.geometry.coordinates.length < 2 || result.waypoints?.length !== routingPoints.length) throw new Error('Không tìm thấy đường đi qua các điểm trên.')
  const matchedStops = stops.map((stop, index) => {
    const matched = result.waypoints![stopIndices[index]]
    const [lon, lat] = matched.location
    return { ...stop, snappedCoordinate: coordinate(lat, lon), snapDistanceMeters: matched.distance }
  })
  return { stops: matchedStops, mode, points: route.geometry.coordinates.map(([lon, lat]) => coordinate(lat, lon)), distanceMeters: route.distance, durationSeconds: route.duration }
}

export function routeImportPlugin(): Plugin {
  return {
    name: 'local-route-import',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__route-import', async (req, res) => {
        const address = req.socket.remoteAddress
        if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address ?? '') || req.method !== 'GET') {
          res.statusCode = 404
          res.end()
          return
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        try {
          const params = new URL(req.url ?? '/', 'http://localhost').searchParams
          const input = params.get('url')
          if (!input || input.length > 12000) throw new Error('Nhập liên kết Google Maps hợp lệ.')
          const guideText = params.get('guides') ?? '[]'
          if (guideText.length > 4000) throw new Error('Quá nhiều điểm bổ sung.')
          const guides = JSON.parse(guideText) as GuidePoint[]
          if (!Array.isArray(guides) || guides.length > 23) throw new Error('Danh sách điểm bổ sung không hợp lệ.')
          res.end(JSON.stringify(await importRoute(input, guides)))
        } catch (error) {
          res.statusCode = 400
          res.end(JSON.stringify({ message: error instanceof Error ? error.message : 'Không thể import tuyến đường.' }))
        }
      })
    },
  }
}

export function trackingPreviewPlugin(): Plugin {
  return {
    name: 'local-tracking-preview',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__tracking-preview', async (req, res) => {
        if (req.method !== 'GET' || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) {
          res.statusCode = 404
          res.end()
          return
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        try {
          res.end(await readFile(resolve(server.config.root, '../../SeatChain-Tracking/target/tracking-preview.json')))
        } catch {
          res.statusCode = 503
          res.end(JSON.stringify({message: 'Chưa tạo dữ liệu mô phỏng từ Tracking BE.'}))
        }
      })
    },
  }
}
