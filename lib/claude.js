import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

/**
 * Chama Claude e retorna o texto da resposta.
 * @param {object} opts
 * @param {string} opts.model       - ID do modelo (padrão: sonnet 4.6)
 * @param {string} opts.system      - Prompt de sistema
 * @param {Array}  opts.messages    - Array de mensagens no formato Anthropic
 * @param {number} [opts.maxTokens] - Limite de tokens (padrão: 4096)
 */
export async function ask({ model, system, messages, maxTokens = 4096 }) {
  const response = await client.messages.create({
    model: model ?? 'claude-sonnet-4-6',
    max_tokens: maxTokens,
    system,
    messages,
  })
  return response.content[0].text
}

/**
 * Chama Claude com uma imagem (base64) + texto.
 * Usado para análise de referências visuais.
 */
export async function askWithImages({ system, prompt, images, maxTokens = 4096 }) {
  const imageBlocks = images.map(({ base64, mediaType }) => ({
    type: 'image',
    source: { type: 'base64', media_type: mediaType, data: base64 },
  }))

  const response = await client.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: maxTokens,
    system,
    messages: [
      {
        role: 'user',
        content: [
          ...imageBlocks,
          { type: 'text', text: prompt },
        ],
      },
    ],
  })
  return response.content[0].text
}

/**
 * Utilitário: parseia JSON da resposta do Claude, tolerando markdown code blocks.
 */
export function parseJSON(text) {
  const clean = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
  return JSON.parse(clean)
}