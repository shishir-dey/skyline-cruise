import test from 'node:test'
import assert from 'node:assert/strict'
import { order, slot, swipeStep } from '../src/carousel.ts'

test('the selected plane is centered between its two neighbors across the wrap', () => {
  for (let center = 0; center < order.length; center++) {
    assert.equal(slot(center, center), 0)
    assert.equal(slot((center + 1) % order.length, center), 1)
    assert.equal(slot((center + order.length - 1) % order.length, center), -1)
  }
  assert.equal(slot(0, 2.75), 0.25)
  assert.equal(slot(2, -0.75), -0.25)
})

test('a horizontal swipe advances one plane and short or vertical gestures snap back', () => {
  assert.equal(swipeStep(-75, 10, 340), 1)
  assert.equal(swipeStep(75, 0, 720), -1)
  assert.equal(swipeStep(-300, 0, 340), 1)
  assert.equal(swipeStep(10, 2, 340), 0)
  assert.equal(swipeStep(65, -105, 340), 0)
  assert.equal(swipeStep(0, 0, 340), 0)
})
