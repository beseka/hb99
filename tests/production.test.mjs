import assert from 'node:assert/strict'
import test from 'node:test'
import { origin } from '../packages/config/index.ts'

test('Development origins stay local and published links use production defaults', () => {
  for (const [site, local, production] of [
    ['web', 'http://127.0.0.1:4321', 'https://mandalaup.com'],
    ['app', 'http://127.0.0.1:5174', 'https://app.mandalaup.com'],
  ]) {
    assert.equal(origin(local, false, site), local)
    assert.equal(origin(local, true, site), production)
    assert.equal(origin('https://example.org/', true, site), 'https://example.org')
    for (const invalid of [
      'https://localhost',
      'http://example.org',
      'https://example.org/path',
      'https://user@example.org',
    ])
      assert.throws(() => origin(invalid, true, site))
  }
})
