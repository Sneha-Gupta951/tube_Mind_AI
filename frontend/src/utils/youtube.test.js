import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseYouTubeUrl } from './youtube.js'

const id = 'rfscVS0vtbw'

test('accepts all supported YouTube paths', () => {
  for (const url of [
    'https://www.youtube.com/watch?v=' + id + '&t=3',
    'https://youtu.be/' + id,
    ...['shorts', 'embed', 'live'].map((path) => 'https://m.youtube.com/' + path + '/' + id),
  ]) assert.equal(parseYouTubeUrl(url), id)
})

test('rejects unrelated hosts, protocols, credentials, and invalid IDs', () => {
  for (const url of [
    'no url', 'https://youtube.com.example/watch?v=' + id,
    'https://youtu.be/short', 'https://youtu.be/' + id + '/extra',
    'https://youtu.be/watch?v=' + id, 'https://name@youtu.be/' + id, 'http://youtu.be/' + id,
  ]) assert.equal(parseYouTubeUrl(url), null)
})
