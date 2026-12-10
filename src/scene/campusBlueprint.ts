export interface UVPoint {
  u: number;
  v: number;
}

export type BuildingStyle =
  | 'monumental_palace'
  | 'spine_gallery'
  | 'academic_pavilion'
  | 'rotunda_dome'
  | 'east_gatehouse'
  | 'courtyard_faculty'
  | 'blue_roof_hall'
  | 'engineering_hall'
  | 'service_block'
  | 'solar_array'
  | 'garden_fountain';

export interface BuildingPartRect {
  u1: number;
  v1: number;
  u2: number;
  v2: number;
  height: number; // Base height in Three.js units (1 unit ≈ 1.4 meters)
  baseY?: number;
  hasCourtyard?: boolean;
  courtyardInset?: number; // 0..0.4
  roofType?: 'parapet' | 'pitched_blue' | 'skylight_ribs' | 'dome' | 'arch_bridge' | 'flat_terrace';
  floors?: number;
}

export interface CampusBuildingSpec {
  id: string;
  nameAr: string;
  nameEn: string;
  zoneAr: string;
  style: BuildingStyle;
  floors: number;
  estimatedHeightMeters: number;
  footprintAreaSqm: number;
  parts: BuildingPartRect[];
  // Optional circular centerpiece (e.g. rotunda or garden fountain)
  circle?: {
    u: number;
    v: number;
    radiusU: number;
    height: number;
  };
}

export interface TreeClusterSpec {
  id: string;
  type: 'line' | 'ring' | 'rect';
  points?: UVPoint[];
  center?: UVPoint;
  radiusU?: number;
  radiusV?: number;
  rect?: { u1: number; v1: number; u2: number; v2: number };
  count: number;
  scaleMin: number;
  scaleMax: number;
}

/**
 * Exact dimensions & aspect ratio of public/assets/aistudio/Screenshot_20261119_112731_37e65c04.jpg
 * (1080 x 2400 -> 0.45 aspect ratio).
 * Mapping 1 full image width -> 108 units, 1 full image height -> 240 units preserves exact pixel aspect ratio (108 / 240 = 0.45).
 */
export const CAMPUS_IMAGE_PATH =
  '/assets/aistudio/Screenshot_20261119_112731_37e65c04.jpg';

export const WORLD_IMG_WIDTH = 108;
export const WORLD_IMG_HEIGHT = 240;
export const CAMPUS_CENTER_U = 0.605;
export const CAMPUS_CENTER_V = 0.498;

export function uToX(u: number): number {
  return (u - CAMPUS_CENTER_U) * WORLD_IMG_WIDTH;
}

export function vToZ(v: number): number {
  return (v - CAMPUS_CENTER_V) * WORLD_IMG_HEIGHT;
}

export function worldToTextureUV(x: number, z: number): { u: number; v: number } {
  const u = x / WORLD_IMG_WIDTH + CAMPUS_CENTER_U;
  const imgV = z / WORLD_IMG_HEIGHT + CAMPUS_CENTER_V;
  // Three.js Texture flipY=true puts v=1 at top of image (imgV=0)
  return { u, v: 1 - imgV };
}

/**
 * Exact 9-vertex perimeter boundary polygon of the university compound cropped strictly
 * along its outer perimeter walls, diagonal NE chamfer, dark-green tree borders,
 * and protruding Grand East Gatehouse. Everything outside is completely cut out.
 */
export const CAMPUS_BOUNDARY_POLYGON_UV: UVPoint[] = [
  { u: 0.278, v: 0.208 }, // North-West corner (above ornate arabesque garden)
  { u: 0.758, v: 0.208 }, // North-East corner before diagonal chamfer
  { u: 0.912, v: 0.314 }, // Bottom of diagonal NE chamfer
  { u: 0.916, v: 0.466 }, // North flank of East Gatehouse
  { u: 0.976, v: 0.466 }, // Outer NE corner of East Gatehouse
  { u: 0.976, v: 0.519 }, // Outer SE corner of East Gatehouse
  { u: 0.918, v: 0.519 }, // South flank of East Gatehouse
  { u: 0.922, v: 0.774 }, // South-East perimeter corner
  { u: 0.298, v: 0.786 }, // South-West perimeter corner
];

