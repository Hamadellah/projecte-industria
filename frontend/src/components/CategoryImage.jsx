import { useState } from 'react'
import { storageUrl } from '../utils/imageUrl'

// Renders the category image, or `fallback` when missing/broken.
export default function CategoryImage({ category, className = '', fallback = null }) {
  const [failed, setFailed] = useState(false)
  const url = storageUrl(category?.image)

  if (!url || failed) return fallback

  return (
    <img
      src={url}
      alt={category.name}
      loading="lazy"
      className={className}
      onError={() => setFailed(true)}
    />
  )
}
