import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import test, { afterEach } from 'node:test'
import ts from '../SEP_FA26SE310_Web/node_modules/typescript/lib/typescript.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const web = 'SEP_FA26SE310_Web', passenger = 'SEP_FA26SE310_Mobile', driver = 'SEP_FA26SE310_Driver'
const originalFetch = globalThis.fetch
const urls = new Map()
const sourceUrl = code => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
async function moduleUrl(path) {
  path = resolve(path)
  if (urls.has(path)) return urls.get(path)
  let code = ts.transpileModule(await readFile(path, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
  code = code.replaceAll('import.meta.env', '({})')
  const imports = [...code.matchAll(/from\s+['"]([^'"]+)['"]/g)]
  for (const match of imports) {
    let url
    if (match[1] === 'react-native') url = sourceUrl("export const Platform={OS:'android'}")
    else if (match[1] === 'expo-constants') url = sourceUrl('export default {}')
    else if (match[1].startsWith('.')) url = await moduleUrl(resolve(dirname(path), match[1] + '.ts'))
    else throw new Error('Unexpected dependency: ' + match[1])
    code = code.replace(match[0], 'from ' + JSON.stringify(url))
  }
  const url = sourceUrl(code); urls.set(path, url); return url
}
const load = async (app, path) => import(await moduleUrl(resolve(root, app, 'src', path + '.ts')))
const envelope = data => new Response(JSON.stringify({ statusCode: 200, message: 'OK', data }), { headers: { 'Content-Type': 'application/json' } })
const session = { accessToken: 'test-access', refreshToken: 'test-refresh', roles: ['ADMIN'] }
afterEach(() => { globalThis.fetch = originalFetch })

for (const app of [web, passenger, driver]) {
  test(app + ': compact flags match method and never duplicate or override explicit values', async () => {
    const { compactRequestPath: path } = await load(app, 'services/requestPath')
    const list = app === web ? '/admin/users' : '/staff/trips'
    assert.equal(new URL(path(list), 'https://example.test').searchParams.get('compact'), 'true')
    assert.equal(new URL(path(list + '?compact=true'), 'https://example.test').searchParams.getAll('compact').length, 1)
    assert.equal(path(list + '?compact=false'), list + '?compact=false')
    assert.equal(path(list, 'POST'), list)
    assert.equal(path('/staff/trips/1'), '/staff/trips/1')
    assert.equal(path('/staff/trips/1/status'), '/staff/trips/1/status')
    assert.equal(path('/lecturer/booking-plans', 'POST'), '/lecturer/booking-plans')
    if (app !== web) assert.equal(path('/staff/trips/1/passengers/2', 'PUT'), '/staff/trips/1/passengers/2?compact=true')
  })
}

test('web: real request client plus runtime user validator accepts compact users', async () => {
  const api = await load(web, 'services/apiClient'), service = await load(web, 'services/adminUserService')
  const data = { content: [{ userId: 1, username: 'sample', email: 'sample@example.test', studentCode: null, fullName: 'Sample', status: 'ACTIVE', locked: false, role: 'DRIVER', bookingGroup: 'REGULAR' }], page: { number: 0, size: 20, totalElements: 1, totalPages: 1 } }
  globalThis.fetch = async url => { assert.equal(new URL(url).searchParams.getAll('compact').length, 1); return envelope(data) }
  const get = api.createAdminGet(() => session, async () => session)
  assert.deepEqual(await service.getAdminUsers(get), data)
})

test('web: compact calendar, cancellation, import, reports and roles are preserved by transport', async () => {
  const api = await load(web, 'services/apiClient')
  const get = api.createAdminGet(() => session, async () => session), write = api.createAdminWrite(() => session, async () => session)
  const cases = [
    ['GET','/admin/trips?from=2026-12-14&to=2026-12-20',[{ date:'2026-12-17',slot:1,tripCount:2 }]],
    ['GET','/admin/reports?compact=true',{items:[{reportId:1,description:'Summary',status:'OPEN'}],page:0,hasNext:true}],
    ['GET','/admin/roles?compact=true',[{id:1,name:'DRIVER',permissions:[{id:2}]}]],
    ['POST','/admin/trips/1/cancel',{tripId:1,status:'CANCELLED'}],
    ['POST','/admin/trips/batch?compact=true',{createdCount:2,firstDate:'2026-12-17'}],
    ['POST','/admin/users/accounts/import/preview?compact=true',{changes:[],additions:[],errors:[],previewToken:'preview'}],
    ['PUT','/admin/routes/1/status?compact=true',{resource:{routeId:1,status:'PAUSED'},impact:{trips:2,bookings:1,passengers:1}}],
    ['POST','/session/force-logout/1',null],
  ]
  for (const [method,path,data] of cases) {
    globalThis.fetch = async () => envelope(data)
    assert.deepEqual(await (method === 'GET' ? get(path) : write(method,path,{})),data)
  }
})

for (const app of [passenger, driver]) {
  test(app + ': both compact and full response families survive request transport', async () => {
    const api = await load(app,'services/apiClient')
    const get = api.createAuthenticatedGet(() => session,async () => session)
    const cases = [
      ['/student/trips?date=2026-12-17',[{tripId:1,stops:[],availableSeats:2,bookingAccess:{allowed:true}}]],
      ['/staff/trips',[{trip:{tripId:1,stops:[]},operation:{status:'READY'},canDrive:true,canManagePassengers:true}]],
      ['/staff/schedule',[{trip:{tripId:1,stops:[]},operation:{status:'READY'}}]],
      ['/lecturer/booking-plans',[{planId:1,status:'ACTIVE'}]],
      ['/student/notifications?compact=true',{version:'unchanged'}],
      ['/staff/reports?compact=true',{items:[{reportId:1,description:'Summary'}],page:0,totalElements:1,totalPages:1}],
      ['/staff/trips/1',{trip:{tripId:1,stops:[]},passengers:[],seats:[],operation:{status:'READY'}}],
    ]
    for (const [path,data] of cases) { globalThis.fetch=async () => envelope(data);assert.deepEqual(await get(path),data) }
    const put=api.createAuthenticatedPut(() => session,async () => session)
    const patch={patch:true,trip:{tripId:1,status:'SCHEDULED'},operation:{status:'IN_PROGRESS'}}
    globalThis.fetch=async url=>{assert.equal(new URL(url).searchParams.get('compact'),'true');return envelope(patch)}
    assert.deepEqual(await put('/staff/trips/1/progress',{}),patch)
  })

  test(app + ': error responses stay errors, not invalid successful data', async () => {
    const api = await load(app,'services/apiClient')
    globalThis.fetch=async ()=>new Response(JSON.stringify({statusCode:403,message:'Insufficient permissions',data:null}),{status:403})
    await assert.rejects(api.getApi('/staff/trips',session.accessToken),e=>e instanceof api.ApiError && e.status===403)
  })
}

test('passenger: routes and stops allow null addresses from database', async () => {
  const api=await load(passenger,'services/studentRouteService')
  const stops=[{stopId:1,stopCode:'A',name:'Stop A',address:null},{stopId:2,stopCode:'B',name:'Stop B',address:''}]
  const routes=[{routeId:1,routeCode:'A-B',name:'A to B',stops}]
  assert.deepEqual(await api.getStudentRoutes(async()=>routes),routes)
  assert.deepEqual(await api.getStudentStops(async()=>stops,1),stops)
  await assert.rejects(api.getStudentRoutes(async()=>[{...routes[0],stops:[{...stops[0],stopId:'1'}]}]),/không hợp lệ/)
})

test('passenger: compact trips and seats still pass their runtime validators',async()=>{
  const api=await load(passenger,'services/studentTripService')
  const trips=[{tripId:1,tripCode:'T',routeId:1,routeName:'A to B',date:'2026-12-17',time:'06:00',arrivalTime:'07:00',slot:1,vehicle:'TEST-01',driver:'Driver',capacity:2,availableSeats:1,status:'SCHEDULED',stops:[{tripStopId:11,stopId:1,name:'A',position:0,arrivalAt:'2026-12-17T06:00'}]}]
  assert.deepEqual(await api.searchStudentTrips(async()=>trips,{date:'2026-12-17',routeId:1,boardingStopId:1,alightingStopId:2}),trips)
  const seats=[{seatId:1,seatCode:'1A',status:'AVAILABLE'},{seatId:2,seatCode:'1B',status:'BOOKED'}]
  assert.deepEqual(await api.getTripSeats(async()=>seats,1,11,12),seats)
})

test('passenger: bookings and preferred stop do not require unused detail fields',async()=>{
  const api=await load(passenger,'services/studentBookingService'), trips=await load(passenger,'services/studentTripService'), profile=await load(passenger,'services/studentProfileService')
  const booking={bookingId:1,bookingCode:'booking-1',tripId:1,tripCode:'T',boardingStopId:1,boardingStop:'A',alightingStopId:2,alightingStop:'B',seatId:1,seatCode:'1A',status:'RESERVED',reservedAt:'2026-12-17T06:00',checkedInAt:null,cancelledAt:null}
  assert.deepEqual(await api.getMyBookings(async()=>[booking]),[booking])
  assert.deepEqual(await trips.createStudentBooking(async()=>booking,{}),booking)
  assert.equal(await profile.updatePreferredStop(async()=>1,1),1)
})

test('driver: attendance patch preserves passenger details and untouched passengers',async()=>{
  const {mergeCrewData}=await load(driver,'services/crewMerge')
  const old={trip:{tripId:1,routeName:'A to B',capacity:28,stops:[{tripStopId:11}]},operation:{status:'READY'},passengers:[{bookingId:1,bookingCode:'B1',email:'example@example.test',studentCode:'SE001',status:'RESERVED'},{bookingId:2,studentCode:'SE002',status:'RESERVED'}],seats:[{seatId:1}],canManagePassengers:true}
  const patch={patch:true,trip:{tripId:1,status:'SCHEDULED'},operation:{status:'IN_PROGRESS'},passengers:[{bookingId:1,status:'CHECKED_IN'},{bookingId:3,status:'CHECKED_IN'}]}
  const merged=mergeCrewData(old,patch)
  assert.equal(merged.trip.routeName,'A to B');assert.equal(merged.passengers[0].bookingCode,'B1');assert.equal(merged.passengers[0].studentCode,'SE001');assert.equal(merged.passengers[0].status,'CHECKED_IN');assert.equal(merged.passengers[1].status,'RESERVED');assert.equal(merged.passengers.length,3);assert.deepEqual(merged.seats,old.seats)
  assert.equal(old.passengers[0].status,'RESERVED')
  assert.deepEqual(mergeCrewData(old,{...old,operation:{status:'COMPLETED'}}).operation,{status:'COMPLETED'})
})

test('web: packed report fields decode without losing nulls or nested arrays',async()=>{
  const {loadReportDataset}=await load(web,'services/reporting')
  const packed={source:'DATABASE',trips:{$columns:['id','actualArrival','stops'], $rows:[[1,null,{$columns:['name','time'],$rows:[['A',7]]}]]}}
  assert.deepEqual(await loadReportDataset(async()=>packed,1),{source:'DATABASE',trips:[{id:1,actualArrival:null,stops:[{name:'A',time:7}]}]})
})

for(const app of [web,passenger,driver]) {
  test(app+': authentication accepts token/accessToken without redundant profile fields',async()=>{
    const auth=await load(app,app===web?'services/auth':'services/authService')
    const claims={roles:['ADMIN'],fullName:'Sample',email:'sample@example.test',exp:2000000000}
    const token='header.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.signature'
    globalThis.fetch=async()=>envelope({token,refreshToken:'refresh'})
    const login=app===web?await auth.loginAdmin('sample','test'):await auth.loginWithPassword('sample','test')
    assert.equal(login.accessToken,token);assert.equal(login.fullName,'Sample')
    globalThis.fetch=async()=>envelope({accessToken:token})
    const refreshed=app===web?await auth.refreshAdminSession(login):await auth.refreshAuthSession('refresh')
    assert.equal(refreshed.refreshToken,'refresh')
    globalThis.fetch=async()=>envelope(null)
    if(app===web)await auth.logoutAdmin(login);else await auth.logoutCurrentDevice(login)
  })
}
