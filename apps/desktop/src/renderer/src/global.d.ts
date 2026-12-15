import type { HrmApi } from '../../preload/index'

declare global {
  interface Window {
    hrm: HrmApi
  }
}

export {}
