import assert from 'node:assert/strict'
import test from 'node:test'
import {
  AUTH_SESSION_KEY,
  clearStoredSession,
  parseAuthSession,
  readStoredSession,
  safeInternalPath,
  writeStoredSession,
} from '../../src/auth/session.ts'

const now = Date.parse('2026-12-01T00:00:00.000Z')
const session = {
  accessToken: 'mock-access-token',
  tokenType: 'Bearer',
  expiresAt: '2027-01-01T00:00:00.000Z',
  mustChangePassword: false,
}

function memoryStorage(initialValue = null) {
  const values = new Map(initialValue === null ? [] : [[AUTH_SESSION_KEY, initialValue]])
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
}

test('accepts a future session and rejects expired or malformed sessions', () => {
  assert.deepEqual(parseAuthSession(session, now), session)
  assert.deepEqual(parseAuthSession({ ...session, tokenType: 'bearer' }, now), session)
  assert.deepEqual(parseAuthSession({ ...session, mustChangePassword: true }, now), { ...session, mustChangePassword: true })
  assert.equal(parseAuthSession({ ...session, expiresAt: '2026-11-30T00:00:00.000Z' }, now), null)
  assert.equal(parseAuthSession({ ...session, accessToken: '' }, now), null)
  assert.equal(parseAuthSession({ ...session, tokenType: 'Bearer\\r\\nInjected: true' }, now), null)
  assert.equal(parseAuthSession({ ...session, tokenType: 'Basic' }, now), null)
  assert.equal(parseAuthSession({ ...session, mustChangePassword: undefined }, now), null)
})

test('persists and removes only the short-lived auth session', () => {
  const storage = memoryStorage()
  writeStoredSession(storage, session, now)
  assert.deepEqual(readStoredSession(storage, now), session)
  clearStoredSession(storage)
  assert.equal(readStoredSession(storage, now), null)
})

test('removes expired and malformed values instead of authenticating them', () => {
  for (const value of [
    JSON.stringify({ ...session, expiresAt: '2026-11-30T00:00:00.000Z' }),
    JSON.stringify({ ...session, mustChangePassword: undefined }),
    '{invalid json',
  ]) {
    const storage = memoryStorage(value)
    assert.equal(readStoredSession(storage, now), null)
    assert.equal(storage.getItem(AUTH_SESSION_KEY), null)
  }
})

test('accepts only safe same-origin return destinations', () => {
  const origin = 'http://127.0.0.1:3000'
  assert.equal(safeInternalPath({ pathname: '/projects/atlas', search: '?tab=team', hash: '#members' }, origin), '/projects/atlas?tab=team#members')
  assert.equal(safeInternalPath({ pathname: '//attacker.example/path' }, origin), '/')
  assert.equal(safeInternalPath({ pathname: 'https://attacker.example/path' }, origin), '/')
  assert.equal(safeInternalPath({ pathname: '/\\\\attacker.example/path' }, origin), '/')
  assert.equal(safeInternalPath({ pathname: '/login' }, origin), '/')
})
