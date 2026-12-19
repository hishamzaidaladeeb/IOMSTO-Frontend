import assert from 'node:assert/strict'
import test from 'node:test'
import { createAuthApi, AuthApiError, parseCurrentUserResponse } from '../../src/auth/api.ts'

const validSession = {
  accessToken: 'mock-access-token',
  tokenType: 'Bearer',
  expiresAt: '2027-01-01T00:00:00.000Z',
  mustChangePassword: false,
}
const fixedNow = () => Date.parse('2026-12-01T00:00:00.000Z')

function response(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }
}

test('posts the documented fields to the configured login endpoint', async () => {
  let request
  const api = createAuthApi({
    baseUrl: 'https://api.example.test/',
    now: fixedNow,
    fetchImpl: async (url, options) => {
      request = { url, options }
      return response(200, validSession)
    },
  })

  assert.deepEqual(await api.login({ userName: 'demo-user', password: 'not-a-real-password' }), validSession)
  assert.equal(request.url, 'https://api.example.test/api/auth/login')
  assert.equal(request.options.method, 'POST')
  assert.equal(request.options.headers['Content-Type'], 'application/json')
  assert.deepEqual(JSON.parse(request.options.body), { userName: 'demo-user', password: 'not-a-real-password' })
})

test('preserves mustChangePassword from the documented login response', async () => {
  const api = createAuthApi({
    now: fixedNow,
    fetchImpl: async () => response(200, { ...validSession, mustChangePassword: true }),
  })

  assert.equal((await api.login({ userName: 'demo-user', password: 'password' })).mustChangePassword, true)
})

test('gets the documented current user with bearer auth and accepts nullable fields', async () => {
  let request
  const expected = {
    userId: 'current-user-id',
    employeeId: null,
    username: 'mock-user',
    fullName: null,
    roles: [],
    permissions: ['mock.permission'],
    accessScope: {
      departments: [{ departmentId: 7, departmentCode: 'D-7', departmentName: null, roles: [], permissions: [] }],
      projects: [],
    },
    mustChangePassword: true,
  }
  const api = createAuthApi({
    baseUrl: 'https://api.example.test/',
    fetchImpl: async (url, options) => {
      request = { url, options }
      return response(200, {
        ...expected,
        employeeId: null,
        fullName: null,
        roles: null,
        permissions: ['mock.permission'],
        accessScope: {
          departments: [{ departmentId: 7, departmentCode: 'D-7', departmentName: null, roles: null, permissions: null }],
          projects: null,
        },
      })
    },
  })

  const currentUser = await api.getCurrentUser({ accessToken: 'test-token', tokenType: 'Bearer' })
  assert.equal(request.url, 'https://api.example.test/api/auth/me')
  assert.equal(request.options.method, 'GET')
  assert.equal(request.options.headers.Authorization, 'Bearer test-token')
  assert.equal(request.options.body, undefined)
  assert.equal(currentUser.employeeId, null)
  assert.equal(currentUser.fullName, null)
  assert.deepEqual(currentUser.roles, [])
  assert.deepEqual(currentUser.permissions, ['mock.permission'])
  assert.deepEqual(currentUser.accessScope.departments[0].roles, [])
  assert.deepEqual(currentUser.accessScope.departments[0].permissions, [])
  assert.deepEqual(currentUser.accessScope.projects, [])
  assert.equal(currentUser.mustChangePassword, true)
})

test('rejects malformed current-user response values without accepting permission defaults', () => {
  assert.deepEqual(parseCurrentUserResponse({
    userId: null,
    employeeId: null,
    username: null,
    fullName: null,
    roles: null,
    permissions: null,
    accessScope: { departments: null, projects: null },
    mustChangePassword: false,
  }), {
    userId: null,
    employeeId: null,
    username: null,
    fullName: null,
    roles: [],
    permissions: [],
    accessScope: { departments: [], projects: [] },
    mustChangePassword: false,
  })
  assert.equal(parseCurrentUserResponse({ permissions: ['valid'], accessScope: { departments: [{ departmentId: 'invalid' }] } }), null)
  assert.equal(parseCurrentUserResponse({ permissions: [4] }), null)
  assert.equal(parseCurrentUserResponse({ mustChangePassword: 'true' }), null)
})

