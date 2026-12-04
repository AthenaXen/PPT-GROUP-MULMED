import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync, spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'

const rootDir = resolve(import.meta.dirname, '..')
const electronDir = join(rootDir, 'node_modules', 'electron')
const electronPkgPath = join(electronDir, 'package.json')
const pathTxt = join(electronDir, 'path.txt')
const distDir = join(electronDir, 'dist')
const electronExe = join(distDir, 'electron.exe')

function isElectronReady() {
  return existsSync(pathTxt) && existsSync(electronExe)
}

async function downloadDirect(version) {
  const arch = process.arch === 'arm64' ? 'arm64' : 'x64'
  const url = `https://github.com/electron/electron/releases/download/v${version}/electron-v${version}-win32-${arch}.zip`
  const zipPath = join(electronDir, `electron-v${version}.zip`)

  console.log(`[ensure-electron] Mengunduh langsung dari GitHub Releases...`)
  console.log(`[ensure-electron] URL: ${url}`)

  const res = await fetch(url, {
    headers: { 'User-Agent': 'nuggas-hub-setup' },
    redirect: 'follow'
  })
  if (!res.ok || !res.body) {
    throw new Error(`HTTP ${res.status} ${res.statusText} saat mengunduh ${url}`)
  }

  const totalBytes = Number(res.headers.get('content-length') || 0)
  const writer = createWriteStream(zipPath)
  const reader = res.body.getReader()
  let downloaded = 0
  let lastPct = -1

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    writer.write(Buffer.from(value))
    downloaded += value.byteLength
    if (totalBytes > 0) {
      const pct = Math.floor((downloaded / totalBytes) * 100)
      if (pct >= lastPct + 10 || pct === 100) {
        lastPct = pct
        const mb = (downloaded / 1024 / 1024).toFixed(1)
        const totalMb = (totalBytes / 1024 / 1024).toFixed(1)
        console.log(`[ensure-electron] Progress: ${pct}% (${mb} MB / ${totalMb} MB)`)
      }
    }
  }

  await new Promise((resolveDone, rejectDone) => {
    writer.end()
    writer.on('finish', resolveDone)
    writer.on('error', rejectDone)
  })

  console.log('[ensure-electron] Unduhan selesai, mengekstrak ke node_modules/electron/dist ...')
  rmSync(distDir, { recursive: true, force: true })
  mkdirSync(distDir, { recursive: true })

  execFileSync(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      `Expand-Archive -Path "${zipPath}" -DestinationPath "${distDir}" -Force`
    ],
    { stdio: 'inherit' }
  )

  const distDts = join(distDir, 'electron.d.ts')
  const rootDts = join(electronDir, 'electron.d.ts')
  if (existsSync(distDts) && !existsSync(rootDts)) {
    renameSync(distDts, rootDts)
  }

  writeFileSync(pathTxt, 'electron.exe', 'utf-8')
  rmSync(zipPath, { force: true })
}

async function ensureEsbuild() {
  const esbuildInstall = join(rootDir, 'node_modules', 'esbuild', 'install.js')
  const esbuildBin = join(rootDir, 'node_modules', '@esbuild', 'win32-x64', 'esbuild.exe')
  if (existsSync(esbuildBin)) return
  if (existsSync(esbuildInstall)) {
    console.log('[ensure-electron] Memastikan binary esbuild siap...')
    spawnSync(process.execPath, [esbuildInstall], { stdio: 'inherit', cwd: join(rootDir, 'node_modules', 'esbuild') })
  }
}

async function main() {
  if (!existsSync(electronPkgPath)) {
    throw new Error('Folder node_modules/electron tidak ditemukan. Jalankan "npm install" terlebih dahulu.')
  }

  const pkg = JSON.parse(readFileSync(electronPkgPath, 'utf-8'))
  const version = pkg.version

  await ensureEsbuild()

  if (isElectronReady()) {
    console.log(`[OK] Binary Electron v${version} sudah siap.`)
    return
  }

  console.log(`[..] Binary Electron v${version} belum ada. Menjalankan installer resmi Electron...`)
  const cleanEnv = { ...process.env }
  delete cleanEnv.ELECTRON_SKIP_BINARY_DOWNLOAD

  const installScript = join(electronDir, 'install.js')
  if (existsSync(installScript)) {
    const res = spawnSync(process.execPath, [installScript], {
      cwd: electronDir,
      env: cleanEnv,
      stdio: 'inherit'
    })
    if (res.status === 0 && isElectronReady()) {
      console.log(`[OK] Binary Electron v${version} berhasil dipasang.`)
      return
    }
    console.warn(`[!] Installer bawaan Electron gagal (exit=${res.status}), mencoba download langsung...`)
  }

  await downloadDirect(version)

  if (!isElectronReady()) {
    throw new Error('electron.exe masih belum ditemukan setelah ekstraksi.')
  }
  console.log(`[OK] Binary Electron v${version} berhasil diunduh & dipasang!`)
}

main().catch((err) => {
  console.error('[ensure-electron] ERROR:', err instanceof Error ? err.message : err)
  process.exit(1)
})
