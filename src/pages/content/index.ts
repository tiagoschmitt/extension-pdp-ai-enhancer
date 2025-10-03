import { scrapeProduct, findReplacementTargets } from '@/features/detection/scraper'
import { detectPDP } from '@/features/detection/pdpDetector'
import { getSettings, sendMessage } from '@/features/settings/storage'
import type {
  EnhancedContent,
  ProductData,
  Settings,
  ReplacementFlags,
  PageStatusUpdate,
} from '@/shared/types'

type ReplacementArea = keyof ReplacementFlags

interface ElementState {
  original: string
  enhanced: string
  type: 'text' | 'html'
  area: ReplacementArea
  label?: HTMLElement | null
}

const trackedElements = new Set<HTMLElement>()
const elementState = new WeakMap<HTMLElement, ElementState>()
let latestSettings: Settings | null = null
let enhancing = false
let isPDPDetected = false
let debugEnabled = false

async function init() {
  const settings = await getSettings()
  latestSettings = settings
  debugEnabled = settings.debug ?? false

  if (!shouldEnhance(settings)) {
    isPDPDetected = detectPDP()
    postStatus({ stage: 'idle', isPDP: isPDPDetected, replaced: emptyFlags() })
    return
  }

  await enhanceCurrent()
}

function shouldEnhance(settings: Settings | null): boolean {
  return Boolean(settings?.enabled && settings?.apiKey)
}

async function enhanceCurrent(): Promise<void> {
  if (enhancing) return

  isPDPDetected = detectPDP()
  postStatus({ stage: 'scanning', isPDP: isPDPDetected })

  if (!isPDPDetected) {
    postStatus({ stage: 'idle', isPDP: isPDPDetected, replaced: emptyFlags() })
    return
  }

  if (!shouldEnhance(latestSettings)) {
    postStatus({ stage: 'idle', isPDP: isPDPDetected, replaced: emptyFlags() })
    return
  }

  enhancing = true
  postStatus({ stage: 'enhancing', isPDP: isPDPDetected })

  try {
    const product = scrapeProduct()
    if (!hasContent(product)) {
      postStatus({
        stage: 'error',
        isPDP: isPDPDetected,
        replaced: emptyFlags(),
        error: 'Product content not found.',
      })
      return
    }

    const enhanced = await requestEnhancement(product)

    if (!latestSettings?.enabled) {
      postStatus({ stage: 'idle', isPDP: isPDPDetected, replaced: emptyFlags() })
      return
    }

    const replaced = applyContent(enhanced)
    postStatus({ stage: 'complete', isPDP: isPDPDetected, replaced })
    await notify('Fabric Writer', 'Product copy updated. Hover to see the original text.')
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.warn('[fabric] Enhancement skipped:', message)
    postStatus({
      stage: 'error',
      isPDP: isPDPDetected,
      replaced: emptyFlags(),
      error: message,
    })
  } finally {
    enhancing = false
  }
}

function hasContent(product: ProductData): boolean {
  return Object.values(product).some((value) => value && value.trim().length > 0)
}

function applyContent(enhanced: EnhancedContent): ReplacementFlags {
  const targets = findReplacementTargets()
  const replaced = emptyFlags()

  if (targets.title)
    replaced.title = setElementContent(targets.title, 'text', enhanced.title, 'title')

  if (targets.description)
    replaced.description = setElementContent(
      targets.description,
      'html',
      enhanced.description,
      'description',
    )

  if (targets.shipping)
    replaced.shipping = setElementContent(targets.shipping, 'html', enhanced.shipping, 'shipping')

  if (targets.returns)
    replaced.returns = setElementContent(targets.returns, 'html', enhanced.returns, 'returns')

  return replaced
}

function setElementContent(
  element: HTMLElement,
  type: 'text' | 'html',
  value: string,
  area: ReplacementArea,
): boolean {
  let state = elementState.get(element)

  if (!state) {
    const original = type === 'text' ? (element.textContent ?? '') : (element.innerHTML ?? '')

    state = { original, enhanced: value, type, area }
    elementState.set(element, state)
    trackedElements.add(element)
  } else {
    state.enhanced = value
    state.type = type
    state.area = area
  }

  updateElement(element, type, value)
  updateDebugMarker(element, state)
  return true
}

function updateElement(element: HTMLElement, type: 'text' | 'html', value: string) {
  if (type === 'text') element.textContent = value
  else element.innerHTML = value
}

