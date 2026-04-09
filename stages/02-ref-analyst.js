import fs from 'fs/promises'
import path from 'path'
import { askWithImages, parseJSON } from '../lib/claude.js'
import { log } from '../lib/logger.js'

const SUPPORTED = ['.jpg', '.jpeg', '.png', '.webp', '.gif']

const MEDIA_TYPES = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif',
}

const SYSTEM = `Você é um diretor de arte com 20 anos de experiência.
Analise as imagens de referência fornecidas e extraia o estilo visual.
Responda APENAS com JSON válido, sem markdown, sem explicações.`

const PROMPT = (spec) => `
Contexto da marca: ${spec.brand} · Tom desejado: ${spec.tone.join(', ')}

Analise todas as imagens e retorne:
{
  "typography_style": "descrição da tipografia dominante",
  "layout_pattern": "descrição do padrão de composição",
  "color_extracted": ["#hex1", "#hex2", "#hex3"],
  "color_names": ["nome1", "nome2", "nome3"],
  "mood": "descrição do mood em 3-5 palavras",
  "composition": "descrição da composição (ex: text_left + visual_right)",
  "lighting": "tipo de iluminação predominante",
  "texture": "texturas ou tratamentos visuais observados",
  "character_style": "se houver personagem: estilo, pose, expressão típica",
  "product_treatment": "como o produto é apresentado visualmente",
  "negative_elements": ["elementos visuais que NÃO aparecem e devem ser evitados"]
}
`

export async function analyzeRefs(ctx) {
  if (!ctx.refsPath) {
    log.info('Nenhuma referência fornecida, pulando análise visual.')
    return { ...ctx, styleGuide: null }
  }

  const files = await fs.readdir(ctx.refsPath)
  const imageFiles = files.filter(f => SUPPORTED.includes(path.extname(f).toLowerCase()))

  if (imageFiles.length === 0) {
    log.info('Pasta de refs sem imagens suportadas, pulando.')
    return { ...ctx, styleGuide: null }
  }

  log.info(`Analisando ${imageFiles.length} imagem(ns) de referência...`)

  const images = await Promise.all(
    imageFiles.map(async (file) => {
      const ext = path.extname(file).toLowerCase()
      const buffer = await fs.readFile(path.join(ctx.refsPath, file))
      return {
        base64: buffer.toString('base64'),
        mediaType: MEDIA_TYPES[ext],
      }
    })
  )

  const raw = await askWithImages({
    system: SYSTEM,
    prompt: PROMPT(ctx.spec),
    images,
  })

  const styleGuide = parseJSON(raw)
  log.info(`Mood: ${styleGuide.mood} · Cores: ${styleGuide.color_extracted.join(', ')}`)

  return { ...ctx, styleGuide }
}