export function collectElements(selectors: string[], root: ParentNode = document): Element[] {
  const results: Element[] = []
  const seen = new Set<Element>()

  for (const selector of selectors) {
    const trimmed = selector.trim()
    if (!trimmed) continue

    const elements = root.querySelectorAll(trimmed)
    elements.forEach((element) => {
      if (!seen.has(element)) {
        seen.add(element)
        results.push(element)
      }
    })
  }

  return results
}

export function queryFirst(selectors: string[], root: ParentNode = document): Element | null {
  const elements = collectElements(selectors, root)
  return elements[0] ?? null
}

export function joinSelectors(selectors: string[]): string {
  return selectors
    .map((selector) => selector.trim())
    .filter(Boolean)
    .join(', ')
}
