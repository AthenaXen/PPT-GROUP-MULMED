import type { NuggasApi } from './index'

declare global {
  interface Window {
    nuggas: NuggasApi
  }
}

export {}
