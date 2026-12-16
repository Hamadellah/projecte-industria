// Must stay in sync with the default in services/api.js
const API_BASE =
  import.meta.env.VITE_API_URL || 'https://projecte-industria.ethiodeploy.app/api'

// VITE_STORAGE_URL (optional) overrides the origin serving /storage files.
export const SERVER_BASE = (import.meta.env.VITE_STORAGE_URL || API_BASE)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '')

// Avoid mixed-content blocking when the site is https but a stored URL is http.
function secure(url) {
  if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
    return url.replace(/^http:\/\/(?!localhost|127\.0\.0\.1)/i, 'https://')
  }
  return url
}

export function productImageUrl(product) {
  const images = product?.product_images ?? product?.productImages ?? []
  const main = images.find((image) => image.is_main) ?? images[0]

  return storageUrl(main?.image_path ?? main?.imagePath)
}

export function storageUrl(path) {
  if (!path) return null
  if (/^https?:\/\//i.test(path)) {
    // Absolute URLs saved with a localhost origin must be rebuilt on the real server.
    const local = String(path).match(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\/(?:public\/)?(?:storage\/)(.+)$/i)
    if (!local) return secure(path)
    return `${SERVER_BASE}/storage/${local[1]}`
  }

  const cleanPath = String(path)
    .replace(/^\/+/, '')
    .replace(/^(public\/)?(storage\/)?/, '')

  return secure(`${SERVER_BASE}/storage/${cleanPath}`)
}
