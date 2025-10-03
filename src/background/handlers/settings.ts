/**
 * Settings Handler
 * Handles settings get/save requests from popup and sidepanel
 */

import type { Settings } from '@/shared/types'

const DEFAULT_SETTINGS: Settings = {
  provider: 'openai',
  temperature: 0.7,
  enabled: true,
  enabledSites: [],
}

export async function handleGetSettings(): Promise<Settings> {
  const result = await chrome.storage.sync.get(['settings'])
  return result.settings || DEFAULT_SETTINGS
}

export async function handleSaveSettings(settings: Settings): Promise<{ success: boolean }> {
  await chrome.storage.sync.set({ settings })
  console.log('[Settings] Settings saved successfully')
  return { success: true }
}
