import React, { useState } from 'react';
import { Layers, PictureInPicture2, X } from 'lucide-react';
import type { ReferenceCompareMode } from '../types/map';

const REFERENCE_IMAGE_PATH =
  '/assets/aistudio/Screenshot_20261119_112731_37e65c04.jpg';

interface ReferenceCompareOverlayProps {
  mode: ReferenceCompareMode;
  opacity: number;
  onModeChange: (mode: ReferenceCompareMode) => void;
  onOpacityChange: (opacity: number) => void;
  onAlignTopDown: () => void;
}

export const ReferenceCompareOverlay: React.FC<ReferenceCompareOverlayProps> = ({
  mode,
  opacity,
  onModeChange,
  onOpacityChange,
  onAlignTopDown,
}) => {
  const [imgError, setImgError] = useState(false);

  if (mode === 'off') return null;

  if (mode === 'overlay') {
    return (
      <>
        {/* Translucent reference overlay centered over the 3D viewport (pointer-events-none so map stays interactive!) */}
        <div className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center overflow-hidden">
          {!imgError ? (
            <img
              src={REFERENCE_IMAGE_PATH}
              alt="الصورة المرجعية للمقارنة"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              style={{ opacity }}
              className="h-full max-w-none object-contain select-none"
            />
          ) : (
            <div className="px-4 py-2 rounded-lg bg-zinc-900/80 text-xs text-zinc-300">
              تعذر تحميل الصورة المرجعية
            </div>
          )}
        </div>

        {/* Compact floating opacity bar */}
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex items-center gap-3 px-4 py-2 rounded-xl bg-zinc-950/85 backdrop-blur-md border border-white/15 shadow-xl text-xs text-zinc-200">
          <span className="whitespace-nowrap font-medium">شفافية المطابقة</span>
          <input
            type="range"
            min={0.1}
            max={0.85}
            step={0.05}
            value={opacity}
            onChange={(e) => onOpacityChange(parseFloat(e.target.value))}
            aria-label="شفافية طبقة المقارنة"
            className="studio-slider w-28"
          />
          <span className="font-mono-tabular w-9 text-left" dir="ltr">
            {Math.round(opacity * 100)}%
          </span>
          <button
            type="button"
            onClick={onAlignTopDown}
            className="px-2.5 py-1 rounded-lg bg-amber-400/20 text-amber-300 hover:bg-amber-400/30 transition-colors whitespace-nowrap"
          >
            زاوية عمودية 0°
          </button>
          <button
            type="button"
            onClick={() => onModeChange('pip')}
            aria-label="عرض مصغر"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/10 transition-colors"
            title="عرض كنافذة مصغرة"
          >
            <PictureInPicture2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onModeChange('off')}
            aria-label="إغلاق المقارنة"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/10 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </>
    );
  }

  // Picture-in-Picture reference card
  return (
    <div className="fixed top-20 left-4 z-30 pointer-events-auto w-56 sm:w-64 rounded-2xl bg-zinc-950/90 backdrop-blur-md border border-white/15 shadow-2xl overflow-hidden text-zinc-100">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10">
        <span className="text-xs font-semibold truncate">الصورة المرجعية</span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onModeChange('overlay')}
            className="p-1.5 rounded-lg text-zinc-300 hover:text-amber-300 hover:bg-white/10 transition-colors"
            title="تطبيق كطبقة شفافة فوق الخريطة"
          >
            <Layers className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onModeChange('off')}
            aria-label="إغلاق الصورة المرجعية"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/10 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="relative bg-zinc-900 aspect-[9/14] max-h-[340px] w-full overflow-hidden">
        {!imgError ? (
          <img
            src={REFERENCE_IMAGE_PATH}
            alt="الصورة المرجعية المرفقة للموقع"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center p-4 text-center text-xs text-zinc-400">
            الصورة المرجعية غير متاحة حالياً
          </div>
        )}
      </div>

      <div className="p-2.5 flex items-center justify-between gap-2 border-t border-white/10">
        <button
          type="button"
          onClick={onAlignTopDown}
          className="w-full py-1.5 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-zinc-100 transition-colors whitespace-nowrap"
        >
          ضبط زاوية المطابقة (0°)
        </button>
      </div>
    </div>
  );
};
