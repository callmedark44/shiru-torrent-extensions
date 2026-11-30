import AbstractSource from '../abstract.js'

const API = 'https://nyaaapi.onrender.com/sukebei'
const SIZE_RX = /^([\d.]+)\s*([KMGT]?)i?B$/i
const SIZE_POWERS = { '': 0, K: 1, M: 2, G: 3, T: 4 }

/**
 * Converts a human readable size such as "1.4 GiB" to bytes.
 * @param {string} size
 * @returns {number}
 */
function toBytes (size) {
  const match = typeof size === 'string' ? SIZE_RX.exec(size.trim()) : null
  if (!match) return 0
  return Math.round(Number(match[1]) * 1024 ** (SIZE_POWERS[match[2].toUpperCase()] ?? 0))
}

/**
 * @param {string} base
 * @param {string} title
 * @param {number} [episode]
 * @returns {Promise<import('../index.d.ts').TorrentResult[]>}
 */
async function search (base, title, episode) {
  if (!title) return []
  let query = title.replace(/[^\w\s-]/g, ' ').trim()
  if (episode) query += ` ${String(episode).padStart(2, '0')}`

  let res
  try {
    res = await fetch(`${base}?q=${encodeURIComponent(query)}`)
  } catch {
    return []
  }
  if (!res.ok) return []

  const payload = await res.json().catch(() => null)
  const items = Array.isArray(payload?.data) ? payload.data : []

  return items
    .filter(item => typeof item?.magnet === 'string' && item.magnet.startsWith('magnet:'))
    .map(item => ({
      title: item.title,
      link: item.magnet,
      hash: item.magnet.match(/btih:([A-Fa-f0-9]+)/)?.[1] || '',
      seeders: Number(item.seeders || 0),
      leechers: Number(item.leechers || 0),
      downloads: Number(item.downloads || 0),
      size: toBytes(item.size),
      date: new Date(item.time),
      accuracy: 'medium',
      type: 'alt'
    }))
}

export default new class SukebeiSrc extends AbstractSource {
  base = API

  async single ({ titles, episode }) {
    return search(this.base, titles?.[0], episode)
  }

  async batch (options) {
    return this.single(options)
  }

  async movie (options) {
    return this.single(options)
  }

  async validate () {
    try {
      const res = await fetch(`${this.base}?q=one%20piece`)
      // 429 means the API is reachable but throttling us, not that it is offline.
      return res.ok || res.status === 429
    } catch {
      return false
    }
  }
}()