function restoreOriginal() {
  isPDPDetected = detectPDP()

  trackedElements.forEach((element) => {
    const state = elementState.get(element)
    if (!state) return

    updateElement(element, state.type, state.original)
    removeDebugMarker(element, state)

    elementState.delete(element)
  })

  trackedElements.clear()
  postStatus({ stage: 'idle', isPDP: isPDPDetected, replaced: emptyFlags() })
}

function requestEnhancement(data: ProductData) {
  return sendMessage<EnhancedContent>({
    type: 'ENHANCE_CONTENT',
    data,
  })
}

async function notify(title: string, message: string) {
  try {
    await sendMessage({
      type: 'SHOW_NOTIFICATION',
      data: { title, message },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.warn('[fabric] Notification skipped:', message)
  }
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync' || !changes.settings) return

  const newSettings = (changes.settings.newValue as Settings | undefined) ?? {
    enabled: true,
    debug: false,
  }
  const oldSettings = changes.settings.oldValue as Settings | undefined

  const wasRunnable = shouldEnhance(oldSettings ?? null)
  const isRunnable = shouldEnhance(newSettings)
  const wasDebug = oldSettings?.debug ?? false
  const isDebug = newSettings.debug ?? false

  latestSettings = newSettings
  debugEnabled = isDebug

  if (wasDebug !== isDebug) applyDebugStateToTracked()

  if (!wasRunnable && isRunnable) {
    enhanceCurrent()
    return
  }

  if (wasRunnable && !isRunnable) {
    restoreOriginal()
    return
  }

  if (isRunnable && oldSettings && newSettings && oldSettings.apiKey !== newSettings.apiKey) {
    enhanceCurrent()
  }
})

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'REFRESH_ENHANCEMENT') {
    if (!shouldEnhance(latestSettings)) {
      sendResponse({ error: 'Enhancement is disabled.' })
      postStatus({ stage: 'idle', isPDP: isPDPDetected, replaced: emptyFlags() })
      return true
    }

    enhanceCurrent()
      .then(() => sendResponse({ success: true }))
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error)
        sendResponse({ error: message })
      })

    return true
  }

  if (message?.type === 'RESTORE_ORIGINAL') {
    restoreOriginal()
    sendResponse({ success: true })
    return true
  }

  return false
})

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init)
} else {
  init()
}


function emptyFlags(): ReplacementFlags {
  return {
    title: false,
    description: false,
    shipping: false,
    returns: false,
  }
}

function postStatus(update: PageStatusUpdate) {
  sendMessage({ type: 'UPDATE_PAGE_STATUS', data: update }).catch((error) => {
    const message = error instanceof Error ? error.message : String(error)
    console.warn('[fabric] Status update failed:', message)
  })
}

const AREA_LABELS: Record<ReplacementArea, string> = {
  title: 'Title',
  description: 'Description',
  shipping: 'Shipping',
  returns: 'Returns',
}

const DEBUG_STYLE_ID = 'fabric-debug-style'

function ensureDebugStyles() {
  if (document.getElementById(DEBUG_STYLE_ID)) return

  const style = document.createElement('style')
  style.id = DEBUG_STYLE_ID
  style.textContent = `
.fabric-debug-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin: 4px 0;
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;
  color: #be185d;
  background: rgba(236, 72, 153, 0.18);
  border-radius: 999px;
  width: fit-content;
}

.fabric-debug-highlight {
  outline: 1px dashed rgba(236, 72, 153, 0.7);
  background: rgba(236, 72, 153, 0.08);
  transition: background 0.2s ease;
}
  `.trim()

  document.head.appendChild(style)
}

function updateDebugMarker(element: HTMLElement, state: ElementState) {
  if (!debugEnabled) {
    removeDebugMarker(element, state)
    return
  }

  ensureDebugStyles()
  element.classList.add('fabric-debug-highlight')

  const labelText = AREA_LABELS[state.area]

  if (!state.label || !state.label.isConnected) {
    const label = document.createElement('span')
    label.className = 'fabric-debug-label'
    label.textContent = labelText

    if (element.parentNode) {
      element.parentNode.insertBefore(label, element)
      state.label = label
    }
  } else {
    state.label.textContent = labelText
  }
}

function removeDebugMarker(element: HTMLElement, state: ElementState) {
  element.classList.remove('fabric-debug-highlight')

  if (state.label && state.label.parentNode) state.label.parentNode.removeChild(state.label)

  state.label = null
}

function applyDebugStateToTracked() {
  trackedElements.forEach((element) => {
    const state = elementState.get(element)
    if (!state) return

    if (debugEnabled) updateDebugMarker(element, state)
    else removeDebugMarker(element, state)
  })
}
