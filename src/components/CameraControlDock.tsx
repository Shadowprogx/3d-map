import React from 'react';
import {
  Compass,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Loader2,
  MapPin,
  Minus,
  Mountain,
  Navigation,
  Orbit,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Square,
  X,
} from 'lucide-react';
import type {
  CameraPresetId,
  CameraSnapshot,
  ElevationPoint,
  MapViewMode,
  QuickLocationQuery,
  ReferenceCompareMode,
  ResolvedPlace,
} from '../types/map';

interface CameraControlDockProps {
  mapMode: MapViewMode;
  onMapModeChange: (mode: MapViewMode) => void;
  activePreset: CameraPresetId | null;
  isOrbiting: boolean;
  onSelectPreset: (preset: CameraPresetId) => void;
  onStopOrbit: () => void;
  camera: CameraSnapshot;
  onSliderChange: (prop: 'tilt' | 'heading' | 'range', value: number) => void;
  onZoomStep: (direction: 'in' | 'out') => void;
  onResetNorth: () => void;
  onResetPrimaryLocation: () => void;
  // Panel toggles
  isStudioOpen: boolean;
  onToggleStudio: () => void;
  isTerrainOpen: boolean;
  onToggleTerrain: () => void;
  referenceMode: ReferenceCompareMode;
  onCycleReferenceMode: () => void;
  // Place search (Places API New)
  activePlace: ResolvedPlace | null;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onSubmitSearch: (query: string) => void;
  isSearching: boolean;
  searchError: string | null;
  searchResults: ResolvedPlace[];
  onSelectPlace: (place: ResolvedPlace) => void;
  quickQueries: QuickLocationQuery[];
  // Elevation readout
  siteElevation: ElevationPoint | null;
  clickedElevation: ElevationPoint | null;
}

