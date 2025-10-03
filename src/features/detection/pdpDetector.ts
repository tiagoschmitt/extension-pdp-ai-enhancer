import { collectElements, queryFirst } from './selectors'

const PRICE_SELECTORS = [
  '[itemprop="price"]',
  '[data-price]',
  '[data-testid*="price" i]',
  '.a-price .a-offscreen',
  '.a-price-whole',
  'span.a-price',
  '.price',
  '#price',
  '#priceblock_ourprice',
  '#priceblock_dealprice',
  '[class*="price"][class*="product" i]',
  '[id*="price"][id*="product" i]',
]

const CART_SELECTORS = [
  '#add-to-cart-button',
  'input[id="add-to-cart-button"]',
  'button[id*="add" i][id*="cart" i]:not([id*="nav" i])',
  'button[name*="add" i][name*="cart" i]',
  'button[data-testid*="add-to-cart" i]',
  'button[data-action*="add" i]',
  'form[action*="add-to-cart" i]',
  'button[type="submit"][value*="cart" i]',
  '[aria-label*="add to cart" i]:not(#nav-assist-add-to-cart)',
  '[data-test*="add-to-cart" i]',
  'button[class*="add-to-cart" i]',
  'button[id*="buy-now" i]',
  'button[name*="buy-now" i]',
  '[aria-label*="buy now" i]',
]

const TITLE_SELECTORS = [
  '#productTitle',
  'h1#title',
  '[itemprop="name"]',
  '[data-testid*="product-title" i]',
  'h1[class*="product" i]',
  'h1[id*="title" i]',
]

const IMAGE_SELECTORS = [
  '[itemprop="image"]',
  'img[data-testid*="product" i]',
  'img[id*="product" i]',
  '[class*="product-image" i] img',
  '.image-gallery img',
]

const URL_PATTERNS = [
  /\/product\//,
  /\/item\//,
  /\/products\//,
  /\/dp\//,
  /\/gp\/product\//,
  /amazon\.com\/.*\/dp\//,
]

export function detectPDP(doc: Document = document): boolean {
  const signals = {
    price: Boolean(queryFirst(PRICE_SELECTORS, doc)),
    cart: Boolean(queryFirst(CART_SELECTORS, doc)),
    schema: hasProductSchema(doc),
    image: Boolean(queryFirst(IMAGE_SELECTORS, doc)),
    title: Boolean(queryFirst(TITLE_SELECTORS, doc)),
    url: matchesURL(doc.location.href),
  }

  // Strong signals: price + cart together
  if (signals.price && signals.cart) return true

  // Schema-based detection
  if (signals.schema && (signals.price || signals.cart)) return true

  // URL-based detection with supporting signals
  if (signals.url && (signals.price || signals.cart) && (signals.title || signals.image))
    return true

  return false
}

function hasProductSchema(doc: Document): boolean {
  const scripts = collectElements(['script[type="application/ld+json"]'], doc)

  for (const script of scripts) {
    try {
      const parsed = JSON.parse(script.textContent || '')
      if (matchesProductType(parsed)) return true
    } catch {
      continue
    }
  }

  if (doc.querySelector('[itemtype*="schema.org/Product" i]')) return true

  return false
}

function matchesProductType(data: unknown): boolean {
  if (!data) return false

  if (Array.isArray(data)) return data.some(matchesProductType)

  if (typeof data === 'object') {
    const record = data as Record<string, unknown>
    const type = record['@type']

    // Only match exact Product schema types, not SoftwareApplication or other types
    if (typeof type === 'string' && type === 'Product') return true

    if ('@graph' in record && Array.isArray(record['@graph']))
      return (record['@graph'] as unknown[]).some(matchesProductType)
  }

  return false
}

function matchesURL(href: string): boolean {
  const lower = href.toLowerCase()
  return URL_PATTERNS.some((pattern) => pattern.test(lower))
}