test('reports current-user authorization, HTTP, network, and timeout failures distinctly', async () => {
  const session = { accessToken: 'test-token', tokenType: 'Bearer' }
  for (const [status, kind] of [[401, 'unauthorized'], [403, 'forbidden'], [503, 'http']]) {
    const api = createAuthApi({ fetchImpl: async () => response(status, null) })
    await assert.rejects(api.getCurrentUser(session), (error) =>
      error instanceof AuthApiError && error.kind === kind && error.status === status)
  }

  const networkApi = createAuthApi({ fetchImpl: async () => { throw new Error('network detail') } })
  await assert.rejects(networkApi.getCurrentUser(session), { kind: 'network' })

  const timeoutApi = createAuthApi({
    timeoutMs: 5,
    fetchImpl: (_url, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('abort detail')), { once: true })
    }),
  })
  await assert.rejects(timeoutApi.getCurrentUser(session), { kind: 'timeout' })
})

test('posts password changes with the current bearer session and accepts only 204', async () => {
  let request
  const api = createAuthApi({
    baseUrl: 'https://api.example.test/',
    fetchImpl: async (url, options) => {
      request = { url, options }
      return response(204, null)
    },
  })

  await api.changePassword(
    { currentPassword: 'current-password', newPassword: 'a-new-password-12' },
    { accessToken: 'test-token', tokenType: 'Bearer' },
  )
  assert.equal(request.url, 'https://api.example.test/api/auth/change-password')
  assert.equal(request.options.method, 'POST')
  assert.equal(request.options.headers.Authorization, 'Bearer test-token')
  assert.deepEqual(JSON.parse(request.options.body), {
    currentPassword: 'current-password',
    newPassword: 'a-new-password-12',
  })
})

test('reports password-change validation, expired-session, forbidden, and unexpected responses distinctly', async () => {
  const session = { accessToken: 'test-token', tokenType: 'Bearer' }
  for (const [status, kind] of [[400, 'validation'], [401, 'unauthorized'], [403, 'forbidden'], [200, 'invalid_response']]) {
    const api = createAuthApi({ fetchImpl: async () => response(status, null) })
    await assert.rejects(
      api.changePassword({ currentPassword: 'current', newPassword: 'a-new-password-12' }, session),
      (error) => error instanceof AuthApiError && error.kind === kind && error.status === status,
    )
  }
})

test('reports password-change network errors and timeouts without a success fallback', async () => {
  const session = { accessToken: 'test-token', tokenType: 'Bearer' }
  const networkApi = createAuthApi({ fetchImpl: async () => { throw new Error('network detail') } })
  await assert.rejects(
    networkApi.changePassword({ currentPassword: 'current', newPassword: 'a-new-password-12' }, session),
    { kind: 'network' },
  )

  const timeoutApi = createAuthApi({
    timeoutMs: 5,
    fetchImpl: (_url, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('abort detail')), { once: true })
    }),
  })
  await assert.rejects(
    timeoutApi.changePassword({ currentPassword: 'current', newPassword: 'a-new-password-12' }, session),
    { kind: 'timeout' },
  )
})

test('activates an employee account with the documented fields and accepts only 204', async () => {
  let request
  const api = createAuthApi({
    baseUrl: 'https://api.example.test/',
    fetchImpl: async (url, options) => {
      request = { url, options }
      return response(204, null)
    },
  })

  await api.activateEmployeeAccount({ userId: 'user-id', token: 'activation-token', password: 'new-password' })
  assert.equal(request.url, 'https://api.example.test/api/auth/activate-employee-account')
  assert.equal(request.options.method, 'POST')
  assert.equal(request.options.headers['Content-Type'], 'application/json')
  assert.deepEqual(JSON.parse(request.options.body), {
    userId: 'user-id',
    token: 'activation-token',
    password: 'new-password',
  })
})

test('reports activation HTTP failures and unexpected successful response shapes', async () => {
  const rejectedApi = createAuthApi({ fetchImpl: async () => response(400, { detail: 'private backend detail' }) })
  await assert.rejects(rejectedApi.activateEmployeeAccount({ userId: 'id', token: 'token', password: 'password' }), (error) => {
    assert.ok(error instanceof AuthApiError)
    assert.equal(error.kind, 'http')
    assert.equal(error.status, 400)
    assert.equal(error.message.includes('private backend detail'), false)
    return true
  })

  const unexpectedApi = createAuthApi({ fetchImpl: async () => response(200, {}) })
  await assert.rejects(unexpectedApi.activateEmployeeAccount({ userId: 'id', token: 'token', password: 'password' }), { kind: 'invalid_response' })
})

test('reports activation network interruption and timeout separately', async () => {
  const networkApi = createAuthApi({ fetchImpl: async () => { throw new Error('network detail') } })
  await assert.rejects(networkApi.activateEmployeeAccount({ userId: 'id', token: 'token', password: 'password' }), { kind: 'network' })

  const timeoutApi = createAuthApi({
    timeoutMs: 5,
    fetchImpl: (_url, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('abort detail')), { once: true })
    }),
  })
  await assert.rejects(timeoutApi.activateEmployeeAccount({ userId: 'id', token: 'token', password: 'password' }), { kind: 'timeout' })
})

