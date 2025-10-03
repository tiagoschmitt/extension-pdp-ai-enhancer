import OpenAI from 'openai'

import type { EnhancedContent, Settings, ProductData } from '@/shared/types'

/**
 * Call OpenAI to enhance a product's content.
 * The request stays small so it remains practical for a take-home test.
 */
export async function enhanceProductContent(
  data: ProductData,
  settings: Settings,
): Promise<EnhancedContent> {
  if (!settings.apiKey) throw new Error('API key not configured')

  const client = getOpenAIClient(settings.apiKey)
  const prompt = buildPrompt(data)

  const response = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    temperature: 0.6,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content:
          'You write concise, factual product copy. Keep improvements short and easy to scan.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ],
  })

  const raw = extractMessageContent(response) || ''
  let parsed: Partial<EnhancedContent> = {}

  try {
    parsed = JSON.parse(raw)
  } catch {
    parsed = {}
  }

  return {
    title: parsed.title || data.title,
    description: parsed.description || data.description,
    shipping: parsed.shipping || data.shipping,
    returns: parsed.returns || data.returns,
  }
}

let cachedClient: { key: string; instance: OpenAI } | null = null

function getOpenAIClient(apiKey: string): OpenAI {
  if (!cachedClient || cachedClient.key !== apiKey) {
    cachedClient = {
      key: apiKey,
      instance: new OpenAI({ apiKey }),
    }
  }

  return cachedClient.instance
}

function extractMessageContent(response: OpenAI.Chat.Completions.ChatCompletion): string {
  return response.choices[0]?.message?.content || ''
}

/**
 * Build the prompt for content enhancement
 */
function buildPrompt(data: ProductData): string {
  return `Please enhance the following product information to be more engaging, clear, and professional. Maintain factual accuracy but improve readability and appeal.

Original Content:
Title: ${data.title}
Description: ${data.description}
Shipping: ${data.shipping}
Returns: ${data.returns}

Please respond with a JSON object containing the enhanced content with the following structure:
{
  "title": "enhanced title here",
  "description": "enhanced description here",
  "shipping": "enhanced shipping information here",
  "returns": "enhanced returns policy here"
}

Guidelines:
- Keep the title concise (under 100 characters)
- Make the description compelling but factual
- Clarify shipping information if vague
- Simplify return policy language
- Maintain all key details and specifications
- Use bullet points where appropriate in the description`
}
