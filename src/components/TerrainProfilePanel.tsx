import React from 'react';
import { Mountain, X, Loader2 } from 'lucide-react';
import type { ElevationPoint, ElevationProfileData } from '../types/map';

interface TerrainProfilePanelProps {
  isOpen: boolean;
  isLoading: boolean;
  error: string | null;
  profile: ElevationProfileData | null;
  clickedPoint: ElevationPoint | null;
  onRefreshProfile: () => void;
  onClose: () => void;
}

export const TerrainProfilePanel: React.FC<TerrainProfilePanelProps> = ({
  isOpen,
  isLoading,
  error,
  profile,
  clickedPoint,
  onRefreshProfile,
  onClose,
}) => {
  if (!isOpen) return null;

  const width = 340;
  const height = 104;
  const padX = 10;
  const padY = 12;

  let pathD = '';
  let areaD = '';

  if (profile && profile.samples.length > 1) {
    const span = Math.max(profile.maxElevation - profile.minElevation, 1);
    const points = profile.samples.map((sample, idx) => {
      const x =
        padX + (idx / (profile.samples.length - 1)) * (width - padX * 2);
      const normY = (sample.elevation - profile.minElevation) / span;
      const y = height - padY - normY * (height - padY * 2);
      return { x, y };
    });

    pathD = points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
    areaD = `${pathD} L ${points[points.length - 1].x.toFixed(1)} ${height - padY} L ${points[0].x.toFixed(1)} ${height - padY} Z`;
  }

  const relief = profile
    ? Math.max(0, profile.maxElevation - profile.minElevation)
    : 0;

  return (
    <div className="pointer-events-auto w-[368px] max-w-[calc(100vw-2rem)] rounded-2xl bg-zinc-950/85 backdrop-blur-md border border-white/10 shadow-2xl p-4 text-zinc-100">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <Mountain className="w-4 h-4 text-amber-400 shrink-0" />
          <h3 className="text-sm font-semibold tracking-tight truncate">
            مقطع التضاريس والارتفاعات
          </h3>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRefreshProfile}
            disabled={isLoading}
            className="px-2.5 py-1 text-xs font-medium rounded-lg bg-white/10 hover:bg-white/15 text-zinc-200 transition-colors whitespace-nowrap disabled:opacity-50"
          >
            تحديث المقطع
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق لوحة التضاريس"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {clickedPoint && (
        <div className="mb-3 pb-3 border-b border-white/10 flex items-center justify-between gap-2 text-xs">
          <div className="text-zinc-400">
            {clickedPoint.label ? clickedPoint.label : 'نقطة القياس المحددة'}
          </div>
          <div className="flex items-center gap-2 font-mono-tabular text-amber-300" dir="ltr">
            <span>{clickedPoint.elevation.toFixed(1)} m</span>
            <span className="text-zinc-600" aria-hidden="true">·</span>
            <span className="text-zinc-400">
              {clickedPoint.lat.toFixed(5)}, {clickedPoint.lng.toFixed(5)}
            </span>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="h-[136px] flex items-center justify-center gap-2 text-xs text-zinc-400">
          <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
          <span>جاري قراءة بيانات التضاريس...</span>
        </div>
      ) : error ? (
        <div className="h-[110px] flex flex-col items-center justify-center text-center px-3 text-xs text-zinc-400 gap-2">
          <p>{error}</p>
          <button
            type="button"
            onClick={onRefreshProfile}
            className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 transition-colors"
          >
            إعادة المحاولة
          </button>
        </div>
      ) : profile ? (
        <div>
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
            <span>{profile.axisLabel}</span>
            <div className="flex items-center gap-2 font-mono-tabular" dir="ltr">
              <span>Min {profile.minElevation.toFixed(1)}m</span>
              <span aria-hidden="true">·</span>
              <span>Max {profile.maxElevation.toFixed(1)}m</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300">Δ {relief.toFixed(1)}m</span>
            </div>
          </div>

          <div className="rounded-xl bg-zinc-900/90 border border-white/5 overflow-hidden">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-[104px] block"
              role="img"
              aria-label="مخطط ارتفاع التضاريس"
            >
              <defs>
                <linearGradient id="terrainFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#e5b869" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#e5b869" stopOpacity="0.03" />
                </linearGradient>
              </defs>
              <line
                x1={padX}
                y1={height - padY}
                x2={width - padX}
                y2={height - padY}
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="1"
              />
              <line
                x1={padX}
                y1={height / 2}
                x2={width - padX}
                y2={height / 2}
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              {areaD && <path d={areaD} fill="url(#terrainFill)" />}
              {pathD && (
                <path
                  d={pathD}
                  fill="none"
                  stroke="#e5b869"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </svg>
          </div>
          <p className="mt-2 text-[11px] text-zinc-400">
            انقر على أي مبنى أو تضاريس في الخريطة لقياس ارتفاعها الحقيقي عن سطح البحر.
          </p>
        </div>
      ) : (
        <div className="h-[104px] flex items-center justify-center text-xs text-zinc-400">
          اضغط «تحديث المقطع» لعرض تضاريس المنطقة الحالية.
        </div>
      )}
    </div>
  );
};
