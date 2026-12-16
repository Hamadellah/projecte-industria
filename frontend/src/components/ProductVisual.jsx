
import { useState } from 'react'
import { getCategory } from '../data/products'
import { iconFor } from './icons'

import { productImageUrl } from '../utils/imageUrl'

function getImageUrl(product) {
  return productImageUrl(product)
}

export default function ProductVisual({ product, size = 'card' }) {
  const [imageFailed, setImageFailed] = useState(false)

  const cat = getCategory(product.category)
  const Icon = iconFor(cat?.icon)
  const big = size === 'large'
  const imageUrl = getImageUrl(product)
  const showImage = imageUrl && !imageFailed

  return (
    <div
      className={`blueprint relative flex items-center justify-center overflow-hidden ${
        big ? 'aspect-[4/3] md:aspect-square' : 'aspect-[4/3]'
      }`}
      role="img"
      aria-label={`Illustration de ${product.name}`}
    >
      {showImage && (
        <img
          src={imageUrl}
          alt={product.name}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setImageFailed(true)}
        />
      )}

      {!showImage && (
        <Icon
          className="text-volt-400"
          size={big ? 160 : 84}
          strokeWidth={1}
          aria-hidden="true"
        />
      )}

      <span className="display absolute bottom-3 left-4 z-10 text-2xl font-bold text-steel-300/80">
        {product.ref ?? product.reference}
      </span>
    </div>
  )
}
