import React, { useState } from 'react';
import { Icon } from './Icon';

interface ProductImageProps {
  src: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
  fallbackIcon?: string;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  fallbackSrc,
  alt,
  className = 'w-20 h-20 rounded-sm object-cover shrink-0',
  fallbackIcon = 'shield',
}) => {
  const [imgSrc, setImgSrc] = useState(src);
  const [failed, setFailed] = useState(false);

  const handleError = () => {
    if (fallbackSrc && imgSrc !== fallbackSrc) {
      setImgSrc(fallbackSrc);
    } else {
      setFailed(true);
    }
  };

  if (failed) {
    return (
      <div
        className={`${className} bg-gradient-to-br from-light-surface-container-low to-light-primary-container flex items-center justify-center border border-light-outline-variant/60`}
        role="img"
        aria-label={alt}
      >
        <Icon name={fallbackIcon} className="text-[28px] text-light-primary" />
      </div>
    );
  }

  return (
    <img
      src={imgSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={handleError}
      className={className}
    />
  );
};