export const CameraControlDock: React.FC<CameraControlDockProps> = ({
  mapMode,
  onMapModeChange,
  activePreset,
  isOrbiting,
  onSelectPreset,
  onStopOrbit,
  camera,
  onSliderChange,
  onZoomStep,
  onResetNorth,
  onResetPrimaryLocation,
  isStudioOpen,
  onToggleStudio,
  isTerrainOpen,
  onToggleTerrain,
  referenceMode,
  onCycleReferenceMode,
  activePlace,
  searchQuery,
  onSearchQueryChange,
  onSubmitSearch,
  isSearching,
  searchError,
  searchResults,
  onSelectPlace,
  quickQueries,
  siteElevation,
  clickedElevation,
}) => {
  const showLabels = mapMode === 'HYBRID';

  const handleToggleLabels = () => {
    onMapModeChange(showLabels ? 'SATELLITE' : 'HYBRID');
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      onSubmitSearch(trimmed);
    }
  };

  const displayedElevation = clickedElevation ?? siteElevation;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Bar: Minimalist floating header + Show Labels switch matching Google Maps 3D aesthetic */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Right (RTL Start): Title & Location Metadata */}
        <div className="pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-zinc-950/78 backdrop-blur-md border border-white/10 shadow-xl max-w-[min(420px,calc(100vw-8rem))]">
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold tracking-tight text-zinc-50 truncate">
              {activePlace?.displayName ?? 'University of East Capital'}
            </h1>
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-zinc-400 truncate">
              <span className="truncate">
                {activePlace?.formattedAddress ?? 'القاهرة، مصر'}
              </span>
              {displayedElevation && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className="font-mono-tabular text-amber-300 shrink-0"
                    dir="ltr"
                  >
                    {displayedElevation.elevation.toFixed(0)}m ASL
                  </span>
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleStudio}
            aria-expanded={isStudioOpen}
            aria-label="أدوات البحث والتحكم بالكاميرا"
            className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              isStudioOpen
                ? 'bg-amber-400 text-zinc-950'
                : 'bg-white/10 text-zinc-100 hover:bg-white/15'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">التحكم والبحث</span>
          </button>
        </div>

        {/* Top-Center: Show Labels Toggle (mirrors the Google Maps Photorealistic 3D experience) */}
        <div className="pointer-events-auto hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-950/80 backdrop-blur-md border border-white/12 shadow-xl">
          <button
            type="button"
            role="switch"
            aria-checked={showLabels}
            onClick={handleToggleLabels}
            className="flex items-center gap-2.5 px-1.5 py-0.5 text-xs font-semibold text-zinc-100 whitespace-nowrap cursor-pointer"
          >
            <span
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                showLabels ? 'bg-amber-400' : 'bg-zinc-700'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                  showLabels ? '-translate-x-4.5' : '-translate-x-1'
                }`}
              />
            </span>
            <span>إظهار التسميات</span>
          </button>

          <span className="h-4 w-px bg-white/15" aria-hidden="true" />

          <div className="flex items-center gap-1">
            {(
              [
                { id: 'SATELLITE', label: 'قمر صناعي' },
                { id: 'HYBRID', label: 'هجين' },
                { id: 'ROADMAP', label: 'مخطط 3D' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onMapModeChange(item.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors whitespace-nowrap ${
                  mapMode === item.id
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-300 hover:text-white hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Top-Left (RTL End): Quick Reference & Labels button on mobile */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleLabels}
            className="md:hidden flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-950/80 backdrop-blur-md border border-white/10 text-xs font-medium text-zinc-100 shadow-lg whitespace-nowrap"
            aria-label="تبديل التسميات"
          >
            {showLabels ? (
              <Eye className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <EyeOff className="w-3.5 h-3.5 text-zinc-400" />
            )}
            <span>تسميات</span>
          </button>

          <button
            type="button"
            onClick={onCycleReferenceMode}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl backdrop-blur-md border text-xs font-semibold transition-colors shadow-lg whitespace-nowrap ${
              referenceMode !== 'off'
                ? 'bg-amber-400 text-zinc-950 border-amber-300'
                : 'bg-zinc-950/80 text-zinc-100 border-white/10 hover:bg-zinc-900/90'
            }`}
            title="مقارنة الخريطة ثلاثية الأبعاد بالصورة المرفقة"
          >
            <ImageIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">
              {referenceMode === 'off'
                ? 'مقارنة بالصورة'
                : referenceMode === 'pip'
                  ? 'طبقة شفافة'
                  : 'إخفاء المقارنة'}
            </span>
          </button>
        </div>
      </div>

      {/* Collapsible Right-Hand Studio Drawer (Search + Precision 3D Camera Sliders) */}
      {isStudioOpen && (
        <aside
          aria-label="لوحة البحث وضبط الكاميرا ثلاثية الأبعاد"
          className="pointer-events-auto fixed top-20 right-3 sm:right-4 bottom-24 z-30 w-[336px] max-w-[calc(100vw-1.5rem)] rounded-2xl bg-zinc-950/88 backdrop-blur-lg border border-white/12 shadow-2xl flex flex-col overflow-hidden text-zinc-100"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <span className="text-sm font-bold">استكشاف الموقع والكاميرا 3D</span>
            <button
              type="button"
              onClick={onToggleStudio}
              aria-label="إغلاق اللوحة"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* Places API (New) Live Search */}
            <section className="space-y-2.5">
              <label
                htmlFor="place-search-input"
                className="block text-xs font-semibold text-zinc-300"
              >
                البحث المباشر عبر خرائط جوجل (القاهرة / شرق العاصمة)
              </label>
              <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="place-search-input"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => onSearchQueryChange(e.target.value)}
                    placeholder="ابحث عن مبنى أو موقع..."
                    className="w-full pr-9 pl-3 py-2 rounded-xl bg-white/8 border border-white/10 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400/70"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSearching || !searchQuery.trim()}
                  className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-bold transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  {isSearching ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    'انتقال'
                  )}
                </button>
              </form>

              {searchError && (
                <p className="text-xs text-amber-300">{searchError}</p>
              )}

              {searchResults.length > 0 && (
                <div className="space-y-1 pt-1">
                  <p className="text-[11px] text-zinc-400">نتائج البحث المباشر:</p>
                  <ul className="space-y-1 max-h-40 overflow-y-auto">
                    {searchResults.map((place) => {
                      const isActive = activePlace?.id === place.id;
                      return (
                        <li key={place.id}>
                          <button
                            type="button"
                            onClick={() => onSelectPlace(place)}
                            className={`w-full text-right px-3 py-2 rounded-xl border transition-colors flex items-start gap-2 ${
                              isActive
                                ? 'bg-amber-400/15 border-amber-400/40 text-amber-100'
                                : 'bg-white/5 border-transparent hover:bg-white/10 text-zinc-200'
                            }`}
                          >
                            <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold truncate">
                                {place.displayName}
                              </div>
                              <div className="text-[11px] text-zinc-400 truncate">
                                {place.formattedAddress}
                              </div>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {/* Quick Live Place Lookups */}
              <div className="pt-1 space-y-1.5">
                <p className="text-[11px] text-zinc-400">
                  وجهات سريعة في شرق القاهرة والعاصمة:
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {quickQueries.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSearchQueryChange(item.query);
                        onSubmitSearch(item.query);
                      }}
                      className="w-full text-right px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 transition-colors flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-100 truncate">
                          {item.labelAr}
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          {item.subtitleAr}
                        </div>
                      </div>
                      <Navigation className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Precision 3D Camera Sliders */}
            <section className="pt-4 border-t border-white/10 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-300">
                  ضبط زاوية الكاميرا والتضاريس 3D
                </span>
                <button
                  type="button"
                  onClick={onResetPrimaryLocation}
                  className="text-[11px] text-amber-300 hover:text-amber-200 transition-colors"
                >
                  إعادة الضبط
                </button>
              </div>

              {/* Tilt */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">زاوية الميل (Tilt)</span>
                  <span className="font-mono-tabular text-zinc-200" dir="ltr">
                    {Math.round(camera.tilt)}°
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={85}
                  step={1}
                  value={Math.round(camera.tilt)}
                  onChange={(e) => onSliderChange('tilt', parseFloat(e.target.value))}
                  aria-label="زاوية ميل الكاميرا"
                  className="studio-slider w-full"
                />
              </div>

              {/* Heading */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">الاتجاه والبوصلة (Heading)</span>
                  <span className="font-mono-tabular text-zinc-200" dir="ltr">
                    {Math.round(((camera.heading % 360) + 360) % 360)}°
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={1}
                  value={Math.round(((camera.heading % 360) + 360) % 360)}
                  onChange={(e) => onSliderChange('heading', parseFloat(e.target.value))}
                  aria-label="اتجاه الكاميرا"
                  className="studio-slider w-full"
                />
              </div>

              {/* Range / Zoom Distance */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">مسافة الكاميرا (Range)</span>
                  <span className="font-mono-tabular text-zinc-200" dir="ltr">
                    {Math.round(camera.range)} m
                  </span>
                </div>
                <input
                  type="range"
                  min={180}
                  max={4500}
                  step={20}
                  value={Math.min(4500, Math.max(180, Math.round(camera.range)))}
                  onChange={(e) => onSliderChange('range', parseFloat(e.target.value))}
                  aria-label="مسافة الكاميرا"
                  className="studio-slider w-full"
                />
              </div>
            </section>

            {/* Live Coordinates & Terrain Info */}
            <section className="pt-4 border-t border-white/10 space-y-2">
              <span className="block text-xs font-semibold text-zinc-300">
                الإحداثيات الحية والارتفاع
              </span>
              <div
                className="grid grid-cols-2 gap-2 text-xs font-mono-tabular bg-white/5 rounded-xl p-3 border border-white/5"
                dir="ltr"
              >
                <div>
                  <div className="text-[10px] text-zinc-400">Latitude</div>
                  <div className="text-zinc-100">{camera.lat.toFixed(6)}°</div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400">Longitude</div>
                  <div className="text-zinc-100">{camera.lng.toFixed(6)}°</div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400">Altitude</div>
                  <div className="text-zinc-100">{Math.round(camera.altitude)} m</div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400">Ground Elev.</div>
                  <div className="text-amber-300">
                    {displayedElevation
                      ? `${displayedElevation.elevation.toFixed(1)} m`
                      : '—'}
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                للتنقل ثلاثي الأبعاد بالماوس: اسحب للتحريك، واضغط Ctrl + سحب (أو زر الماوس الأيمن) للإمالة والدوران الحر حول المباني والتضاريس.
              </p>
            </section>
          </div>
        </aside>
      )}

      {/* Bottom Dock: Camera Presets + Terrain Profile + Compass/Zoom */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Right (RTL Start): Subtle Coordinates Strip on Desktop */}
        <div
          className="pointer-events-auto hidden lg:flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-zinc-950/75 backdrop-blur-md border border-white/10 text-[11px] text-zinc-300 font-mono-tabular shadow-lg"
          dir="ltr"
        >
          <span>
            {camera.lat.toFixed(5)}°N, {camera.lng.toFixed(5)}°E
          </span>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <span>Tilt {Math.round(camera.tilt)}°</span>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <span>{Math.round(camera.range)}m</span>
        </div>

        {/* Bottom-Center: Primary 3D Camera Presets & Terrain Profile Toggle */}
        <div className="pointer-events-auto mx-auto flex items-center gap-1 p-1.5 rounded-2xl bg-zinc-950/82 backdrop-blur-md border border-white/12 shadow-2xl overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => onSelectPreset('topdown')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activePreset === 'topdown' && !isOrbiting
                ? 'bg-amber-400 text-zinc-950'
                : 'text-zinc-200 hover:bg-white/10'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>مطابقة عمودية 0°</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectPreset('perspective')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activePreset === 'perspective' && !isOrbiting
                ? 'bg-amber-400 text-zinc-950'
                : 'text-zinc-200 hover:bg-white/10'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>منظور 3D</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectPreset('low_aerial')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activePreset === 'low_aerial' && !isOrbiting
                ? 'bg-amber-400 text-zinc-950'
                : 'text-zinc-200 hover:bg-white/10'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>تحليق قريب</span>
          </button>

          <button
            type="button"
            onClick={() =>
              isOrbiting ? onStopOrbit() : onSelectPreset('orbit')
            }
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isOrbiting
                ? 'bg-red-500 text-white hover:bg-red-400'
                : 'text-zinc-200 hover:bg-white/10'
            }`}
          >
            {isOrbiting ? (
              <Square className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Orbit className="w-3.5 h-3.5" />
            )}
            <span>{isOrbiting ? 'إيقاف الجولة' : 'جولة 360°'}</span>
          </button>

          <span className="h-5 w-px bg-white/15 mx-0.5 shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={onToggleTerrain}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isTerrainOpen
                ? 'bg-white text-zinc-950'
                : 'text-zinc-200 hover:bg-white/10'
            }`}
          >
            <Mountain className="w-3.5 h-3.5" />
            <span>التضاريس</span>
          </button>
        </div>

        {/* Bottom-Left (RTL End): Compass & Zoom Controls */}
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <button
            type="button"
            onClick={onResetNorth}
            aria-label="محاذاة الشمال"
            title="محاذاة الشمال (0°)"
            className="w-10 h-10 rounded-xl bg-zinc-950/82 backdrop-blur-md border border-white/12 shadow-xl flex items-center justify-center text-zinc-100 hover:bg-zinc-900 transition-colors"
          >
            <Compass
              className="w-4 h-4 text-amber-400 transition-transform duration-150"
              style={{ transform: `rotate(${-camera.heading}deg)` }}
            />
          </button>

          <div className="flex flex-col rounded-xl bg-zinc-950/82 backdrop-blur-md border border-white/12 shadow-xl overflow-hidden">
            <button
              type="button"
              onClick={() => onZoomStep('in')}
              aria-label="تكبير"
              className="w-10 h-9 flex items-center justify-center text-zinc-200 hover:bg-white/10 transition-colors border-b border-white/10"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onZoomStep('out')}
              aria-label="تصغير"
              className="w-10 h-9 flex items-center justify-center text-zinc-200 hover:bg-white/10 transition-colors border-b border-white/10"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onResetPrimaryLocation}
              aria-label="العودة إلى جامعة شرق العاصمة"
              title="العودة إلى الموقع الرئيسي"
              className="w-10 h-9 flex items-center justify-center text-zinc-200 hover:bg-white/10 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
