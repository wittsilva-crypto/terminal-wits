import 'dotenv/config'
import { program } from 'commander'
import fs from 'fs/promises'
import path from 'path'

import { extractBrief }   from './stages/01-brief.js'
import { analyzeRefs }    from './stages/02-ref-analyst.js'
import { buildPrompts }   from './stages/03-prompt-builder.js'
import { generateAssets } from './stages/04-image-gen.js'
import { composeLayout }  from './stages/05-layout.js'
import { scaleFormats }   from './stages/06-format-scaler.js'

import { createRun, updateRun, supabase } from './lib/supabase.js'
import { log } from './lib/logger.js'

// ─── CLI ──────────────────────────────────────────────────────────────────────

program
  .name('pipeline')
  .description('Pipeline criativo IA: briefing → imagem → layout → formatos')
  .option('-b, --brief <path>',      'caminho para o arquivo de briefing (.txt ou .md)')
  .option('-r, --refs <path>',       'pasta com imagens de referência (opcional)')
  .option('-p, --project <name>',    'nome do projeto (usado como ID e pasta de saída)')
  .option('-s, --from-stage <n>',    'retomar a partir do stage N', '1')
  .option('-o, --output <dir>',      'diretório de saída', './output')
  .option('--dry-run',               'valida entradas sem executar o pipeline')
  .parse()

const opts = program.opts()

// ─── Stages ───────────────────────────────────────────────────────────────────

const STAGES = [
  { id: 1, name: 'Brief Extractor',    fn: extractBrief   },
  { id: 2, name: 'Reference Analyst',  fn: analyzeRefs    },
  { id: 3, name: 'Prompt Builder',     fn: buildPrompts   },
  { id: 4, name: 'Image Generation',   fn: generateAssets },
  { id: 5, name: 'Layout Composer',    fn: composeLayout  },
  { id: 6, name: 'Format Scaler',      fn: scaleFormats   },
]

// ─── Validação ────────────────────────────────────────────────────────────────

async function validate() {
  const errors = []

  if (!opts.brief)   errors.push('--brief é obrigatório')
  if (!opts.project) errors.push('--project é obrigatório')

  if (opts.brief) {
    try { await fs.access(opts.brief) }
    catch { errors.push(`Arquivo de briefing não encontrado: ${opts.brief}`) }
  }

  if (opts.refs) {
    try { await fs.access(opts.refs) }
    catch { errors.push(`Pasta de refs não encontrada: ${opts.refs}`) }
  }

  if (!process.env.ANTHROPIC_API_KEY) errors.push('ANTHROPIC_API_KEY não definida no .env')
  if (!process.env.GEMINI_API_KEY)    errors.push('GEMINI_API_KEY não definida no .env')
  if (!process.env.SUPABASE_URL)      errors.push('SUPABASE_URL não definida no .env')

  return errors
}

// ─── Resumo final ─────────────────────────────────────────────────────────────

function printSummary(ctx) {
  console.log('\n' + '─'.repeat(60))
  console.log('  PIPELINE CONCLUÍDO')
  console.log('─'.repeat(60))
  console.log(`  Projeto:  ${ctx.project}`)
  console.log(`  Output:   ${ctx.outputDir}`)

  if (ctx.assets?.length) {
    console.log(`\n  Imagens geradas (${ctx.assets.length}):`)
    ctx.assets.forEach(a => console.log(`    · ${a.id}  →  ${a.publicUrl}`))
  }

  if (ctx.exportedFormats?.length) {
    console.log(`\n  Formatos exportados (${ctx.exportedFormats.length}):`)
    ctx.exportedFormats.forEach(f => console.log(`    · ${f.label}  →  ${f.localPath}`))
  }
  console.log('─'.repeat(60) + '\n')
}

// ─── Run ──────────────────────────────────────────────────────────────────────

async function run() {
  console.log('\n  Terminal Wits · Pipeline Criativo IA\n')

  // Valida
  const errors = await validate()
  if (errors.length) {
    errors.forEach(e => log.error(e))
    process.exit(1)
  }

  if (opts.dryRun) {
    log.success('Dry-run OK — entradas válidas.')
    process.exit(0)
  }

  // Cria run no Supabase
  const runRecord = await createRun({
    project: opts.project,
    brief: opts.brief,
  })

  // Contexto inicial passado entre stages
  let ctx = {
    runId:     runRecord.id,
    project:   opts.project,
    briefPath: opts.brief,
    refsPath:  opts.refs ?? null,
    outputDir: path.join(opts.output, opts.project),
    spec:        null,
    styleGuide:  null,
    promptPack:  null,
    assets:      [],
    layout:      null,
    exportedFormats: [],
  }

  await fs.mkdir(ctx.outputDir, { recursive: true })

  const fromStage = parseInt(opts.fromStage)

  // Executa stages em sequência
  for (const stage of STAGES) {
    if (stage.id < fromStage) {
      log.info(`Stage ${stage.id} pulado (--from-stage ${fromStage})`)
      continue
    }

    log.stage(stage.id, stage.name)

    try {
      ctx = await stage.fn(ctx)

      await updateRun(runRecord.id, {
        [`stage_${stage.id}_status`]: 'done',
        last_stage: stage.id,
      })

      log.success(`Stage ${stage.id} concluído`)

    } catch (err) {
      await updateRun(runRecord.id, {
        [`stage_${stage.id}_status`]: 'error',
        [`stage_${stage.id}_error`]:  err.message,
        status: 'failed',
      })

      log.error(`Stage ${stage.id} falhou: ${err.message}`)
      log.info(`Para retomar: node pipeline.js --brief ${opts.brief} --project ${opts.project} --from-stage ${stage.id}`)
      process.exit(1)
    }
  }

  // Marca run como concluído
  await updateRun(runRecord.id, { status: 'done' })

  printSummary(ctx)
}

run().catch(err => {
  log.error(`Erro fatal: ${err.message}`)
  process.exit(1)
})