import type { PageStatus, PageStatusUpdate } from '@/shared/types'

/**
 * Get page status for a specific tab
 */
export async function handleGetPageStatus(data: {
  tabId: number
}): Promise<PageStatus | { error: string }> {
  try {
    const key = `status_${data.tabId}`
    const result = await chrome.storage.local.get([key])

    if (!result[key]) {
      return {
        tabId: data.tabId,
        stage: 'idle',
        isPDP: false,
        replaced: {
          title: false,
          description: false,
          shipping: false,
          returns: false,
        },
        updatedAt: Date.now(),
      }
    }

    return result[key] as PageStatus
  } catch (error) {
    console.error('[PageStatus] Error getting page status:', error)
    return { error: error instanceof Error ? error.message : 'Unknown error' }
  }
}

/**
 * Update page status for a specific tab
 */
export async function handleUpdatePageStatus(
  data: PageStatusUpdate,
  sender: chrome.runtime.MessageSender,
): Promise<{ success: boolean }> {
  try {
    const tabId = sender.tab?.id

    if (!tabId) {
      console.warn('[PageStatus] No tab ID in sender')
      return { success: false }
    }

    const key = `status_${tabId}`

    // Get existing status or create default
    const result = await chrome.storage.local.get([key])
    const existing: PageStatus = result[key] || {
      tabId,
      stage: 'idle',
      isPDP: false,
      replaced: {
        title: false,
        description: false,
        shipping: false,
        returns: false,
      },
      updatedAt: Date.now(),
    }

    // Merge update with existing status
    const updated: PageStatus = {
      ...existing,
      stage: data.stage,
      isPDP: data.isPDP,
      replaced: data.replaced || existing.replaced,
      error: data.error,
      updatedAt: Date.now(),
    }

    // Save to storage
    await chrome.storage.local.set({ [key]: updated })

    console.log('[PageStatus] Updated status for tab', tabId, updated)

    return { success: true }
  } catch (error) {
    console.error('[PageStatus] Error updating page status:', error)
    return { success: false }
  }
}

/**
 * Refresh content on the active tab
 */
export async function handleRefreshActiveTab(): Promise<{ success: boolean } | { error: string }> {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
    const activeTab = tabs[0]

    if (!activeTab?.id) {
      return { error: 'No active tab found' }
    }

    // Send message to content script to refresh
    await chrome.tabs.sendMessage(activeTab.id, { type: 'REFRESH_ENHANCEMENT' })

    return { success: true }
  } catch (error) {
    console.error('[PageStatus] Error refreshing tab:', error)
    return { error: error instanceof Error ? error.message : 'Unknown error' }
  }
}
