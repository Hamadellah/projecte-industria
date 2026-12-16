import { HERO_SEQUENCE, frameUrl } from '../data/heroSequence'

// Loads frames of one variant lazily, keeping only a window around the
// current frame decoded in memory. Falls back to the next image format if the
// first frame cannot be loaded, and to the nearest loaded frame when a frame
// is not ready yet.
export function createFrameStore(variant, { ahead, behind }, onReady) {
  const count = HERO_SEQUENCE.frameCount
  const images = new Array(count).fill(null)
  const pending = new Map()
  const failed = new Set()
  const MAX_CONCURRENT = 4
  let formatIndex = 0
  let center = 0
  let disposed = false
  let active = 0

  const inWindow = (i) => i >= center - behind && i <= center + ahead
  const pinned = (i) => i === 0 || i === count - 1

  const loadOne = (i) =>
    new Promise((resolve) => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = async () => {
        try {
          await img.decode?.()
        } catch {
          // already loaded, keep going
        }
        resolve(img)
      }
      img.onerror = () => resolve(null)
      img.src = frameUrl(variant, i, HERO_SEQUENCE.formats[formatIndex])
    })

  const evict = () => {
    images.forEach((img, i) => {
      if (img && !inWindow(i) && !pinned(i)) {
        img.src = ''
        images[i] = null
      }
    })
  }

  const pump = () => {
    if (disposed) return
    evict()
    const wanted = []
    for (let d = 0; d <= Math.max(ahead, behind); d++) {
      if (d <= ahead && center + d < count) wanted.push(center + d)
      if (d > 0 && d <= behind && center - d >= 0) wanted.push(center - d)
    }
    wanted.push(0, count - 1)
    for (const i of wanted) {
      if (active >= MAX_CONCURRENT) break
      if (images[i] || pending.has(i) || failed.has(i)) continue
      const token = {}
      pending.set(i, token)
      active++
      loadOne(i).then((img) => {
        active--
        const stillWanted = pending.get(i) === token
        pending.delete(i)
        if (disposed || !stillWanted) return
        if (img && (inWindow(i) || pinned(i))) images[i] = img
        else if (!img) {
          if (i === 0 && formatIndex < HERO_SEQUENCE.formats.length - 1) formatIndex++
          else failed.add(i)
        }
        if (i === center || i === 0) onReady?.()
        pump()
      })
    }
  }

  return {
    setCenter(index) {
      const next = Math.max(0, Math.min(count - 1, index))
      if (next === center) return
      center = next
      pump()
    },
    start() {
      pump()
    },
    get(i) {
      return images[i] || null
    },
    // Closest loaded frame to a (possibly fractional) position.
    nearest(position) {
      const base = Math.round(position)
      for (let d = 0; d < count; d++) {
        const a = images[base - d]
        if (a) return { img: a, index: base - d }
        const b = images[base + d]
        if (b) return { img: b, index: base + d }
      }
      return null
    },
    hasFirst() {
      return !!images[0]
    },
    dispose() {
      disposed = true
      images.forEach((img) => {
        if (img) img.src = ''
      })
      images.fill(null)
    },
  }
}
