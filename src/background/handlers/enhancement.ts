/**
 * Enhancement Handler
 * Handles content enhancement requests from content scripts
 */

import { enhanceProductContent } from '@/features/enhancement/services/llm'
import type { EnhancedContent, ProductData, Settings } from '@/shared/types'

export async function handleEnhanceContent(data: ProductData): Promise<EnhancedContent> {
  // Get settings from storage
  const result = await chrome.storage.sync.get(['settings'])
  const settings: Settings = result.settings || {
    provider: 'openai',
    enabled: true,
    enabledSites: [],
  }

  if (!settings.enabled) {
    throw new Error('Enhancement is disabled')
  }

  if (!settings.apiKey) {
    throw new Error('API key not configured. Please add your API key in settings.')
  }

  // Check cache first
  const cacheKey = `cache_${JSON.stringify(data)}`
  const cached = await chrome.storage.local.get([cacheKey])

  if (cached[cacheKey]) {
    console.log('[Enhancement] Returning cached content')
    return cached[cacheKey]
  }

  console.log('[Enhancement] Generating new content via LLM')

  // Generate enhanced content
  const enhanced = await enhanceProductContent(data, settings)

  // Cache the result (24 hour TTL handled by content script)
  await chrome.storage.local.set({ [cacheKey]: enhanced })

  return enhanced
}
