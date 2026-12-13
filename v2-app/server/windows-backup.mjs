import { fileURLToPath } from 'node:url'
import { readFileSync, accessSync } from 'node:fs'
import { join } from 'node:path'
const app = fileURLToPath(new URL('../', import.meta.url))
process.chdir(app)
const target = 'xdldkdhzybggvtvkvedt'
if (readFileSync('supabase/.temp/project-ref', 'utf8').trim() !== target)
  throw Error('Falsches Projekt')
accessSync(join(process.env.LOCALAPPDATA, 'HealthOS', 'Backup', 'v2', 'master.dpapi'))
if (process.argv[2] === '--run') {
  console.log('Produktionsziel Health OS V2', target)
  process.env.HEALTH_OS_BACKUP_TARGET = target
  process.argv = [process.execPath, process.argv[1], 'create-cli', 'v2']
  await import('./security-backup.mjs')
} else {
  console.log('Health OS V2 Produktionsbackup · optional alle 3–7 Tage · nur bei Anmeldung')
  console.log('Programm', process.execPath)
  console.log('Argumente', '"' + fileURLToPath(import.meta.url) + '" --run')
  console.log('Starten in', app)
  console.log('Keine parallelen Instanzen. Verpassten Start nachholen. Keine Administratorrechte.')
}
