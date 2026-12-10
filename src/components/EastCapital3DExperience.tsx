import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AltitudeMode,
  Pin,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  GestureHandling,
  Map3D,
  MapMode,
  Marker3D,
  Popover,
  type Map3DCameraChangedEvent,
  type Map3DClickEvent,
  type Map3DRef,
} from '@vis.gl/react-google-maps/3d';
import type {
  CameraPresetId,
  CameraSnapshot,
  ElevationPoint,
  ElevationProfileData,
  MapViewMode,
  QuickLocationQuery,
  ReferenceCompareMode,
  ResolvedPlace,
} from '../types/map';
import {
  distanceMetersBetween,
  notifyIfQuotaError,
} from '../utils/gmpQuota';
import { CameraControlDock } from './CameraControlDock';
import { ReferenceCompareOverlay } from './ReferenceCompareOverlay';
import { TerrainProfilePanel } from './TerrainProfilePanel';

// General East Cairo / New Administrative Capital starting viewport prior to live Places API (New) resolution
const INITIAL_EAST_CAIRO_CENTER = {
  lat: 30.0219,
  lng: 31.755,
  altitude: 0,
};

const INITIAL_CAMERA: CameraSnapshot = {
  lat: INITIAL_EAST_CAIRO_CENTER.lat,
  lng: INITIAL_EAST_CAIRO_CENTER.lng,
  altitude: 0,
  range: 1450,
  tilt: 52,
  heading: 0,
  roll: 0,
};

const PRIMARY_SEARCH_QUERY = 'University of East Capital Cairo Egypt';

const QUICK_LOCATION_QUERIES: QuickLocationQuery[] = [
  {
    id: 'uec',
    labelAr: 'جامعة شرق العاصمة (University of East Capital)',
    subtitleAr: 'طريق القاهرة الإسماعيلية الصحراوي — شرق القاهرة',
    query: 'University of East Capital Cairo Egypt',
  },
  {
    id: 'nac-palace',
    labelAr: 'القصر الرئاسي — العاصمة الإدارية الجديدة',
    subtitleAr: 'المجمع الرئاسي والحدائق الهندسية — شرق القاهرة',
    query: 'Presidential Palace New Administrative Capital Egypt',
  },
  {
    id: 'nac-center',
    labelAr: 'الحي الحكومي — العاصمة الإدارية الجديدة',
    subtitleAr: 'قلب العاصمة الإدارية الجديدة، القاهرة',
    query: 'New Administrative Capital Government District Egypt',
  },
  {
    id: 'ismailia-km31',
    labelAr: 'محور القاهرة الإسماعيلية — شرق القاهرة',
    subtitleAr: 'مدينة الشروق / المستقبل / العبور',
    query: 'Cairo Ismailia Desert Road Shorouk Egypt',
  },
];

const GMP_ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

