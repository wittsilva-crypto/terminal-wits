import chalk from 'chalk'

const ICONS = {
  stage:   '◆',
  success: '✓',
  error:   '✗',
  info:    '→',
  done:    '★',
}

export const log = {
  stage:   (n, name) => console.log(`\n${chalk.cyan(ICONS.stage)} ${chalk.bold(`Stage ${n}`)} · ${chalk.white(name)}`),
  success: (msg)     => console.log(`  ${chalk.green(ICONS.success)} ${msg}`),
  error:   (msg)     => console.log(`  ${chalk.red(ICONS.error)} ${msg}`),
  info:    (msg)     => console.log(`  ${chalk.gray(ICONS.info)} ${msg}`),
  done:    (msg)     => console.log(`\n${chalk.yellow(ICONS.done)} ${chalk.bold(msg)}\n`),
}