test('uses the relative API path when no API base URL is configured', async () => {
  let requestUrl
  const api = createAuthApi({
    now: fixedNow,
    fetchImpl: async (url) => {
      requestUrl = url
      return response(200, validSession)
    },
  })

  await api.login({ userName: 'demo-user', password: 'not-a-real-password' })
  assert.equal(requestUrl, '/api/auth/login')
})

test('maps HTTP 401 to invalid credentials without exposing response details', async () => {
  const api = createAuthApi({ fetchImpl: async () => response(401, { message: 'private backend detail' }) })
  await assert.rejects(api.login({ userName: 'demo-user', password: 'wrong' }), (error) => {
    assert.ok(error instanceof AuthApiError)
    assert.equal(error.kind, 'invalid_credentials')
    assert.equal(error.status, 401)
    assert.equal(error.message.includes('private backend detail'), false)
    return true
  })
})

test('maps HTTP 400 login failures to validation errors', async () => {
  const api = createAuthApi({ fetchImpl: async () => response(400, { detail: 'private backend detail' }) })
  await assert.rejects(api.login({ userName: 'demo-user', password: 'password' }), (error) => {
    assert.ok(error instanceof AuthApiError)
    assert.equal(error.kind, 'validation')
    assert.equal(error.status, 400)
    assert.equal(error.message.includes('private backend detail'), false)
    return true
  })
})

test('maps other unsuccessful HTTP responses to a generic server error', async () => {
  for (const status of [502, 503, 504]) {
    const api = createAuthApi({ fetchImpl: async () => response(status, { detail: 'private backend detail' }) })
    await assert.rejects(api.login({ userName: 'demo-user', password: 'password' }), (error) => {
      assert.equal(error.kind, 'server_unavailable')
      assert.equal(error.status, status)
      assert.equal(error.message.includes('private backend detail'), false)
      return true
    })
  }
})

test('maps HTTP 409 to a conflict HTTP error rather than a timeout', async () => {
  const api = createAuthApi({ fetchImpl: async () => response(409, { detail: 'Operation conflict' }) })
  await assert.rejects(api.login({ userName: 'demo-user', password: 'password' }), (error) => {
    assert.ok(error instanceof AuthApiError)
    assert.equal(error.kind, 'http')
    assert.equal(error.status, 409)
    return true
  })
})

test('rejects a successful response without a usable access token', async () => {
  const api = createAuthApi({ now: fixedNow, fetchImpl: async () => response(200, { ...validSession, accessToken: '' }) })
  await assert.rejects(api.login({ userName: 'demo-user', password: 'password' }), { kind: 'invalid_response' })
})

test('rejects malformed or expired session responses', async () => {
  const invalidBodies = [
    'not-json',
    { tokenType: 'Bearer', expiresAt: validSession.expiresAt },
    { ...validSession, tokenType: 'Bearer\r\nInjected: true' },
    { ...validSession, expiresAt: 'not-a-date' },
    { ...validSession, expiresAt: '2026-11-30T23:59:59.000Z' },
    { ...validSession, mustChangePassword: undefined },
    { ...validSession, mustChangePassword: 'true' },
  ]

  for (const body of invalidBodies) {
    const api = createAuthApi({ now: fixedNow, fetchImpl: async () => response(200, body) })
    await assert.rejects(api.login({ userName: 'demo-user', password: 'password' }), { kind: 'invalid_response' })
  }
})

test('reports network interruption separately from request timeout', async () => {
  const networkApi = createAuthApi({ fetchImpl: async () => { throw new Error('network detail') } })
  await assert.rejects(networkApi.login({ userName: 'demo-user', password: 'password' }), { kind: 'network' })

  const timeoutApi = createAuthApi({
    timeoutMs: 5,
    fetchImpl: (_url, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('abort detail')), { once: true })
    }),
  })
  await assert.rejects(timeoutApi.login({ userName: 'demo-user', password: 'password' }), { kind: 'timeout' })
})

test('keeps the timeout active while reading the response body', async () => {
  const api = createAuthApi({
    timeoutMs: 5,
    fetchImpl: (_url, options) => Promise.resolve({
      ok: true,
      status: 200,
      json: () => new Promise((_resolve, reject) => {
        options.signal.addEventListener('abort', () => reject(new Error('abort detail')), { once: true })
      }),
    }),
  })

  await assert.rejects(api.login({ userName: 'demo-user', password: 'password' }), { kind: 'timeout' })
})
