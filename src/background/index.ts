/**
 * Background Service Worker
 * Handles messages from content scripts, popup, and sidepanel
 *
 * Architecture:
 * - Message routing handled here
 * - Business logic delegated to handlers
 * - Clean separation of concerns
 */

import type { Message } from '@/shared/types'
import { handleEnhanceContent } from './handlers/enhancement'
import { handleGetSettings, handleSaveSettings } from './handlers/settings'
import { handleGetPageStatus, handleRefreshActiveTab, handleUpdatePageStatus } from './handlers/page-status'

// Message router with type-safe handling
chrome.runtime.onMessage.addListener(
  (message: Message, sender, sendResponse) => {
    // Route to appropriate handler based on message type
    switch (message.type) {
      case 'ENHANCE_CONTENT':
        handleEnhanceContent(message.data)
          .then(sendResponse)
          .catch((error: Error) => {
            console.error('[Background] Enhancement error:', error)
            sendResponse({ error: error.message })
          })
        return true // Keep channel open for async response

      case 'GET_SETTINGS':
        handleGetSettings()
          .then(sendResponse)
          .catch((error: Error) => {
            console.error('[Background] Get settings error:', error)
            sendResponse({ error: error.message })
          })
        return true

      case 'SAVE_SETTINGS':
        handleSaveSettings(message.data)
          .then(sendResponse)
          .catch((error: Error) => {
            console.error('[Background] Save settings error:', error)
            sendResponse({ error: error.message })
          })
        return true

      case 'GET_PAGE_STATUS':
        handleGetPageStatus(message.data)
          .then(sendResponse)
          .catch((error: Error) => {
            console.error('[Background] Get page status error:', error)
            sendResponse({ error: error.message })
          })
        return true

      case 'UPDATE_PAGE_STATUS':
        handleUpdatePageStatus(message.data, sender)
          .then(sendResponse)
          .catch((error: Error) => {
            console.error('[Background] Update page status error:', error)
            sendResponse({ error: error.message })
          })
        return true

      case 'REFRESH_ACTIVE_TAB':
        handleRefreshActiveTab()
          .then(sendResponse)
          .catch((error: Error) => {
            console.error('[Background] Refresh active tab error:', error)
            sendResponse({ error: error.message })
          })
        return true

      default:
        console.warn('[Background] Unknown message type:', (message as any).type)
        return false
    }
  },
)

// Extension lifecycle handlers
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log('[Background] Product Content Enhancer installed')
  }
  else if (details.reason === 'update') {
    console.log('[Background] Product Content Enhancer updated to version', chrome.runtime.getManifest().version)
  }
})

console.log('[Background] Service worker initialized')
