import test from 'node:test'
import assert from 'node:assert/strict'
import { uniqueByContent } from '../src/shared/background-order.ts'

const hashes: Record<string, string> = {
  'image.jpg': 'a',
  'image 2.jpg': 'a',
  'blossom.jpg': 'b',
  'portrait.jpg': 'c'
}

test('one file per identical photo', () => {
  assert.deepEqual(uniqueByContent(['image.jpg', 'image 2.jpg', 'blossom.jpg'], (f) => hashes[f] ?? null), ['image.jpg', 'blossom.jpg'])
})

test('the name the settings use wins over the copy', () => {
  assert.deepEqual(uniqueByContent(['image.jpg', 'image 2.jpg', 'blossom.jpg'], (f) => hashes[f] ?? null, ['image 2.jpg']), ['image 2.jpg', 'blossom.jpg'])
})

test('unreadable files are skipped, not shown twice', () => {
  assert.deepEqual(uniqueByContent(['broken.jpg', 'portrait.jpg', 'portrait.jpg'], (f) => hashes[f] ?? null), ['portrait.jpg'])
})
