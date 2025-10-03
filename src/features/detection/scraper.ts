import type { ReplacementTargets, ScrapedProduct } from '@/shared/types'
import { collectElements } from './selectors'

// A tiny set of selectors that works for most storefronts. We keep the list
// short on purpose so the scraping logic stays easy to understand.
const BASE_SELECTORS: Record<keyof ScrapedProduct, string[]> = {
  title: ['[itemprop="name"]', 'h1', 'meta[property="og:title"]'],
  description: [
    '[itemprop="description"]',
    '[data-testid*="description" i]',
    '[class*="description" i]',
    '[id*="description" i]',
    '[class*="product-detail" i]',
    '[class*="product_copy" i]',
    '.product-description',
    '[data-feature-name="productDescription"]',
    '#productDescription',
    '#feature-bullets',
    '#aplus',
    '#detailBulletsWrapper_feature_div',
    'meta[name="description"]',
  ],
  shipping: [
    '[class*="shipping" i]',
    '[id*="shipping" i]',
    '[data-testid*="shipping" i]',
    '[class*="delivery" i]',
    'a[href*="shipping"]',
    'a[href*="delivery"]',
    '#mir-layout-DELIVERY_BLOCK',
    '#contextualIngressPt',
    '#delivery-message',
    '#deliveryMessageMirId',
    '#ddmDeliveryMessage',
    '#priceBadging_feature_div [data-csa-c-type="delivery"]',
  ],
  returns: [
    '[class*="return" i]',
    '[id*="return" i]',
    '[data-testid*="return" i]',
    '[class*="refund" i]',
    '[id*="refund" i]',
    'a[href*="return"]',
    'a[href*="refund"]',
    '#returns-policy',
    '#RETURNS_POLICY',
    '#returnPolicyFeatureDiv',
    '#warrantyAndReturn',
    '#RETURNS_POLICY > div',
    '#RETURNS_POLICY span',
  ],
}

const AMAZON_SELECTORS: Record<keyof ScrapedProduct, string[]> = {
  title: ['#productTitle', '[data-feature-name="productTitle"]'],
  description: [
    '#feature-bullets',
    '#productDescription',
    '#aplus',
    '#productFactsDesktopExpander',
    '#productOverview_feature_div',
    '#detailBulletsWrapper_feature_div',
  ],
  shipping: [
    '#mir-layout-DELIVERY_BLOCK',
    '#contextualIngressPt',
    '#delivery-message',
    '#ddmDeliveryMessage',
  ],
  returns: [
    '#RETURNS_POLICY',
    '#returnPolicyFeatureDiv',
    '#RETURNS_POLICY span',
    '#returnPolicyShortDescription',
    '#RETURNS_POLICY a',
  ],
}

export function scrapeProduct(): ScrapedProduct {
  const selectors = getSelectors()
  return {
    title: readText(selectors.title) || document.title || 'Product',
    description: readField(selectors.description, 'description'),
    shipping: readField(selectors.shipping, 'shipping'),
    returns: readField(selectors.returns, 'returns'),
  }
}

export function findReplacementTargets(): ReplacementTargets {
  const selectors = getSelectors()
  return {
    title: findNode(selectors.title, 'title'),
    description: findNode(selectors.description, 'description'),
    shipping: findNode(selectors.shipping, 'shipping'),
    returns: findNode(selectors.returns, 'returns'),
  }
}

function getSelectors() {
  if (isAmazon()) return mergeSelectors(AMAZON_SELECTORS)
  return BASE_SELECTORS
}

const MIN_LENGTH: Partial<Record<keyof ScrapedProduct, number>> = {
  description: 60,
  shipping: 20,
  returns: 25,
}

function readText(selectors: string[]): string {
  const elements = collectElements(selectors)

  for (const element of elements) {
    if (element instanceof HTMLMetaElement) {
      const content = element.getAttribute('content')
      if (content) return content.trim()
      continue
    }

    const text = element.textContent?.trim()
    if (text) return text
  }

  return ''
}

function readField(selectors: string[], field: keyof ScrapedProduct): string {
  const minLength = MIN_LENGTH[field] ?? 0

  const elements = collectElements(selectors)

  const primary = extractFromElements(elements, minLength)
  if (primary) return primary

  if (minLength > 0) return extractFromElements(elements, 0)

  return ''
}

function extractFromElements(elements: Element[], minimum: number): string {
  for (const element of elements) {
    const content = extractContent(element)
    if (!content) continue

    if (content.text.length < minimum) continue

    return content.html
  }

  return ''
}

function extractContent(element: Element): { html: string; text: string } | null {
  if (element instanceof HTMLMetaElement) {
    const content = element.getAttribute('content')?.trim()
    if (!content) return null
    return { html: content, text: content }
  }

  if (element instanceof HTMLUListElement || element instanceof HTMLOListElement) {
    const items = Array.from(element.querySelectorAll('li'))
      .map((li) => li.textContent?.trim())
      .filter((item): item is string => Boolean(item))
    if (items.length) {
      const html = `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`
      return { html, text: items.join(' ') }
    }
  }

  const html = element.innerHTML?.trim()
  const text = element.textContent?.replace(/\s+/g, ' ').trim() ?? ''

  if (html && text) return { html, text }

  if (text) return { html: text, text }

  return null
}

function findNode(selectors: string[], field: keyof ScrapedProduct): HTMLElement | null {
  const minLength = MIN_LENGTH[field] ?? 0
  const elements = collectElements(selectors)

  return (
    findElementByLength(elements, minLength) ||
    (minLength > 0 ? findElementByLength(elements, 0) : null)
  )
}

function findElementByLength(elements: Element[], minimum: number): HTMLElement | null {
  for (const element of elements) {
    const text = element.textContent?.replace(/\s+/g, ' ').trim() ?? ''
    if (text.length === 0) continue

    if (text.length < minimum) continue

    return element as HTMLElement
  }
  return null
}

function isAmazon(): boolean {
  return /amazon\./i.test(window.location.hostname)
}

function mergeSelectors(overrides: Record<keyof ScrapedProduct, string[]>) {
  return {
    title: unique([...overrides.title, ...BASE_SELECTORS.title]),
    description: unique([...overrides.description, ...BASE_SELECTORS.description]),
    shipping: unique([...overrides.shipping, ...BASE_SELECTORS.shipping]),
    returns: unique([...overrides.returns, ...BASE_SELECTORS.returns]),
  }
}

function unique(list: string[]): string[] {
  return Array.from(new Set(list))
}
