/**
 * Wrapper para Imagen 3 via Google AI REST API.
 * Documentação: https://ai.google.dev/api/generate-images
 */

const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-001:predict'

/**
 * Gera imagens com Imagen 3.
 * @param {object} opts
 * @param {string}   opts.prompt          - Prompt descritivo
 * @param {string}   [opts.negativePrompt]
 * @param {number}   [opts.sampleCount]   - Quantidade de variações (1-4)
 * @param {string}   [opts.aspectRatio]   - "1:1" | "4:3" | "3:4" | "16:9" | "9:16"
 * @returns {Promise<string[]>}            - Array de base64 PNG
 */
export async function generateImages({
  prompt,
  negativePrompt = 'blurry, low quality, watermark, text overlay, distorted, ugly',
  sampleCount = 4,
  aspectRatio = '1:1',
}) {
  const url = `${BASE_URL}?key=${process.env.GEMINI_API_KEY}`

  const body = {
    instances: [{ prompt }],
    parameters: {
      sampleCount,
      aspectRatio,
      negativePrompt,
      safetySetting: 'block_only_high',
    },
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Imagen API error ${res.status}: ${err}`)
  }

  const data = await res.json()
  return data.predictions.map(p => p.bytesBase64Encoded)
}