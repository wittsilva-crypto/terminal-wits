import { ask, parseJSON } from '../lib/claude.js'
import { log } from '../lib/logger.js'

const SYSTEM = `Você é um especialista em prompt engineering para geração de imagens com IA.
Crie prompts otimizados para o Imagen 3 do Google, focados em qualidade fotorrealista e consistência de marca.
Responda APENAS com JSON válido, sem markdown, sem explicações.`

const ASPECT_RATIOS = {
  post_feed:      ['1:1', '4:5'],
  stories:        ['9:16'],
  banner_web:     ['16:9'],
  ecommerce_card: ['3:4'],
}

const PROMPT = (spec, styleGuide) => `
Especificação da marca:
${JSON.stringify(spec, null, 2)}

Guia de estilo (extraído das referências):
${styleGuide ? JSON.stringify(styleGuide, null, 2) : 'Não disponível — use o tom e paleta do briefing.'}

Crie um prompt_pack para geração de imagens com Imagen 3.

Retorne:
{
  "base_subject": "descrição do sujeito principal (produto/personagem)",
  "prompts": [
    {
      "id": "hero_shot",
      "label": "Imagem principal",
      "prompt": "prompt completo e detalhado em inglês para máxima qualidade",
      "negative_prompt": "elementos a evitar",
      "aspect_ratios": ["1:1", "9:16"],
      "use_for": ["post_feed", "stories"]
    },
    {
      "id": "product_detail",
      "label": "Detalhe do produto",
      "prompt": "...",
      "negative_prompt": "...",
      "aspect_ratios": ["1:1", "3:4"],
      "use_for": ["post_feed", "ecommerce_card"]
    },
    {
      "id": "banner_wide",
      "label": "Banner horizontal",
      "prompt": "...",
      "negative_prompt": "...",
      "aspect_ratios": ["16:9"],
      "use_for": ["banner_web"]
    }
  ],
  "style_suffix": "sufixo de estilo aplicado em todos os prompts",
  "quality_tags": ["lista de tags de qualidade usadas"]
}

Regras para os prompts:
- Sempre em inglês
- Incluir iluminação, composição, estilo fotográfico
- Evitar texto dentro da imagem (será adicionado no layout)
- Focar em produto/personagem limpo com espaço para diagramação
`

export async function buildPrompts(ctx) {
  const raw = await ask({
    system: SYSTEM,
    messages: [{ role: 'user', content: PROMPT(ctx.spec, ctx.styleGuide) }],
  })

  const promptPack = parseJSON(raw)
  log.info(`${promptPack.prompts.length} prompts gerados para: ${promptPack.base_subject}`)

  return { ...ctx, promptPack }
}