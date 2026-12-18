import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

// Execute the actual runtime validator; type checking alone cannot catch response-contract mismatches.
const source = await readFile(new URL('../src/services/adminUserService.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } })
const { getAdminUsers } = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'))
const compactUser = { userId: 1, username: 'sample', email: 'sample@example.test', studentCode: null, fullName: 'Sample', status: 'ACTIVE', locked: false, role: 'STUDENT', bookingGroup: 'REGULAR' }
const response = (content = [compactUser]) => ({ content, page: { number: 0, size: 20, totalElements: content.length, totalPages: 1 } })

test('accepts compact response with 15 users and preserves paging, roles, priority and status', async () => {
  const data = response(Array.from({ length: 15 }, (_, i) => ({ ...compactUser, userId: i + 1, studentCode: i % 2 ? 'SE000001' : null, role: ['ADMIN', 'STUDENT', 'DRIVER', 'LECTURER'][i % 4], status: i === 14 ? 'DISABLED' : 'ACTIVE', bookingGroup: i === 7 ? 'STAFF' : 'REGULAR' })))
  const controller = new AbortController()
  const result = await getAdminUsers(async (path, signal) => {
    assert.equal(new URL(path, 'https://example.test').searchParams.get('compact'), 'true')
    assert.equal(signal, controller.signal)
    return data
  }, 0, 20, controller.signal)
  assert.deepEqual(result, data)
})

test('continues accepting the full legacy response', async () => {
  const data = response([{ ...compactUser, emailVerified: true, phone: null, preferredStopId: 1 }])
  assert.deepEqual(await getAdminUsers(async () => data), data)
})

test('accepts an empty page', async () => {
  const data = { content: [], page: { number: 0, size: 20, totalElements: 0, totalPages: 0 } }
  assert.deepEqual(await getAdminUsers(async () => data), data)
})

test('still rejects malformed required fields, optional fields and pagination', async () => {
  for (const content of [[{ ...compactUser, email: null }], [{ ...compactUser, locked: 'false' }], [{ ...compactUser, bookingGroup: 3 }], [{ ...compactUser, phone: 123 }]]) {
    await assert.rejects(getAdminUsers(async () => response(content)), /không hợp lệ/)
  }
  await assert.rejects(getAdminUsers(async () => ({ ...response(), page: { number: 0, size: 0, totalElements: 1, totalPages: 1 } })), /không hợp lệ/)
})

test('invalid requested page does not call API and server errors propagate', async () => {
  await assert.rejects(getAdminUsers(async () => { assert.fail('must not call API') }, -1), /không hợp lệ/)
  const error = new Error('Forbidden')
  await assert.rejects(getAdminUsers(async () => { throw error }), error)
})
