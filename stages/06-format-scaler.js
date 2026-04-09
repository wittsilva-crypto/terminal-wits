import fs from 'fs/promises'
import path from 'path'
import { ask } from '../lib/claude.js'
import { uploadAsset } from '../lib/supabase.js'
import { log } from '../lib/logger.js'

const FORMATS = {
  post_feed:      { width: 1080, height: 1080, label: 'Post Feed 1:1' },
  post_feed_45:   { width: 1080, height: 1350, label: 'Post Feed 4:5' },
  stories:        { width: 1080, height: 1920, label: 'Stories / Reels 9:16' },
  banner_web:     { width: 1200, height:  628, label: 'Banner Web 16:9' },
  ecommerce_card: { width:  800, height: 1067, label: 'E-commerce 3:4' },
}

const SYSTEM = `Você é um desenvolvedor front-end especialista em pixel-perfect HTML/CSS.
Gere HTML semântico e CSS preciso, pronto para captura em screenshot ou exportação.
Responda APENAS com o HTML completo (<!DOCTYPE html>...), sem markdown, sem explicações.`

const PROMPT = (format, dims, spec, layout, assets) => {
  const relevantAssets = assets.filter(a => a.useFor.includes(format))
  const mainAsset = relevantAssets[0] ?? assets[0]

  return `
Formato: ${dims.label} (${dims.width}x${dims.height}px)

Design tokens CSS:
${layout.css_variables}

${layout.base_classes}

Marca: ${spec.brand}
Mensagem principal: ${spec.message_primary}
Mensagem secundária: ${spec.message_secondary ?? ''}
Tom: ${spec.tone.join(', ')}

Imagem principal (URL): ${mainAsset?.publicUrl ?? ''}
Padrão de layout: ${layout.layout_grid.pattern}
Hierarquia: ${layout.layout_grid.hierarchy.join(' → ')}
Posição da imagem: ${layout.layout_grid.image_placement}

Gere um HTML completo com:
- Dimensão exata: ${dims.width}x${dims.height}px
- Imagem como background ou <img> conforme o layout
- Tipografia e cores dos tokens
- Texto sobreposto com hierarquia definida
- Sem fontes externas não carregadas (use Google Fonts CDN ou system fonts)
- CSS inline no <style> dentro do <head>
- Pronto para screenshot via puppeteer
`
}

export async function scaleFormats(ctx) {
  const outputDir = path.join(ctx.outputDir, 'formats')
  await fs.mkdir(outputDir, { recursive: true })

  const formats = ctx.spec.deliverables
    .filter(d => FORMATS[d])
    .map(d => ({ key: d, ...FORMATS[d] }))

  const results = []

  for (const fmt of formats) {
    log.info(`Gerando formato: ${fmt.label}`)

    const html = await ask({
      system: SYSTEM,
      messages: [{
        role: 'user',
        content: PROMPT(fmt.key, fmt, ctx.spec, ctx.layout, ctx.assets),
      }],
      maxTokens: 8192,
    })

    const filename = `${fmt.key}.html`
    const localPath = path.join(outputDir, filename)
    await fs.writeFile(localPath, html)

    // Upload do HTML para Supabase Storage
    const storagePath = `${ctx.project}/${ctx.runId}/formats/${filename}`
    const publicUrl = await uploadAsset({
      bucket: 'assets',
      path: storagePath,
      buffer: Buffer.from(html),
      contentType: 'text/html',
    })

    results.push({ format: fmt.key, label: fmt.label, localPath, publicUrl })
    log.success(`${fmt.label} → ${filename}`)
  }

  return { ...ctx, exportedFormats: results }
}