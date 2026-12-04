import os from 'node:os'
import type { NetworkInterfaceInfo } from '@shared/types'

const VIRTUAL_ADAPTER_REGEX =
  /(wsl|vethernet|hyper-v|virtualbox|vmware|docker|loopback|vbox|Npcap|tun|tap)/i

export function listNetworkInterfaces(): NetworkInterfaceInfo[] {
  const interfaces = os.networkInterfaces()
  const results: NetworkInterfaceInfo[] = []

  for (const [name, entries] of Object.entries(interfaces)) {
    if (!entries) continue
    for (const entry of entries) {
      if (entry.family !== 'IPv4' || entry.internal) continue
      // Skip APIPA link-local addresses (169.254.x.x)
      if (entry.address.startsWith('169.254.')) continue

      const isVirtual = VIRTUAL_ADAPTER_REGEX.test(name)
      results.push({
        name,
        address: entry.address,
        isVirtual,
        recommended: false
      })
    }
  }

  // Sort: physical Wi-Fi/Ethernet private LAN IPs first, virtual adapters last
  results.sort((a, b) => {
    const score = (item: NetworkInterfaceInfo): number => {
      let s = 0
      if (!item.isVirtual) s += 100
      if (/wi-?fi|wireless|ethernet/i.test(item.name)) s += 50
      if (item.address.startsWith('192.168.')) s += 30
      else if (item.address.startsWith('10.')) s += 20
      else if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(item.address)) s += 10
      return s
    }
    return score(b) - score(a)
  })

  if (results.length > 0) {
    results[0].recommended = true
  } else {
    results.push({
      name: 'Localhost (Offline)',
      address: '127.0.0.1',
      isVirtual: true,
      recommended: true
    })
  }

  return results
}
