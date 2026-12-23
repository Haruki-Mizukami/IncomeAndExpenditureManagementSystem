import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'

// Node.js 25+ は独自の localStorage グローバルを持ち（--localstorage-file 未指定だと使えない）、
// jsdom の Storage を覆い隠してしまうため、jsdom 側の実装で上書きする。
const { jsdom } = globalThis as unknown as { jsdom?: { window: Window } }
if (jsdom) {
  for (const key of ['localStorage', 'sessionStorage'] as const) {
    Object.defineProperty(globalThis, key, { value: jsdom.window[key], configurable: true, writable: true })
  }
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  cleanup()
})