/**
 * Complete catalog of EVERY building inside the cropped university boundaries,
 * aligned directly to its exact (u, v) pixel footprint on the satellite image.
 */
export const CAMPUS_BUILDINGS: CampusBuildingSpec[] = [
  // 1. CENTRAL MONUMENTAL MAIN HALL / UNIVERSITY PRESIDENCY
  {
    id: 'central-main-hall',
    nameAr: 'المبنى الرئيسي المركزي للجامعة',
    nameEn: 'Central Main Hall & Presidency',
    zoneAr: 'المحور المركزي',
    style: 'monumental_palace',
    floors: 4,
    estimatedHeightMeters: 22,
    footprintAreaSqm: 9800,
    parts: [
      // Elevated grand stone plinth under entire central complex
      { u1: 0.530, v1: 0.456, u2: 0.684, v2: 0.532, height: 0.7, baseY: 0, roofType: 'flat_terrace' },
      // Main palatial west-facing central wing (North & South arms + center body)
      { u1: 0.536, v1: 0.462, u2: 0.576, v2: 0.484, height: 4.8, baseY: 0.7, roofType: 'parapet', floors: 3 },
      { u1: 0.536, v1: 0.502, u2: 0.576, v2: 0.525, height: 4.8, baseY: 0.7, roofType: 'parapet', floors: 3 },
      // Tall ceremonial core hall
      { u1: 0.562, v1: 0.466, u2: 0.626, v2: 0.520, height: 6.4, baseY: 0.7, roofType: 'dome', floors: 4 },
      // Upper stepped penthouse / lantern crown
      { u1: 0.578, v1: 0.478, u2: 0.614, v2: 0.508, height: 2.0, baseY: 7.1, roofType: 'parapet' },
      // Southern ceremonial reception terrace block
      { u1: 0.644, v1: 0.505, u2: 0.684, v2: 0.532, height: 2.4, baseY: 0.7, roofType: 'flat_terrace', floors: 1 },
    ],
  },

  // 2. EASTERN CIRCULAR ROTUNDA PAVILION (On Grand Entrance Axis)
  {
    id: 'central-rotunda',
    nameAr: 'القبة والروتوندا الاحتفالية الشرقية',
    nameEn: 'Ceremonial East Rotunda',
    zoneAr: 'المحور المركزي',
    style: 'rotunda_dome',
    floors: 2,
    estimatedHeightMeters: 18,
    footprintAreaSqm: 1400,
    parts: [
      // Ceremonial approach bridge/steps east toward the teardrop plaza
      { u1: 0.654, v1: 0.486, u2: 0.686, v2: 0.500, height: 1.3, baseY: 0, roofType: 'flat_terrace' },
    ],
    circle: {
      u: 0.642,
      v: 0.493,
      radiusU: 0.0155,
      height: 5.4,
    },
  },

  // 3. LONG NORTH-SOUTH COLONNADE SPINE GALLERY
  {
    id: 'central-spine-gallery',
    nameAr: 'الرواق المعماري المركزي الرابط',
    nameEn: 'Grand North–South Colonnade Spine',
    zoneAr: 'المحور المركزي',
    style: 'spine_gallery',
    floors: 2,
    estimatedHeightMeters: 11,
    footprintAreaSqm: 14200,
    parts: [
      // Northern continuous spine gallery
      { u1: 0.622, v1: 0.270, u2: 0.644, v2: 0.460, height: 3.1, baseY: 0, roofType: 'parapet', floors: 2 },
      // Southern continuous spine gallery
      { u1: 0.631, v1: 0.526, u2: 0.653, v2: 0.724, height: 3.1, baseY: 0, roofType: 'parapet', floors: 2 },
    ],
  },

  // 4. NORTH PAVILION 3 (NORTHERNMOST)
  {
    id: 'north-pavilion-3',
    nameAr: 'مبنى الكليات الشمالي 3',
    nameEn: 'North Academic Pavilion III',
    zoneAr: 'الجناح الشمالي',
    style: 'academic_pavilion',
    floors: 3,
    estimatedHeightMeters: 16,
    footprintAreaSqm: 5400,
    parts: [
      { u1: 0.578, v1: 0.282, u2: 0.624, v2: 0.306, height: 3.8, baseY: 0, roofType: 'parapet', floors: 3 },
      { u1: 0.616, v1: 0.270, u2: 0.662, v2: 0.312, height: 4.9, baseY: 0, roofType: 'parapet', floors: 3 },
      { u1: 0.656, v1: 0.280, u2: 0.692, v2: 0.304, height: 3.9, baseY: 0, roofType: 'parapet', floors: 3 },
    ],
  },

  // 5. NORTH PAVILION 2 (MIDDLE NORTH)
  {
    id: 'north-pavilion-2',
    nameAr: 'مبنى الكليات الشمالي 2',
    nameEn: 'North Academic Pavilion II',
    zoneAr: 'الجناح الشمالي',
    style: 'academic_pavilion',
    floors: 3,
    estimatedHeightMeters: 16,
    footprintAreaSqm: 5800,
    parts: [
      { u1: 0.578, v1: 0.350, u2: 0.624, v2: 0.376, height: 3.9, baseY: 0, roofType: 'parapet', floors: 3 },
      { u1: 0.618, v1: 0.340, u2: 0.664, v2: 0.382, height: 5.0, baseY: 0, roofType: 'parapet', floors: 3 },
      { u1: 0.658, v1: 0.348, u2: 0.698, v2: 0.374, height: 4.0, baseY: 0, roofType: 'parapet', floors: 3 },
    ],
  },

  // 6. NORTH PAVILION 1 (INNER NORTH)
  {
    id: 'north-pavilion-1',
    nameAr: 'مبنى الكليات الشمالي 1',
    nameEn: 'North Academic Pavilion I',
    zoneAr: 'الجناح الشمالي',
    style: 'academic_pavilion',
    floors: 3,
    estimatedHeightMeters: 16,
    footprintAreaSqm: 5900,
    parts: [
      { u1: 0.584, v1: 0.416, u2: 0.626, v2: 0.440, height: 3.9, baseY: 0, roofType: 'parapet', floors: 3 },
      { u1: 0.620, v1: 0.408, u2: 0.666, v2: 0.446, height: 5.0, baseY: 0, roofType: 'parapet', floors: 3 },
      { u1: 0.660, v1: 0.416, u2: 0.710, v2: 0.440, height: 4.0, baseY: 0, roofType: 'parapet', floors: 3 },
    ],
  },

  // 7. SOUTH PAVILION 1 (INNER SOUTH)
  {
    id: 'south-pavilion-1',
    nameAr: 'مبنى الكليات الجنوبي 1',
    nameEn: 'South Academic Pavilion I',
    zoneAr: 'الجناح الجنوبي',
    style: 'academic_pavilion',
    floors: 3,
    estimatedHeightMeters: 16,
    footprintAreaSqm: 5800,
    parts: [
      { u1: 0.606, v1: 0.558, u2: 0.636, v2: 0.580, height: 3.7, baseY: 0, roofType: 'parapet', floors: 3 },
      { u1: 0.628, v1: 0.550, u2: 0.674, v2: 0.588, height: 5.0, baseY: 0, roofType: 'parapet', floors: 3 },
      { u1: 0.668, v1: 0.556, u2: 0.718, v2: 0.582, height: 4.0, baseY: 0, roofType: 'parapet', floors: 3 },
    ],
  },

  // 8. SOUTH PAVILION 2 (MIDDLE SOUTH)
  {
    id: 'south-pavilion-2',
    nameAr: 'مبنى الكليات الجنوبي 2',
    nameEn: 'South Academic Pavilion II',
    zoneAr: 'الجناح الجنوبي',
    style: 'academic_pavilion',
    floors: 3,
    estimatedHeightMeters: 16,
    footprintAreaSqm: 5700,
    parts: [
      { u1: 0.606, v1: 0.626, u2: 0.636, v2: 0.648, height: 3.7, baseY: 0, roofType: 'parapet', floors: 3 },
      { u1: 0.630, v1: 0.618, u2: 0.676, v2: 0.656, height: 5.0, baseY: 0, roofType: 'parapet', floors: 3 },
      { u1: 0.672, v1: 0.626, u2: 0.720, v2: 0.650, height: 4.0, baseY: 0, roofType: 'parapet', floors: 3 },
    ],
  },

  // 9. SOUTH PAVILION 3 (SOUTHERNMOST)
  {
    id: 'south-pavilion-3',
    nameAr: 'مبنى الكليات الجنوبي 3',
    nameEn: 'South Academic Pavilion III',
    zoneAr: 'الجناح الجنوبي',
    style: 'academic_pavilion',
    floors: 3,
    estimatedHeightMeters: 16,
    footprintAreaSqm: 6100,
    parts: [
      { u1: 0.632, v1: 0.690, u2: 0.678, v2: 0.726, height: 5.0, baseY: 0, roofType: 'parapet', floors: 3 },
      { u1: 0.674, v1: 0.696, u2: 0.722, v2: 0.722, height: 4.0, baseY: 0, roofType: 'parapet', floors: 3 },
      // Southern arrival gate arcade / terminal wing
      { u1: 0.562, v1: 0.716, u2: 0.634, v2: 0.728, height: 3.2, baseY: 0, roofType: 'parapet', floors: 2 },
    ],
  },

  // 10. GRAND EAST CEREMONIAL GATEHOUSE
  {
    id: 'east-gatehouse',
    nameAr: 'البوابة الشرقية الرئيسية',
    nameEn: 'Grand East Ceremonial Gatehouse',
    zoneAr: 'المدخل والحدائق الشرقية',
    style: 'east_gatehouse',
    floors: 2,
    estimatedHeightMeters: 15,
    footprintAreaSqm: 1950,
    parts: [
      // North monumental pylon tower
      { u1: 0.924, v1: 0.474, u2: 0.964, v2: 0.486, height: 4.8, baseY: 0, roofType: 'parapet', floors: 2 },
      // South monumental pylon tower
      { u1: 0.924, v1: 0.500, u2: 0.964, v2: 0.512, height: 4.8, baseY: 0, roofType: 'parapet', floors: 2 },
      // Elevated central ceremonial arch / skybridge over entrance avenue
      { u1: 0.930, v1: 0.484, u2: 0.958, v2: 0.502, height: 1.9, baseY: 2.9, roofType: 'arch_bridge' },
    ],
  },

  // 11. SOLAR PHOTOVOLTAIC STATION & SUBSTATION
  {
    id: 'solar-station',
    nameAr: 'محطة الطاقة الشمسية والمحولات',
    nameEn: 'Solar Photovoltaic Array & Substation',
    zoneAr: 'القطاع الغربي',
    style: 'solar_array',
    floors: 1,
    estimatedHeightMeters: 5,
    footprintAreaSqm: 3200,
    parts: [
      // Solar array footprint (built as angled metallic PV rows)
      { u1: 0.422, v1: 0.458, u2: 0.468, v2: 0.502, height: 1.1, baseY: 0 },
      // Technical utility substation directly south of the solar array
      { u1: 0.424, v1: 0.505, u2: 0.468, v2: 0.525, height: 2.2, baseY: 0, roofType: 'parapet', floors: 1 },
    ],
  },

  // 12. WESTERN TWIN COURTYARD FACULTY BUILDINGS
  {
    id: 'west-courtyard-a',
    nameAr: 'مبنى المعامل والأقسام الغربية أ',
    nameEn: 'West Courtyard Faculty Block A',
    zoneAr: 'المجمع الغربي',
    style: 'courtyard_faculty',
    floors: 3,
    estimatedHeightMeters: 14,
    footprintAreaSqm: 4100,
    parts: [
      {
        u1: 0.322,
        v1: 0.550,
        u2: 0.388,
        v2: 0.588,
        height: 4.1,
        baseY: 0,
        hasCourtyard: true,
        courtyardInset: 0.24,
        roofType: 'parapet',
        floors: 3,
      },
      // Small southern annex
      { u1: 0.324, v1: 0.592, u2: 0.362, v2: 0.616, height: 2.8, baseY: 0, roofType: 'parapet', floors: 2 },
    ],
  },
  {
    id: 'west-courtyard-b',
    nameAr: 'مبنى المعامل والأقسام الغربية ب',
    nameEn: 'West Courtyard Faculty Block B',
    zoneAr: 'المجمع الغربي',
    style: 'courtyard_faculty',
    floors: 3,
    estimatedHeightMeters: 14,
    footprintAreaSqm: 4300,
    parts: [
      {
        u1: 0.394,
        v1: 0.550,
        u2: 0.458,
        v2: 0.588,
        height: 4.1,
        baseY: 0,
        hasCourtyard: true,
        courtyardInset: 0.24,
        roofType: 'parapet',
        floors: 3,
      },
      // Eastern linear wing next to Block B
      { u1: 0.466, v1: 0.546, u2: 0.496, v2: 0.592, height: 3.6, baseY: 0, roofType: 'parapet', floors: 3 },
    ],
  },

  // 13. DISTINCTIVE BLUE-ROOFED HALL
  {
    id: 'blue-roof-hall',
    nameAr: 'قاعة الأنشطة والرياضة (السقف الأزرق)',
    nameEn: 'Blue-Roofed Sports & Activity Hall',
    zoneAr: 'المجمع الغربي',
    style: 'blue_roof_hall',
    floors: 2,
    estimatedHeightMeters: 12,
    footprintAreaSqm: 2650,
    parts: [
      {
        u1: 0.396,
        v1: 0.596,
        u2: 0.486,
        v2: 0.612,
        height: 3.3,
        baseY: 0,
        roofType: 'pitched_blue',
        floors: 2,
      },
    ],
  },

  // 14. ENGINEERING & AUDITORIUM MEGA-HALL COMPLEX
  {
    id: 'engineering-mega-hall',
    nameAr: 'مجمع المدرجات والورش الهندسية الكبرى',
    nameEn: 'Engineering & Auditorium Mega-Hall',
    zoneAr: 'المجمع الغربي',
    style: 'engineering_hall',
    floors: 3,
    estimatedHeightMeters: 18,
    footprintAreaSqm: 12400,
    parts: [
      // Western ribbed skylight bay hall
      {
        u1: 0.324,
        v1: 0.622,
        u2: 0.424,
        v2: 0.682,
        height: 4.3,
        baseY: 0,
        roofType: 'skylight_ribs',
        floors: 2,
      },
      // Eastern taller main auditorium block
      {
        u1: 0.426,
        v1: 0.624,
        u2: 0.484,
        v2: 0.682,
        height: 5.4,
        baseY: 0,
        roofType: 'parapet',
        floors: 3,
      },
    ],
  },

  // 15. SOUTH-WEST ADMINISTRATIVE & RESIDENCE COMPLEX
  {
    id: 'sw-admin-complex',
    nameAr: 'المجمع الإداري والسكني الجنوبي الغربي',
    nameEn: 'South-West Administration & Operations Complex',
    zoneAr: 'القطاع الجنوبي الغربي',
    style: 'service_block',
    floors: 3,
    estimatedHeightMeters: 15,
    footprintAreaSqm: 9600,
    parts: [
      // Square courtyard block below mega-hall
      {
        u1: 0.336,
        v1: 0.690,
        u2: 0.402,
        v2: 0.728,
        height: 3.9,
        baseY: 0,
        hasCourtyard: true,
        courtyardInset: 0.26,
        roofType: 'parapet',
        floors: 3,
      },
      // South-West horizontal corner wing
      { u1: 0.336, v1: 0.742, u2: 0.424, v2: 0.772, height: 3.0, baseY: 0, roofType: 'parapet', floors: 2 },
      // Long north-south dormitory / admin wing
      { u1: 0.432, v1: 0.712, u2: 0.466, v2: 0.772, height: 4.5, baseY: 0, roofType: 'parapet', floors: 3 },
      // Parallel eastern service wing
      { u1: 0.472, v1: 0.706, u2: 0.502, v2: 0.768, height: 3.8, baseY: 0, roofType: 'parapet', floors: 3 },
    ],
  },

  // 16. ORNATE NORTH-WEST ARABESQUE GARDEN FOUNTAIN & WALLS
  {
    id: 'nw-arabesque-garden',
    nameAr: 'الحديقة الهندسية الزخرفية الشمالية',
    nameEn: 'North-West Ornate Parterre Garden',
    zoneAr: 'الحدائق الشمالية',
    style: 'garden_fountain',
    floors: 1,
    estimatedHeightMeters: 4,
    footprintAreaSqm: 15800,
    parts: [
      // Low carved sandstone enclosure curb along all 4 sides leaving the ornate satellite pattern unobstructed
      { u1: 0.316, v1: 0.220, u2: 0.478, v2: 0.225, height: 0.85, baseY: 0, roofType: 'flat_terrace' },
      { u1: 0.316, v1: 0.344, u2: 0.478, v2: 0.349, height: 0.85, baseY: 0, roofType: 'flat_terrace' },
      { u1: 0.316, v1: 0.220, u2: 0.322, v2: 0.349, height: 0.85, baseY: 0, roofType: 'flat_terrace' },
      { u1: 0.472, v1: 0.220, u2: 0.478, v2: 0.349, height: 0.85, baseY: 0, roofType: 'flat_terrace' },
    ],
    circle: {
      u: 0.397,
      v: 0.284,
      radiusU: 0.011,
      height: 1.35,
    },
  },
];

