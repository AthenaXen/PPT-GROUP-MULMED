import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const DEFAULT_VERSION = '1.13.11'
const scriptDir = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(scriptDir, '..')
const binDir = join(rootDir, 'resources', 'bin')
const targetExe = join(binDir, 'livekit-server.exe')
const force = process.argv.includes('--force')

function githubHeaders() {
  const headers = { 'User-Agent': 'nuggas-hub-setup' }
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  }
  return headers
}

async function getDownloadUrl() {
  try {
    const res = await fetch('https://api.github.com/repos/livekit/livekit/releases/latest', {
      headers: githubHeaders()
    })
    if (res.ok) {
      const data = await res.json()
      const asset = (data.assets || []).find(
        (a) => typeof a.name === 'string' && a.name.endsWith('windows_amd64.zip')
      )
      if (asset?.browser_download_url) {
        return { version: data.tag_name || DEFAULT_VERSION, url: asset.browser_download_url }
      }
    } else {
      console.warn(`[setup:livekit] GitHub API HTTP ${res.status}, using default v${DEFAULT_VERSION}`)
    }
  } catch (err) {
    console.warn('[setup:livekit] GitHub API check failed, using default:', err.message)
  }
  return {
    version: `v${DEFAULT_VERSION}`,
    url: `https://github.com/livekit/livekit/releases/download/v${DEFAULT_VERSION}/livekit_${DEFAULT_VERSION}_windows_amd64.zip`
  }
}

function extractZip(zipPath, extractDir) {
  mkdirSync(extractDir, { recursive: true })
  // Windows 10/11 & Server 2022/2025 ship bsdtar (`tar.exe`) which extracts .zip reliably & fast
  try {
    execFileSync('tar', ['-xf', zipPath, '-C', extractDir], { stdio: 'inherit' })
    return
  } catch (tarErr) {
    console.warn('[setup:livekit] tar extract failed, falling back to PowerShell Expand-Archive:', tarErr.message)
  }

  const psCmd = `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${extractDir.replace(/'/g, "''")}' -Force`
  execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psCmd], {
    stdio: 'inherit'
  })
}

async function main() {
  mkdirSync(binDir, { recursive: true })

  if (existsSync(targetExe) && !force) {
    console.log(`[setup:livekit] livekit-server.exe already exists at: ${targetExe}`)
    return
  }

  const { version, url } = await getDownloadUrl()
  const zipPath = join(binDir, 'livekit-windows.zip')
  const extractDir = join(binDir, '_extract_tmp')

  console.log(`[setup:livekit] Downloading LiveKit Server ${version} (windows_amd64)...`)
  console.log(`[setup:livekit] URL: ${url}`)

  const response = await fetch(url, {
    headers: { 'User-Agent': 'nuggas-hub-setup' },
    redirect: 'follow'
  })
  if (!response.ok) {
    throw new Error(`Download failed: HTTP ${response.status} ${response.statusText}`)
  }

  const buf = Buffer.from(await response.arrayBuffer())
  writeFileSync(zipPath, buf)
  console.log(`[setup:livekit] Downloaded ${(buf.length / 1024 / 1024).toFixed(2)} MB, extracting...`)

  rmSync(extractDir, { recursive: true, force: true })
  extractZip(zipPath, extractDir)

  const extractedExe = join(extractDir, 'livekit-server.exe')
  if (!existsSync(extractedExe)) {
    throw new Error(`livekit-server.exe not found after extracting to ${extractDir}`)
  }

  rmSync(targetExe, { force: true })
  renameSync(extractedExe, targetExe)
  rmSync(zipPath, { force: true })
  rmSync(extractDir, { recursive: true, force: true })

  console.log(`[setup:livekit] Success! Binary ready at: ${targetExe}`)
}

main().catch((err) => {
  const msg = err instanceof Error ? err.stack || err.message : String(err)
  console.error(`::error::setup:livekit failed: ${msg}`)
  console.error('[setup:livekit] Error:', msg)
  process.exit(1)
})
