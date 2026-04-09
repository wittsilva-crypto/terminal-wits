import fs from 'fs/promises'
import path from 'path'
import { generateImages } from '../lib/gemini.js'
import { uploadAsset } from '../lib/supabase.js'
import { log } from '../lib/logger.js'

export async function generateAssets(ctx) {
  const outputDir = path.join(ctx.outputDir, 'assets')
  await fs.mkdir(outputDir, { recursive: true })

  const assets = []

  for (const promptDef of ctx.promptPack.prompts) {
    for (const ratio of promptDef.aspect_ratios) {
      log.info(`Gerando: ${promptDef.label} · ${ratio}`)

      const images = await generateImages({
        prompt: promptDef.prompt,
        negativePrompt: promptDef.negative_prompt,
        sampleCount: 1,
        aspectRatio: ratio,
      })

      const base64 = images[0]
      const buffer = Buffer.from(base64, 'base64')

      // Salva localmente
      const ratioSlug = ratio.replace(':', 'x')
      const filename = `${promptDef.id}_${ratioSlug}.png`
      const localPath = path.join(outputDir, filename)
      await fs.writeFile(localPath, buffer)

      // Upload para Supabase Storage
      const storagePath = `${ctx.project}/${ctx.runId}/${filename}`
      const publicUrl = await uploadAsset({
        path: storagePath,
        buffer,
        contentType: 'image/png',
      })

      assets.push({
        id: `${promptDef.id}_${ratioSlug}`,
        promptId: promptDef.id,
        label: promptDef.label,
        aspectRatio: ratio,
        useFor: promptDef.use_for,
        localPath,
        publicUrl,
      })

      log.success(`Salvo: ${filename}`)
    }
  }

  log.info(`Total: ${assets.length} imagem(ns) gerada(s)`)
  return { ...ctx, assets }
}