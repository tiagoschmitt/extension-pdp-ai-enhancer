import { useEffect, useMemo, useState } from 'react'
import type { Settings, PageStatus } from '@/shared/types'
import './Popup.css'

type StatusTone = 'info' | 'error'
type ReplacementKey = keyof PageStatus['replaced']

const replacementFields: Array<{ key: ReplacementKey; label: string }> = [
  { key: 'title', label: 'Title' },
  { key: 'description', label: 'Description' },
  { key: 'shipping', label: 'Shipping' },
  { key: 'returns', label: 'Returns' },
]

export default function Popup() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState<{ message: string; tone: StatusTone } | null>(null)
  const [editingKey, setEditingKey] = useState(false)
  const [apiKeyDraft, setApiKeyDraft] = useState('')
  const [savingKey, setSavingKey] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [pageStatus, setPageStatus] = useState<PageStatus | null>(null)
  const [activeTabId, setActiveTabId] = useState<number | null>(null)

  useEffect(() => {
    chrome.runtime.sendMessage({ type: 'GET_SETTINGS' }, (response: Settings | null) => {
      if (response)
        setSettings(response)
      setLoading(false)
    })

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs[0]?.id ?? null
      setActiveTabId(tabId)
      if (tabId !== null)
        requestPageStatus(tabId, setPageStatus)
    })
  }, [])

  useEffect(() => {
    if (activeTabId === null)
      return

    const key = statusStorageKey(activeTabId)

    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== 'local')
        return

      if (!changes[key])
        return

      const change = changes[key]
      if (change.newValue) {
        setPageStatus(change.newValue as PageStatus)
      }
      else {
        setPageStatus({
          tabId: activeTabId,
          stage: 'idle',
          isPDP: false,
          replaced: {
            title: false,
            description: false,
            shipping: false,
            returns: false,
          },
          updatedAt: Date.now(),
        })
      }
    }

    chrome.storage.onChanged.addListener(listener)
    return () => {
      chrome.storage.onChanged.removeListener(listener)
    }
  }, [activeTabId])

  const toggleEnabled = () => {
    if (!settings)
      return

    const updated = { ...settings, enabled: !settings.enabled }
    chrome.runtime.sendMessage({ type: 'SAVE_SETTINGS', data: updated }, (reply) => {
      if (reply?.success) {
        setSettings(updated)
        setStatus({
          message: updated.enabled
            ? 'PDP AI enhancement enabled.'
            : 'Enhancement paused and original copy restored.',
          tone: 'info',
        })
        if (activeTabId !== null)
          requestPageStatus(activeTabId, setPageStatus)
      }
      else {
        setStatus({ message: 'Could not update setting.', tone: 'error' })
      }
    })
  }

  const toggleDebug = () => {
    if (!settings)
      return

    const updated = { ...settings, debug: !settings.debug }
    chrome.runtime.sendMessage({ type: 'SAVE_SETTINGS', data: updated }, (reply) => {
      if (reply?.success) {
        setSettings(updated)
        setStatus({
          message: updated.debug ? 'Debug mode enabled.' : 'Debug mode disabled.',
          tone: 'info',
        })
      }
      else {
        setStatus({ message: 'Could not update debug mode.', tone: 'error' })
      }
    })
  }

  const handleEditKey = () => {
    if (!settings)
      return

    setEditingKey(true)
    setApiKeyDraft(settings.apiKey || '')
    setStatus(null)
  }

  const handleCancelKey = () => {
    setEditingKey(false)
    setApiKeyDraft('')
  }

  const handleSaveKey = () => {
    if (!settings)
      return

    setSavingKey(true)
    const trimmed = apiKeyDraft.trim()
    const updated = { ...settings, apiKey: trimmed || undefined }

    chrome.runtime.sendMessage({ type: 'SAVE_SETTINGS', data: updated }, (reply) => {
      setSavingKey(false)
      if (reply?.success) {
        setSettings(updated)
        setEditingKey(false)
        setApiKeyDraft('')
        setStatus({
          message: trimmed ? 'API key saved.' : 'API key cleared.',
          tone: 'info',
        })
        if (activeTabId !== null)
          requestPageStatus(activeTabId, setPageStatus)
      }
      else {
        setStatus({ message: 'Could not save API key.', tone: 'error' })
      }
    })
  }

  const handleRefresh = () => {
    setRefreshing(true)
    setStatus(null)

    chrome.runtime.sendMessage({ type: 'REFRESH_ACTIVE_TAB' }, (response) => {
      setRefreshing(false)

      if (response?.error) {
        setStatus({ message: response.error, tone: 'error' })
        return
      }

      setStatus({ message: 'Refresh requested. The page will update shortly.', tone: 'info' })
      if (activeTabId !== null)
        requestPageStatus(activeTabId, setPageStatus)
    })
  }

  const fieldStatuses = useMemo(() => {
    if (!pageStatus)
      return replacementFields.map(field => ({ field, text: 'Not available', tone: 'muted' as const }))

    return replacementFields.map((field) => {
      const stage = pageStatus.stage
      if (stage === 'complete') {
        return {
          field,
          text: pageStatus.replaced[field.key] ? 'Updated' : 'Left original',
          tone: pageStatus.replaced[field.key] ? 'success' : 'muted',
        }
      }

      if (stage === 'error') {
        return {
          field,
          text: 'Not updated',
          tone: 'warning' as const,
        }
      }

      if (stage === 'enhancing') {
        return {
          field,
          text: 'Updating...',
          tone: 'muted' as const,
        }
      }

      if (stage === 'scanning') {
        return {
          field,
          text: 'Scanning...',
          tone: 'muted' as const,
        }
      }

      return {
        field,
        text: 'Not enhanced yet',
        tone: 'muted' as const,
      }
    })
  }, [pageStatus])

  if (loading) {
    return (
      <div className="popup">
        <p className="hint">Loading settings...</p>
      </div>
    )
  }

  return (
    <div className="popup">
      <header>
        <h1>PDP AI Enhancer</h1>
        <p className="subtitle">Lightweight PDP content enhancer using AI.</p>
      </header>

      <section className="section">
        <label className="toggle">
          <input
            type="checkbox"
            checked={settings?.enabled ?? false}
            onChange={toggleEnabled}
          />
          <span>Enable PDP AI enhancement</span>
        </label>

        <button
          className="refresh"
          onClick={handleRefresh}
          disabled={refreshing || !settings?.enabled || !settings?.apiKey}
        >
          {refreshing ? 'Refreshing...' : 'Refresh content'}
        </button>

      </section>

      {pageStatus && (
        <section className="section">
          <span className="label">Page status</span>
          <p className={`status-line ${pageStatus.isPDP ? 'success' : 'error'}`}>
            {pageStatus.isPDP ? 'Product page detected' : 'Not a product page'}
          </p>
          {pageStatus.error && (
            <p className="status-line error">Error: {pageStatus.error}</p>
          )}
          <ul className="status-list">
            {fieldStatuses.map(({ field, text, tone }) => (
              <li key={field.key} className="status-item">
                <span>{field.label}</span>
                <span className={`value ${tone}`}>{text}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="section">
        <span className="label">OpenAI API key</span>

        {editingKey ? (
          <>
            <input
              type="password"
              value={apiKeyDraft}
              onChange={event => setApiKeyDraft(event.target.value)}
              placeholder="sk-..."
            />
            <div className="button-row">
              <button className="primary" onClick={handleSaveKey} disabled={savingKey}>
                {savingKey ? 'Saving...' : 'Save'}
              </button>
              <button className="link" onClick={handleCancelKey} disabled={savingKey}>
                Cancel
              </button>
            </div>
          </>
        ) : (
          <div className="key-row">
            <span className="hint">
              {settings?.apiKey ? 'API key saved' : 'No API key saved yet'}
            </span>
            <button className="link" onClick={handleEditKey}>
              {settings?.apiKey ? 'Edit key' : 'Add key'}
            </button>
          </div>
        )}
      </section>

      {status && (
        <p className={`status ${status.tone === 'error' ? 'error' : ''}`}>
          {status.message}
        </p>
      )}

      {!settings?.apiKey && (
        <p className="hint">Add an API key to generate updated product copy.</p>
      )}

      <section className="section">
        <label className="toggle">
          <input
            type="checkbox"
            checked={settings?.debug ?? false}
            onChange={toggleDebug}
          />
          <span>Enable debug mode</span>
        </label>
      </section>
    </div>
  )
}

function requestPageStatus(tabId: number, setState: (status: PageStatus) => void) {
  chrome.runtime.sendMessage({ type: 'GET_PAGE_STATUS', data: { tabId } }, (response) => {
    if (!response || (response as { error?: string }).error)
      return

    setState(response as PageStatus)
  })
}

function statusStorageKey(tabId: number) {
  return `status_${tabId}`
}
