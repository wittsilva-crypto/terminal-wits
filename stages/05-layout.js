import fs from 'fs/promises'
import path from 'path'
import { ask, parseJSON } from '../lib/claude.js'
import { log } from '../lib/logger.js'

const SYSTEM = `Você é um diretor de arte e desenvolvedor front-end especializado em design systems.
Crie layouts HTML/CSS precisos, prontos para produção.
Responda APENAS com JSON válido, sem markdown, sem explicações.`

const PROMPT = (spec, styleGuide, assets) => `
Especificação:
${JSON.stringify(spec, null, 2)}

Guia de estilo:
${JSON.stringify(styleGuide, null, 2)}

Assets gerados:
${JSON.stringify(assets.map(a => ({ id: a.id, aspectRatio: a.aspectRatio, useFor: a.useFor, url: a.publicUrl })), null, 2)}

Crie o layout base e os design tokens.

Retorne:
{
  "design_tokens": {
    "colors": { "primary": "#hex", "secondary": "#hex", "background": "#hex", "text": "#hex", "accent": "#hex" },
    "typography": {
      "heading": "font-family CSS",
      "body": "font-family CSS",
      "sizes": { "h1": "rem", "h2": "rem", "body": "rem", "small": "rem" }
    },
    "spacing": { "xs": "px", "sm": "px", "md": "px", "lg": "px", "xl": "px" },
    "radius": { "sm": "px", "md": "px", "lg": "px" }
  },
  "layout_grid": {
    "pattern": "descrição do grid (ex: 12-col, assimétrico 40/60)",
    "hierarchy": ["elemento 1", "elemento 2", "elemento 3"],
    "image_placement": "left | right | background | center",
    "text_placement": "left | right | overlay | bottom"
  },
  "css_variables": "bloco CSS com :root { --var: valor; ... }",
  "base_classes": "classes CSS reutilizáveis entre formatos"
}
`

export async function composeLayout(ctx) {
  const raw = await ask({
    system: SYSTEM,
    messages: [{ role: 'user', content: PROMPT(ctx.spec, ctx.styleGuide, ctx.assets) }],
    maxTokens: 8192,
  })

  const layout = parseJSON(raw)

  // Salva tokens de design
  const outputDir = path.join(ctx.outputDir, 'layout')
  await fs.mkdir(outputDir, { recursive: true })

  await fs.writeFile(
    path.join(outputDir, 'tokens.json'),
    JSON.stringify(layout.design_tokens, null, 2)
  )

  await fs.writeFile(
    path.join(outputDir, 'variables.css'),
    layout.css_variables + '\n\n' + layout.base_classes
  )

  log.info(`Grid: ${layout.layout_grid.pattern} · Hierarquia: ${layout.layout_grid.hierarchy.join(' > ')}`)

  return { ...ctx, layout }
}