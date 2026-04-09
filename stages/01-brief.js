import fs from 'fs/promises'
import { ask, parseJSON } from '../lib/claude.js'
import { log } from '../lib/logger.js'

const SYSTEM = `Você é um estrategista criativo sênior.
Leia o briefing fornecido e extraia as informações em JSON estruturado.
Responda APENAS com JSON válido, sem markdown, sem explicações.`

const PROMPT = (text) => `
Briefing:
---
${text}
---

Retorne um JSON com esta estrutura exata:
{
  "brand": "nome da marca ou produto",
  "product": "nome do produto/serviço específico",
  "tone": ["adjetivo1", "adjetivo2", "adjetivo3"],
  "palette_hints": ["descrição de cor 1", "descrição de cor 2"],
  "target": "descrição do público-alvo",
  "message_primary": "mensagem principal em 1 frase",
  "message_secondary": "mensagem secundária ou tagline",
  "deliverables": ["post_feed", "stories", "banner_web"],
  "restrictions": ["o que evitar visualmente ou textualmente"],
  "references_provided": true
}
`

export async function extractBrief(ctx) {
  log.info(`Lendo briefing: ${ctx.briefPath}`)

  const text = await fs.readFile(ctx.briefPath, 'utf-8')
  const raw = await ask({
    system: SYSTEM,
    messages: [{ role: 'user', content: PROMPT(text) }],
  })

  const spec = parseJSON(raw)
  log.info(`Marca: ${spec.brand} · Formatos: ${spec.deliverables.join(', ')}`)

  return { ...ctx, spec }
}