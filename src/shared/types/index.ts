/**
 * Shared TypeScript types for the extension
 */

export interface Settings {
  apiKey?: string
  provider?: 'openai' | 'anthropic' | 'local'
  model?: string
  temperature?: number
  enabled: boolean
  enabledSites?: string[]
  debug?: boolean
}

// Product data structures
export interface ProductData {
  title: string
  description: string
  shipping: string
  returns: string
}

export interface EnhancedContent {
  title: string
  description: string
  shipping: string
  returns: string
}

export interface ScrapedProduct {
  title: string
  description: string
  shipping: string
  returns: string
}

export interface ReplacementTargets {
  title: HTMLElement | null
  description: HTMLElement | null
  shipping: HTMLElement | null
  returns: HTMLElement | null
}

export interface ReplacementFlags {
  title: boolean
  description: boolean
  shipping: boolean
  returns: boolean
}

export type EnhancementStage = 'idle' | 'scanning' | 'enhancing' | 'complete' | 'error'

export interface PageStatus {
  tabId: number
  stage: EnhancementStage
  isPDP: boolean
  replaced: ReplacementFlags
  error?: string
  updatedAt: number
}

export interface PageStatusUpdate {
  stage: EnhancementStage
  isPDP: boolean
  replaced?: ReplacementFlags
  error?: string
}

export type Message =
  | { type: 'ENHANCE_CONTENT'; data: ProductData }
  | { type: 'GET_SETTINGS' }
  | { type: 'SAVE_SETTINGS'; data: Settings }
  | { type: 'SHOW_NOTIFICATION'; data: { title: string; message: string } }
  | { type: 'REFRESH_ACTIVE_TAB' }
  | { type: 'UPDATE_PAGE_STATUS'; data: PageStatusUpdate }
  | { type: 'GET_PAGE_STATUS'; data: { tabId: number } }
