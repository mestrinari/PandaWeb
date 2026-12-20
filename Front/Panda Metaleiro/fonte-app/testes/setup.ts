import "@testing-library/jest-dom/vitest"
import { cleanup } from "@testing-library/react"
import { IDBFactory, IDBKeyRange } from "fake-indexeddb"
import { afterEach, beforeEach } from "vitest"

import { useSessao } from "../src/estado/sessao"

beforeEach(() => {
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: new IDBFactory() })
  Object.defineProperty(globalThis, "IDBKeyRange", { configurable: true, value: IDBKeyRange })
  useSessao.setState(useSessao.getInitialState(), true)
})
afterEach(cleanup)

if (typeof window !== "undefined")
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (media: string) => ({
      media,
      matches: false,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent() {
        return true
      },
    }),
  })
