import type { Settings } from '@/shared/types'

/**
 * Storage utilities for managing extension settings and state
 */

const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  debug: false,
}

/**
 * Get extension settings
 */
export async function getSettings(): Promise<Settings> {
  return new Promise((resolve) => {
    chrome.storage.sync.get(['settings'], (result) => {
      resolve(result.settings || DEFAULT_SETTINGS)
    })
  })
}

/**
 * Save extension settings
 */
export async function saveSettings(settings: Partial<Settings>): Promise<void> {
  const current = await getSettings()
  const updated = { ...current, ...settings }

  return new Promise((resolve) => {
    chrome.storage.sync.set({ settings: updated }, () => {
      resolve()
    })
  })
}

/**
 * Send message to background script
 */
export function sendMessage<T = any>(message: any): Promise<T> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
      } else if (response?.error) {
        reject(new Error(response.error))
      } else {
        resolve(response)
      }
    })
  })
}
