import React, { useEffect } from 'react';
import { ProductItem, AirMode } from '../data/airQualityData';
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
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-light-outline-variant p-6 flex flex-col gap-5 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <ProductImage
              src={product.image}
              fallbackSrc={product.fallbackImage}
              alt={product.name}
              className="w-20 h-20 rounded-xl object-cover shrink-0 border border-light-outline-variant/70"
            />
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 id="product-modal-title" className="text-[18px] font-semibold text-light-on-surface">
                  {product.name}
                </h2>
                {isRecommended && (
                  <span className="px-2.5 py-0.5 rounded-full bg-light-primary text-white text-[11px] font-medium whitespace-nowrap">
                    Зөвлөмж
                  </span>
                )}
              </div>
              <span className="text-[16px] font-semibold text-light-primary tabular-nums">
                {product.price}
              </span>
              <span className="text-[13px] text-light-on-surface-variant">{product.description}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Хаах"
            className="w-10 h-10 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors shrink-0"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>

        <div className="flex flex-col gap-3 border-t border-light-outline-variant/60 pt-4 text-[14px]">
          <div className="flex items-start gap-2.5">
            <Icon name="filter_alt" className="text-[18px] text-light-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-light-on-surface">Шүүлтийн үзүүлэлт</p>
              <p className="text-light-on-surface-variant">{product.filtration}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Icon name="straighten" className="text-[18px] text-light-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-light-on-surface">Хамрах хүрээ</p>
              <p className="text-light-on-surface-variant">{product.coverage}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Icon name="verified_user" className="text-[18px] text-light-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-light-on-surface">
                {airMode === 'smog' ? 'Утаатай үеийн хэрэглээ' : 'Ашиглах зөвлөмж'}
              </p>
              <p className="text-light-on-surface-variant leading-relaxed">{product.usage}</p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full h-11 rounded-xl bg-light-primary text-white text-[14px] font-medium hover:bg-light-primary/90 transition-colors"
        >
          Ойлголоо
        </button>
      </div>
    </div>
  );
};
