import { createWriteStream, existsSync, mkdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { execFileSync } from 'node:child_process'
import { Readable } from 'node:stream'

const DEFAULT_VERSION = '1.13.11'
const rootDir = resolve(import.meta.dirname, '..')
const binDir = join(rootDir, 'resources', 'bin')
const targetExe = join(binDir, 'livekit-server.exe')
const force = process.argv.includes('--force')

async function getDownloadUrl() {
  try {
    const res = await fetch('https://api.github.com/repos/livekit/livekit/releases/latest', {
      headers: { 'User-Agent': 'nuggas-hub-setup' }
    })
    if (res.ok) {
      const data = await res.json()
      const asset = (data.assets || []).find((a) =>
        typeof a.name === 'string' && a.name.endsWith('windows_amd64.zip')
      )
      if (asset?.browser_download_url) {
        return { version: data.tag_name || DEFAULT_VERSION, url: asset.browser_download_url }
      }
    }
  } catch (err) {
    console.warn('[setup:livekit] Gagal cek versi terbaru via GitHub API, pakai default:', err.message)
  }
  return {
    version: `v${DEFAULT_VERSION}`,
    url: `https://github.com/livekit/livekit/releases/download/v${DEFAULT_VERSION}/livekit_${DEFAULT_VERSION}_windows_amd64.zip`
  }
}

async function main() {
  mkdirSync(binDir, { recursive: true })

  if (existsSync(targetExe) && !force) {
    console.log(`[setup:livekit] livekit-server.exe sudah ada di: ${targetExe}`)
    console.log('[setup:livekit] Jalankan dengan --force jika ingin mengunduh ulang.')
    return
  }

  const { version, url } = await getDownloadUrl()
  const zipPath = join(binDir, 'livekit-windows.zip')
  const extractDir = join(binDir, '_extract_tmp')

  console.log(`[setup:livekit] Mengunduh LiveKit Server ${version} untuk Windows amd64...`)
  console.log(`[setup:livekit] URL: ${url}`)

  const response = await fetch(url, { headers: { 'User-Agent': 'nuggas-hub-setup' } })
  if (!response.ok || !response.body) {
    throw new Error(`Download gagal: HTTP ${response.status} ${response.statusText}`)
  }

  await pipeline(Readable.fromWeb(response.body), createWriteStream(zipPath))
  console.log('[setup:livekit] Unduhan selesai, mengekstrak binary...')

  rmSync(extractDir, { recursive: true, force: true })
  execFileSync(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      `Expand-Archive -Path "${zipPath}" -DestinationPath "${extractDir}" -Force`
    ],
    { stdio: 'inherit' }
  )

  const extractedExe = join(extractDir, 'livekit-server.exe')
  if (!existsSync(extractedExe)) {
    throw new Error(`livekit-server.exe tidak ditemukan setelah ekstrak di ${extractDir}`)
  }

  execFileSync(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      `Move-Item -Path "${extractedExe}" -Destination "${targetExe}" -Force`
    ],
    { stdio: 'inherit' }
  )

  rmSync(zipPath, { force: true })
  rmSync(extractDir, { recursive: true, force: true })

  console.log(`[setup:livekit] Sukses! Binary siap di: ${targetExe}`)
}

main().catch((err) => {
  console.error('[setup:livekit] Error:', err)
  process.exit(1)
})