/**
 * Curated 3D vegetation clusters (instanced trees) matching the dense perimeter greenbelts
 * and landscaped park zones visible in the satellite image.
 */
export const CAMPUS_TREE_CLUSTERS: TreeClusterSpec[] = [
  // Dense West Perimeter Cypress Tree Belt
  {
    id: 'west-hedge',
    type: 'line',
    points: [
      { u: 0.284, v: 0.214 },
      { u: 0.304, v: 0.782 },
    ],
    count: 95,
    scaleMin: 0.85,
    scaleMax: 1.25,
  },
  // Dense South Perimeter Cypress Tree Belt
  {
    id: 'south-hedge',
    type: 'line',
    points: [
      { u: 0.304, v: 0.782 },
      { u: 0.916, v: 0.770 },
    ],
    count: 72,
    scaleMin: 0.85,
    scaleMax: 1.25,
  },
  // North Figure-8 Park Trees (perimeter + interior groves)
  {
    id: 'north-park-ring',
    type: 'ring',
    center: { u: 0.808, v: 0.334 },
    radiusU: 0.056,
    radiusV: 0.052,
    count: 34,
    scaleMin: 0.75,
    scaleMax: 1.3,
  },
  {
    id: 'north-park-lower',
    type: 'rect',
    rect: { u1: 0.745, v1: 0.380, u2: 0.885, v2: 0.460 },
    count: 28,
    scaleMin: 0.7,
    scaleMax: 1.2,
  },
  // South Figure-8 Park Trees
  {
    id: 'south-park-ring',
    type: 'ring',
    center: { u: 0.822, v: 0.646 },
    radiusU: 0.056,
    radiusV: 0.054,
    count: 36,
    scaleMin: 0.75,
    scaleMax: 1.3,
  },
  {
    id: 'south-park-upper',
    type: 'rect',
    rect: { u1: 0.750, v1: 0.525, u2: 0.890, v2: 0.600 },
    count: 28,
    scaleMin: 0.7,
    scaleMax: 1.2,
  },
  // Northern Formal Courtyard Lawn Trees
  {
    id: 'north-quad-lawn',
    type: 'rect',
    rect: { u1: 0.515, v1: 0.222, u2: 0.610, v2: 0.278 },
    count: 18,
    scaleMin: 0.7,
    scaleMax: 1.15,
  },
  // Southern Formal Courtyard Lawn Trees
  {
    id: 'south-quad-lawn-1',
    type: 'rect',
    rect: { u1: 0.530, v1: 0.552, u2: 0.600, v2: 0.625 },
    count: 16,
    scaleMin: 0.65,
    scaleMax: 1.1,
  },
  {
    id: 'south-quad-lawn-2',
    type: 'rect',
    rect: { u1: 0.532, v1: 0.642, u2: 0.605, v2: 0.710 },
    count: 16,
    scaleMin: 0.65,
    scaleMax: 1.1,
  },
  // Mid-West Garden Buffer Beds (between Helipad and West Complex)
  {
    id: 'west-buffer-garden',
    type: 'rect',
    rect: { u1: 0.320, v1: 0.460, u2: 0.415, v2: 0.520 },
    count: 20,
    scaleMin: 0.65,
    scaleMax: 1.05,
  },
];
