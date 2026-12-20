import React, { useEffect } from 'react';
import { AirMode, ProductItem } from '../data/airQualityData';
import { Icon } from './Icon';
import { ProductImage } from './ProductImage';

interface ProductDetailModalProps {
  product: ProductItem | null;
  isRecommended: boolean;
  airMode: AirMode;
  onClose: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  isRecommended,
  airMode,
  onClose,
}) => {
  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-light-outline-variant px-5 pt-3 pb-6 sm:p-6 flex flex-col gap-5 shadow-lg pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile sheet drag indicator */}
        <div
          className="sm:hidden w-10 h-1 rounded-full bg-light-outline-variant mx-auto"
          aria-hidden="true"
        />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <ProductImage
              src={product.image}
              fallbackSrc={product.fallbackImage}
              alt={product.name}
              className="w-20 h-20 rounded-xl object-cover shrink-0 border border-light-outline-variant/60"
            />
            <div className="flex flex-col gap-1 min-w-0">
              <h2
                id="product-modal-title"
                className="text-[18px] font-semibold text-light-on-surface leading-tight"
              >
                {product.name}
              </h2>
              <p className="text-[13px] text-light-on-surface-variant">
                {product.defaultTag}
                {isRecommended ? ' · Энэ нөхцөлд зөвлөсөн' : ''}
              </p>
              <span className="text-[17px] font-semibold text-light-primary tabular-nums">
                {product.price}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Хаах"
            className="min-w-[44px] min-h-[44px] -mt-1 -mr-1 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors shrink-0"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>

        <dl className="flex flex-col gap-3.5 border-t border-light-outline-variant/60 pt-4 text-[14px]">
          <div className="flex flex-col gap-0.5">
            <dt className="text-[12px] font-medium text-light-on-surface-variant">
              Шүүлтийн үзүүлэлт
            </dt>
            <dd className="text-light-on-surface leading-snug">{product.filtration}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-[12px] font-medium text-light-on-surface-variant">Хамрах хүрээ</dt>
            <dd className="text-light-on-surface leading-snug">{product.coverage}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-[12px] font-medium text-light-on-surface-variant">
              {airMode === 'smog' ? 'Утаатай үеийн хэрэглээ' : 'Ашиглах зөвлөмж'}
            </dt>
            <dd className="text-light-on-surface leading-relaxed">{product.usage}</dd>
          </div>
        </dl>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[48px] rounded-xl bg-light-primary text-white text-[14px] font-medium hover:bg-light-primary/90 transition-colors"
        >
          Ойлголоо
        </button>
      </div>
    </div>
  );
};
