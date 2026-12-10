export type MapViewMode = 'SATELLITE' | 'HYBRID' | 'ROADMAP';

export interface CameraSnapshot {
  lat: number;
  lng: number;
  altitude: number;
  range: number;
  tilt: number;
  heading: number;
  roll: number;
}

export interface ResolvedPlace {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: {
    lat: number;
    lng: number;
  };
}

export interface ElevationPoint {
  lat: number;
  lng: number;
  elevation: number;
  resolution?: number;
  label?: string;
}

export interface ElevationProfileData {
  samples: Array<{
    lat: number;
    lng: number;
    elevation: number;
    distanceMeters: number;
  }>;
  minElevation: number;
  maxElevation: number;
  axisLabel: string;
}

export type CameraPresetId = 'topdown' | 'perspective' | 'low_aerial' | 'orbit';

export type ReferenceCompareMode = 'off' | 'pip' | 'overlay';

export interface QuickLocationQuery {
  id: string;
  labelAr: string;
  subtitleAr: string;
  query: string;
}
