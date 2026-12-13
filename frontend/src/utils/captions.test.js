import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchWithRetry } from './captions.js'

test('retry temporary caption failures only once', async () => {
  for (const status of [401, 404, 429, 502, 503]) {
    let calls = 0
    await assert.rejects(fetchWithRetry(async () => {
      calls++
      throw Object.assign(new Error(), { status })
    }, new AbortController().signal, () => {}, 0))
    assert.equal(calls, status >= 500 ? 2 : 1)
  }
})

test('second attempt returns automatic captions', async () => {
  let calls = 0
  const result = await fetchWithRetry(async () => {
    if (!calls++) throw new TypeError()
    return 'caption text'
  }, new AbortController().signal, () => {}, 0)
  assert.equal(result, 'caption text')
})