export const EastCapital3DExperience: React.FC = () => {
  const map3dRef = useRef<Map3DRef | null>(null);
  const placesLibrary = useMapsLibrary('places');
  const elevationLibrary = useMapsLibrary('elevation');

  // Map view mode: SATELLITE matches the pure photorealistic view without labels in the user's screenshot
  const [mapMode, setMapMode] = useState<MapViewMode>('SATELLITE');
  const [activePreset, setActivePreset] = useState<CameraPresetId | null>('perspective');
  const [isOrbiting, setIsOrbiting] = useState(false);

  // Live HUD camera telemetry (uncontrolled Map3D avoids animation fights)
  const [camera, setCamera] = useState<CameraSnapshot>(INITIAL_CAMERA);
  const cameraRef = useRef<CameraSnapshot>(INITIAL_CAMERA);

  // Panels & overlays
  const [isStudioOpen, setIsStudioOpen] = useState(false);
  const [isTerrainOpen, setIsTerrainOpen] = useState(false);
  const [referenceMode, setReferenceMode] = useState<ReferenceCompareMode>('off');
  const [referenceOpacity, setReferenceOpacity] = useState(0.45);

  // Live Places API (New) resolution state
  const [searchQuery, setSearchQuery] = useState(PRIMARY_SEARCH_QUERY);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<ResolvedPlace[]>([]);
  const [activePlace, setActivePlace] = useState<ResolvedPlace | null>(null);
  const [primaryPlace, setPrimaryPlace] = useState<ResolvedPlace | null>(null);

  // Interactive 3D Marker Popover state
  const [openPopover, setOpenPopover] = useState(false);
  const [markerAnchor, setMarkerAnchor] =
    useState<google.maps.maps3d.Marker3DInteractiveElement | null>(null);

  // Real Elevation Service state
  const [siteElevation, setSiteElevation] = useState<ElevationPoint | null>(null);
  const [clickedElevation, setClickedElevation] = useState<ElevationPoint | null>(null);
  const [elevationProfile, setElevationProfile] =
    useState<ElevationProfileData | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Deduplication refs (strict GMP guardrail against StrictMode/re-render request loops)
  const initialSearchFetchedKeyRef = useRef<string | null>(null);
  const initialSearchInFlightRef = useRef<{
    key: string;
    promise: ReturnType<typeof google.maps.places.Place.searchByText>;
  } | null>(null);
  const lastElevationPointKeyRef = useRef<string | null>(null);

  const handleMarkerRef = useCallback(
    (
      marker:
        | google.maps.maps3d.Marker3DElement
        | google.maps.maps3d.Marker3DInteractiveElement
        | null
    ) => {
      if (
        marker &&
        typeof google !== 'undefined' &&
        google.maps?.maps3d?.Marker3DInteractiveElement &&
        marker instanceof google.maps.maps3d.Marker3DInteractiveElement
      ) {
        setMarkerAnchor(marker);
      } else {
        setMarkerAnchor(null);
      }
    },
    []
  );

  // Query discrete ground elevation via ElevationService
  const fetchPointElevation = useCallback(
    async (
      lat: number,
      lng: number,
      target: 'site' | 'clicked',
      label?: string
    ) => {
      if (!elevationLibrary) return;
      const key = `${target}:${lat.toFixed(5)},${lng.toFixed(5)}`;
      if (target === 'site' && lastElevationPointKeyRef.current === key) return;

      try {
        const elevator = new elevationLibrary.ElevationService();
        const { results } = await elevator.getElevationForLocations({
          locations: [{ lat, lng }],
        });
        if (target === 'site') {
          lastElevationPointKeyRef.current = key;
        }
        const first = results?.[0];
        if (first) {
          const point: ElevationPoint = {
            lat,
            lng,
            elevation: first.elevation,
            resolution: first.resolution,
            label,
          };
          if (target === 'site') {
            setSiteElevation(point);
          } else {
            setClickedElevation(point);
          }
        }
      } catch (err) {
        if (target === 'site') {
          lastElevationPointKeyRef.current = key;
        }
        notifyIfQuotaError(err);
      }
    },
    [elevationLibrary]
  );

  // Query 32-sample terrain cross-section through the current camera center
  const fetchTerrainProfile = useCallback(async () => {
    if (!elevationLibrary) {
      setProfileError('خدمة التضاريس قيد التحميل...');
      return;
    }

    const centerLat = cameraRef.current.lat;
    const centerLng = cameraRef.current.lng;
    // Span ~1.6 km West-to-East across the active compound & desert surroundings
    const halfSpanDegLng = 0.008;
    const start = { lat: centerLat, lng: centerLng - halfSpanDegLng };
    const end = { lat: centerLat, lng: centerLng + halfSpanDegLng };

    setIsLoadingProfile(true);
    setProfileError(null);

    try {
      const elevator = new elevationLibrary.ElevationService();
      const { results } = await elevator.getElevationAlongPath({
        path: [start, end],
        samples: 32,
      });

      if (!results || results.length === 0) {
        setProfileError('لا تتوفر بيانات ارتفاع لهذه المنطقة.');
        return;
      }

      let minElev = Infinity;
      let maxElev = -Infinity;
      const samples = results
        .filter((item): item is google.maps.ElevationResult & { location: google.maps.LatLng } => item.location != null)
        .map((item) => {
          const lat = item.location.lat();
          const lng = item.location.lng();
          if (item.elevation < minElev) minElev = item.elevation;
          if (item.elevation > maxElev) maxElev = item.elevation;
          return {
            lat,
            lng,
            elevation: item.elevation,
            distanceMeters: distanceMetersBetween(start.lat, start.lng, lat, lng),
          };
        });

      setElevationProfile({
        samples,
        minElevation: minElev,
        maxElevation: maxElev,
        axisLabel: 'مقطع عرضي (غرب ← شرق، 1.6 كم)',
      });
    } catch (err) {
      const isQuota = notifyIfQuotaError(err);
      setProfileError(
        isQuota
          ? 'تم الوصول إلى الحد الأقصى لطلبات Google Maps Platform.'
          : 'تعذر قراءة مقطع التضاريس حالياً.'
      );
    } finally {
      setIsLoadingProfile(false);
    }
  }, [elevationLibrary]);

  // Fly camera smoothly to a specific lat/lng with preset framing
  const flyToCoordinates = useCallback(
    (
      lat: number,
      lng: number,
      preset: Exclude<CameraPresetId, 'orbit'> = 'perspective',
      durationMillis = 2200
    ) => {
      const ref = map3dRef.current;
      if (!ref) return;

      ref.stopCameraAnimation();
      setIsOrbiting(false);
      setActivePreset(preset);

      const presetConfigs: Record<
        Exclude<CameraPresetId, 'orbit'>,
        { range: number; tilt: number; heading: number }
      > = {
        topdown: { range: 1350, tilt: 0, heading: 0 },
        perspective: { range: 1050, tilt: 58, heading: 20 },
        low_aerial: { range: 460, tilt: 72, heading: 320 },
      };

      const cfg = presetConfigs[preset];
      ref.flyCameraTo({
        endCamera: {
          center: { lat, lng, altitude: 0 },
          range: cfg.range,
          tilt: cfg.tilt,
          heading: cfg.heading,
          roll: 0,
        },
        durationMillis,
      });
    },
    []
  );

  // Auto-resolve "University of East Capital Cairo Egypt" via Places API (New) once library is loaded
  useEffect(() => {
    if (!placesLibrary) return;

    const requestKey = `initial:${PRIMARY_SEARCH_QUERY}`;
    if (initialSearchFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let activePromise: ReturnType<typeof google.maps.places.Place.searchByText>;

    if (initialSearchInFlightRef.current?.key === requestKey) {
      activePromise = initialSearchInFlightRef.current.promise;
    } else {
      const request = {
        textQuery: PRIMARY_SEARCH_QUERY,
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
        locationBias: {
          lat: INITIAL_EAST_CAIRO_CENTER.lat,
          lng: INITIAL_EAST_CAIRO_CENTER.lng,
        },
        region: 'eg',
        maxResultCount: 5,
        internalUsageAttributionIds: GMP_ATTRIBUTION_IDS,
      } as google.maps.places.SearchByTextRequest;

      activePromise = placesLibrary.Place.searchByText(request);
      initialSearchInFlightRef.current = {
        key: requestKey,
        promise: activePromise,
      };
    }

    setIsSearching(true);
    activePromise
      .then(({ places }) => {
        if (cancelled) return;
        if (initialSearchInFlightRef.current?.key === requestKey) {
          initialSearchInFlightRef.current = null;
        }
        initialSearchFetchedKeyRef.current = requestKey;

        const mapped: ResolvedPlace[] = (places ?? [])
          .filter((p) => p.location != null)
          .map((p) => ({
            id: p.id,
            displayName: p.displayName ?? PRIMARY_SEARCH_QUERY,
            formattedAddress: p.formattedAddress ?? 'القاهرة، مصر',
            location: {
              lat: p.location!.lat(),
              lng: p.location!.lng(),
            },
          }));

        setSearchResults(mapped);
        if (mapped.length > 0) {
          const best = mapped[0];
          setActivePlace(best);
          setPrimaryPlace(best);
          flyToCoordinates(best.location.lat, best.location.lng, 'perspective', 2400);
          void fetchPointElevation(
            best.location.lat,
            best.location.lng,
            'site',
            best.displayName
          );
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (initialSearchInFlightRef.current?.key === requestKey) {
          initialSearchInFlightRef.current = null;
        }
        // Latch key so failed/rate-limited requests NEVER auto-retry
        initialSearchFetchedKeyRef.current = requestKey;
        notifyIfQuotaError(err);
      })
      .finally(() => {
        if (!cancelled) {
          setIsSearching(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [placesLibrary, flyToCoordinates, fetchPointElevation]);

  // Fetch initial site elevation once elevation library becomes available if activePlace is already resolved
  const activeLat = activePlace?.location.lat ?? null;
  const activeLng = activePlace?.location.lng ?? null;
  const activeName = activePlace?.displayName ?? '';

  useEffect(() => {
    if (!elevationLibrary || activeLat === null || activeLng === null) return;
    void fetchPointElevation(activeLat, activeLng, 'site', activeName);
  }, [elevationLibrary, activeLat, activeLng, activeName, fetchPointElevation]);

  // Manual Place.searchByText handler (user-triggered)
  const handleManualSearch = useCallback(
    async (query: string) => {
      if (!placesLibrary) {
        setSearchError('مكتبة البحث قيد التحميل، حاول بعد لحظة.');
        return;
      }

      setIsSearching(true);
      setSearchError(null);

      try {
        const request = {
          textQuery: query,
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
          locationBias: {
            lat: cameraRef.current.lat,
            lng: cameraRef.current.lng,
          },
          region: 'eg',
          maxResultCount: 6,
          internalUsageAttributionIds: GMP_ATTRIBUTION_IDS,
        } as google.maps.places.SearchByTextRequest;

        const { places } = await placesLibrary.Place.searchByText(request);
        const mapped: ResolvedPlace[] = (places ?? [])
          .filter((p) => p.location != null)
          .map((p) => ({
            id: p.id,
            displayName: p.displayName ?? query,
            formattedAddress: p.formattedAddress ?? 'القاهرة، مصر',
            location: {
              lat: p.location!.lat(),
              lng: p.location!.lng(),
            },
          }));

        setSearchResults(mapped);
        if (mapped.length === 0) {
          setSearchError('لم يتم العثور على نتائج مطابقة في خرائط جوجل.');
          return;
        }

        const first = mapped[0];
        setActivePlace(first);
        setOpenPopover(false);
        flyToCoordinates(first.location.lat, first.location.lng, 'perspective', 2000);
        void fetchPointElevation(
          first.location.lat,
          first.location.lng,
          'site',
          first.displayName
        );
      } catch (err) {
        const isQuota = notifyIfQuotaError(err);
        setSearchError(
          isQuota
            ? 'تم الوصول إلى الحد الأقصى لطلبات Google Maps Platform.'
            : 'تعذر البحث حالياً. تحقق من الاتصال أو جرّب عبارة أخرى.'
        );
      } finally {
        setIsSearching(false);
      }
    },
    [placesLibrary, flyToCoordinates, fetchPointElevation]
  );

  const handleSelectPlace = useCallback(
    (place: ResolvedPlace) => {
      setActivePlace(place);
      setOpenPopover(false);
      flyToCoordinates(place.location.lat, place.location.lng, 'perspective', 1800);
      void fetchPointElevation(
        place.location.lat,
        place.location.lng,
        'site',
        place.displayName
      );
    },
    [flyToCoordinates, fetchPointElevation]
  );

  // Sync camera telemetry on movement without causing controlled-prop loops
  const handleCameraChanged = useCallback((ev: Map3DCameraChangedEvent) => {
    const detail = ev.detail;
    const next: CameraSnapshot = {
      lat: detail.center?.lat ?? cameraRef.current.lat,
      lng: detail.center?.lng ?? cameraRef.current.lng,
      altitude: detail.center?.altitude ?? cameraRef.current.altitude,
      range: detail.range ?? cameraRef.current.range,
      tilt: detail.tilt ?? cameraRef.current.tilt,
      heading: detail.heading ?? cameraRef.current.heading,
      roll: detail.roll ?? cameraRef.current.roll,
    };
    cameraRef.current = next;
    setCamera(next);
  }, []);

  // Clicking on the 3D terrain stops any orbital animation and measures real ground elevation
  const handleMapClick = useCallback(
    (ev: Map3DClickEvent) => {
      if (isOrbiting) {
        map3dRef.current?.stopCameraAnimation();
        setIsOrbiting(false);
      }
      const pos = ev.detail.position;
      if (pos) {
        void fetchPointElevation(pos.lat, pos.lng, 'clicked', 'نقطة قياس على التضاريس');
      }
    },
    [isOrbiting, fetchPointElevation]
  );

  // Preset camera flight handler
  const handleSelectPreset = useCallback(
    (preset: CameraPresetId) => {
      const ref = map3dRef.current;
      if (!ref) return;

      const targetLat = activePlace?.location.lat ?? cameraRef.current.lat;
      const targetLng = activePlace?.location.lng ?? cameraRef.current.lng;

      if (preset === 'orbit') {
        ref.stopCameraAnimation();
        setActivePreset('orbit');
        setIsOrbiting(true);
        ref.flyCameraAround({
          camera: {
            center: { lat: targetLat, lng: targetLng, altitude: 0 },
            range: Math.min(Math.max(cameraRef.current.range, 650), 1400),
            tilt: 62,
            heading: cameraRef.current.heading,
            roll: 0,
          },
          durationMillis: 36000,
          repeatCount: 2,
        });
        return;
      }

      flyToCoordinates(targetLat, targetLng, preset, 1600);
    },
    [activePlace, flyToCoordinates]
  );

  const handleStopOrbit = useCallback(() => {
    map3dRef.current?.stopCameraAnimation();
    setIsOrbiting(false);
  }, []);

  // Direct imperative slider updates on Map3DElement (smooth 60fps response)
  const handleSliderChange = useCallback(
    (prop: 'tilt' | 'heading' | 'range', value: number) => {
      const el = map3dRef.current?.map3d;
      if (!el) return;
      if (isOrbiting) {
        map3dRef.current?.stopCameraAnimation();
        setIsOrbiting(false);
      }
      setActivePreset(null);
      if (prop === 'tilt') {
        el.tilt = value;
      } else if (prop === 'heading') {
        el.heading = value;
      } else if (prop === 'range') {
        el.range = value;
      }
    },
    [isOrbiting]
  );

  const handleZoomStep = useCallback((direction: 'in' | 'out') => {
    const ref = map3dRef.current;
    if (!ref) return;
    ref.stopCameraAnimation();
    setIsOrbiting(false);
    const current = cameraRef.current;
    const nextRange =
      direction === 'in'
        ? Math.max(150, current.range * 0.68)
        : Math.min(8000, current.range * 1.45);

    ref.flyCameraTo({
      endCamera: {
        center: {
          lat: current.lat,
          lng: current.lng,
          altitude: current.altitude,
        },
        range: nextRange,
        tilt: current.tilt,
        heading: current.heading,
        roll: 0,
      },
      durationMillis: 500,
    });
  }, []);

  const handleResetNorth = useCallback(() => {
    const ref = map3dRef.current;
    if (!ref) return;
    ref.stopCameraAnimation();
    setIsOrbiting(false);
    const current = cameraRef.current;
    ref.flyCameraTo({
      endCamera: {
        center: {
          lat: current.lat,
          lng: current.lng,
          altitude: current.altitude,
        },
        range: current.range,
        tilt: current.tilt,
        heading: 0,
        roll: 0,
      },
      durationMillis: 700,
    });
  }, []);

  const handleResetPrimaryLocation = useCallback(() => {
    const target = primaryPlace ?? activePlace;
    if (target) {
      setActivePlace(target);
      flyToCoordinates(target.location.lat, target.location.lng, 'perspective', 1600);
    } else {
      flyToCoordinates(
        INITIAL_EAST_CAIRO_CENTER.lat,
        INITIAL_EAST_CAIRO_CENTER.lng,
        'perspective',
        1600
      );
    }
  }, [primaryPlace, activePlace, flyToCoordinates]);

  const handleToggleTerrain = useCallback(() => {
    setIsTerrainOpen((prev) => {
      const next = !prev;
      if (next && !elevationProfile) {
        void fetchTerrainProfile();
      }
      return next;
    });
  }, [elevationProfile, fetchTerrainProfile]);

  const handleCycleReferenceMode = useCallback(() => {
    setReferenceMode((prev) => {
      if (prev === 'off') return 'pip';
      if (prev === 'pip') return 'overlay';
      return 'off';
    });
  }, []);

  const handleAlignTopDown = useCallback(() => {
    const targetLat = activePlace?.location.lat ?? cameraRef.current.lat;
    const targetLng = activePlace?.location.lng ?? cameraRef.current.lng;
    setMapMode('SATELLITE');
    flyToCoordinates(targetLat, targetLng, 'topdown', 1200);
  }, [activePlace, flyToCoordinates]);

  const resolvedMapMode =
    mapMode === 'HYBRID'
      ? MapMode.HYBRID
      : mapMode === 'ROADMAP'
        ? MapMode.ROADMAP
        : MapMode.SATELLITE;

  return (
    <div className="relative w-full h-full bg-zinc-950 overflow-hidden">
      {/* Full-Viewport Google Maps Platform Photorealistic 3D Map */}
      <Map3D
        ref={map3dRef}
        id="east-capital-3d-map"
        internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
        mode={resolvedMapMode}
        gestureHandling={GestureHandling.GREEDY}
        defaultUIHidden
        defaultCenter={INITIAL_EAST_CAIRO_CENTER}
        defaultRange={INITIAL_CAMERA.range}
        defaultTilt={INITIAL_CAMERA.tilt}
        defaultHeading={INITIAL_CAMERA.heading}
        defaultRoll={0}
        onCameraChanged={handleCameraChanged}
        onClick={handleMapClick}
        onAnimationEnd={() => setIsOrbiting(false)}
        style={{ width: '100%', height: '100%' }}
      >
        {/* Active Place 3D Pin */}
        {activePlace && (
          <>
            <Marker3D
              ref={handleMarkerRef}
              position={{
                lat: activePlace.location.lat,
                lng: activePlace.location.lng,
                altitude: 35,
              }}
              altitudeMode={AltitudeMode.RELATIVE_TO_GROUND}
              extruded
              title={activePlace.displayName}
              onClick={() => setOpenPopover((prev) => !prev)}
            >
              <Pin
                background="#e5b869"
                borderColor="#78350f"
                glyphColor="#18181b"
                scale={1.15}
              />
            </Marker3D>

            {openPopover && markerAnchor && (
              <Popover
                open
                anchor={markerAnchor}
                onClose={() => setOpenPopover(false)}
              >
                <div
                  className="p-2 text-zinc-900 max-w-[230px] text-right"
                  dir="rtl"
                >
                  <div className="text-sm font-bold leading-snug">
                    {activePlace.displayName}
                  </div>
                  <div className="text-xs text-zinc-600 mt-1">
                    {activePlace.formattedAddress}
                  </div>
                  {siteElevation && (
                    <div
                      className="text-xs font-mono-tabular text-amber-800 mt-1.5"
                      dir="ltr"
                    >
                      Elevation: {siteElevation.elevation.toFixed(1)} m
                    </div>
                  )}
                </div>
              </Popover>
            )}
          </>
        )}

        {/* Clicked Terrain Survey 3D Marker */}
        {clickedElevation && (
          <Marker3D
            position={{
              lat: clickedElevation.lat,
              lng: clickedElevation.lng,
              altitude: 22,
            }}
            altitudeMode={AltitudeMode.RELATIVE_TO_GROUND}
            extruded
            label={`${clickedElevation.elevation.toFixed(1)} m`}
          >
            <Pin
              background="#18181b"
              borderColor="#e5b869"
              glyphColor="#e5b869"
              scale={0.9}
            />
          </Marker3D>
        )}
      </Map3D>

      {/* Reference Image Comparison (PiP or Translucent Alignment Overlay) */}
      <ReferenceCompareOverlay
        mode={referenceMode}
        opacity={referenceOpacity}
        onModeChange={setReferenceMode}
        onOpacityChange={setReferenceOpacity}
        onAlignTopDown={handleAlignTopDown}
      />

      {/* Elevation / Terrain Cross-Section Floating Panel */}
      <div className="pointer-events-none fixed bottom-20 left-3 sm:left-16 z-30">
        <TerrainProfilePanel
          isOpen={isTerrainOpen}
          isLoading={isLoadingProfile}
          error={profileError}
          profile={elevationProfile}
          clickedPoint={clickedElevation ?? siteElevation}
          onRefreshProfile={() => void fetchTerrainProfile()}
          onClose={() => setIsTerrainOpen(false)}
        />
      </div>

      {/* Interactive Studio HUD Controls */}
      <CameraControlDock
        mapMode={mapMode}
        onMapModeChange={setMapMode}
        activePreset={activePreset}
        isOrbiting={isOrbiting}
        onSelectPreset={handleSelectPreset}
        onStopOrbit={handleStopOrbit}
        camera={camera}
        onSliderChange={handleSliderChange}
        onZoomStep={handleZoomStep}
        onResetNorth={handleResetNorth}
        onResetPrimaryLocation={handleResetPrimaryLocation}
        isStudioOpen={isStudioOpen}
        onToggleStudio={() => setIsStudioOpen((v) => !v)}
        isTerrainOpen={isTerrainOpen}
        onToggleTerrain={handleToggleTerrain}
        referenceMode={referenceMode}
        onCycleReferenceMode={handleCycleReferenceMode}
        activePlace={activePlace}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onSubmitSearch={(q) => void handleManualSearch(q)}
        isSearching={isSearching}
        searchError={searchError}
        searchResults={searchResults}
        onSelectPlace={handleSelectPlace}
        quickQueries={QUICK_LOCATION_QUERIES}
        siteElevation={siteElevation}
        clickedElevation={clickedElevation}
      />
    </div>
  );
};
