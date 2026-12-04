import { spawn } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const require = createRequire(import.meta.url)
const electronBinary = require('electron')

const rootDir = resolve(import.meta.dirname, '..')
const mainEntry = join(rootDir, 'out', 'main', 'index.js')
const profileName = process.argv[2] || 'client-2'
const userDataDir = join(rootDir, '.dev-user-data', profileName)
mkdirSync(userDataDir, { recursive: true })

if (!existsSync(mainEntry)) {
  console.error('[dev:client] File out/main/index.js belum ada. Jalankan "npm run dev" atau "npm run build" dulu.')
  process.exit(1)
}

const rendererUrl = process.env.ELECTRON_RENDERER_URL || 'http://localhost:5173'
console.log(`[dev:client] Membuka instance Nuggas Hub (${profileName}) -> ${rendererUrl}`)

const child = spawn(
  electronBinary,
  [rootDir, `--user-data-dir=${userDataDir}`],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      ELECTRON_RENDERER_URL: rendererUrl,
      NUGGAS_INSTANCE_LABEL: profileName
    }
  }
)

child.on('exit', (code) => {
  process.exit(code ?? 0)
})
