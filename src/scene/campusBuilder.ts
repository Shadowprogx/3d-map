import * as THREE from 'three';
import {
  CAMPUS_BOUNDARY_POLYGON_UV,
  CAMPUS_BUILDINGS,
  CAMPUS_IMAGE_PATH,
  CAMPUS_TREE_CLUSTERS,
  uToX,
  vToZ,
  worldToTextureUV,
  type BuildingPartRect,
  type CampusBuildingSpec,
} from './campusBlueprint';
import type { CampusMaterialLibrary } from './proceduralMaterials';

export interface BuiltCampusScene {
  rootGroup: THREE.Group;
  buildingsGroup: THREE.Group;
  treesGroup: THREE.Group;
  selectableMeshes: THREE.Mesh[];
  buildingGroups: Record<string, THREE.Group>;
  setSurfaceMode: (mode: 'satellite' | 'clay') => void;
  setSelectedBuilding: (buildingId: string | null) => void;
  dispose: () => void;
}

// Deterministic PRNG for reproducible tree placement & variation
function createSeededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createCampusShape(): THREE.Shape {
  const shape = new THREE.Shape();
  CAMPUS_BOUNDARY_POLYGON_UV.forEach((pt, idx) => {
    const sx = uToX(pt.u);
    // RotateX(-PI/2) maps (sx, sy, sz) -> (sx, sz, -sy), so sy = -vToZ(v)
    const sy = -vToZ(pt.v);
    if (idx === 0) {
      shape.moveTo(sx, sy);
    } else {
      shape.lineTo(sx, sy);
    }
  });
  shape.closePath();
  return shape;
}

function createScaledFacadeMaterial(
  baseMat: THREE.MeshStandardMaterial,
  width: number,
  height: number,
  floors: number,
  disposables: { materials: THREE.Material[]; textures: THREE.Texture[] }
): THREE.MeshStandardMaterial {
  if (!baseMat.map) return baseMat;
  const clonedTex = baseMat.map.clone();
  clonedTex.needsUpdate = true;
  clonedTex.repeat.set(Math.max(1, Math.round(width / 3.4)), Math.max(0.5, floors / 4));
  disposables.textures.push(clonedTex);

  const mat = baseMat.clone();
  mat.map = clonedTex;
  disposables.materials.push(mat);
  return mat;
}

function addBoxPart(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  yBottom: number,
  z: number,
  material: THREE.Material | THREE.Material[],
  spec: CampusBuildingSpec,
  selectableMeshes: THREE.Mesh[],
  geometries: THREE.BufferGeometry[],
  castShadow = true
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  geometries.push(geo);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, yBottom + h / 2, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.userData.buildingId = spec.id;
  mesh.userData.buildingSpec = spec;
  parent.add(mesh);
  selectableMeshes.push(mesh);
  return mesh;
}

function buildRectPart(
  group: THREE.Group,
  part: BuildingPartRect,
  spec: CampusBuildingSpec,
  mats: CampusMaterialLibrary,
  selectableMeshes: THREE.Mesh[],
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  }
) {
  const x1 = uToX(part.u1);
  const x2 = uToX(part.u2);
  const z1 = vToZ(part.v1);
  const z2 = vToZ(part.v2);

  const w = Math.abs(x2 - x1);
  const d = Math.abs(z2 - z1);
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;
  const h = part.height;
  const y0 = part.baseY ?? 0;
  const floors = part.floors ?? Math.max(1, Math.round(h / 1.4));

  // Special case: Solar photovoltaic array rows
  if (spec.style === 'solar_array' && !part.roofType) {
    // Ground gravel concrete pad
    addBoxPart(
      group,
      w,
      0.16,
      d,
      cx,
      y0,
      cz,
      mats.metalFrame,
      spec,
      selectableMeshes,
      disposables.geometries,
      false
    );
    const numRows = 8;
    const rowSpacing = d / (numRows + 0.6);
    const panelDepth = rowSpacing * 0.68;
    const panelGeo = new THREE.BoxGeometry(w * 0.92, 0.08, panelDepth);
    const legGeo = new THREE.BoxGeometry(w * 0.88, 0.35, 0.1);
    disposables.geometries.push(panelGeo, legGeo);

    for (let r = 0; r < numRows; r++) {
      const rz = z1 + rowSpacing * (r + 0.8);
      const leg = new THREE.Mesh(legGeo, mats.metalFrame);
      leg.position.set(cx, y0 + 0.3, rz);
      leg.castShadow = true;
      leg.receiveShadow = true;
      leg.userData.buildingId = spec.id;
      leg.userData.buildingSpec = spec;
      group.add(leg);

      const panel = new THREE.Mesh(panelGeo, mats.solarPanel);
      panel.position.set(cx, y0 + 0.52, rz);
      panel.rotation.x = 0.36; // Angled south toward desert sun
      panel.castShadow = true;
      panel.receiveShadow = true;
      panel.userData.buildingId = spec.id;
      panel.userData.buildingSpec = spec;
      group.add(panel);
      selectableMeshes.push(panel);
    }
    return;
  }

  // Hollow courtyard architectural block (4 wings around open inner atrium)
  if (part.hasCourtyard) {
    const inset = part.courtyardInset ?? 0.25;
    const wingW = w * inset;
    const wingD = d * inset;
    const subParts: BuildingPartRect[] = [
      // North wing
      {
        u1: part.u1,
        v1: part.v1,
        u2: part.u2,
        v2: part.v1 + (part.v2 - part.v1) * inset,
        height: h,
        baseY: y0,
        roofType: 'parapet',
        floors,
      },
      // South wing
      {
        u1: part.u1,
        v1: part.v2 - (part.v2 - part.v1) * inset,
        u2: part.u2,
        v2: part.v2,
        height: h,
        baseY: y0,
        roofType: 'parapet',
        floors,
      },
      // West wing
      {
        u1: part.u1,
        v1: part.v1 + (part.v2 - part.v1) * inset,
        u2: part.u1 + (part.u2 - part.u1) * inset,
        v2: part.v2 - (part.v2 - part.v1) * inset,
        height: h,
        baseY: y0,
        roofType: 'parapet',
        floors,
      },
      // East wing
      {
        u1: part.u2 - (part.u2 - part.u1) * inset,
        v1: part.v1 + (part.v2 - part.v1) * inset,
        u2: part.u2,
        v2: part.v2 - (part.v2 - part.v1) * inset,
        height: h,
        baseY: y0,
        roofType: 'parapet',
        floors,
      },
    ];
    // Subtle courtyard paving base
    addBoxPart(
      group,
      w - wingW * 1.9,
      0.14,
      d - wingD * 1.9,
      cx,
      y0,
      cz,
      mats.limestoneRoof,
      spec,
      selectableMeshes,
      disposables.geometries,
      false
    );
    subParts.forEach((sp) =>
      buildRectPart(group, sp, spec, mats, selectableMeshes, disposables)
    );
    return;
  }

  // Standard composite architectural volume:
  // 1) Grounded limestone foundation plinth
  const plinthH = Math.min(0.28, h * 0.2);
  if (y0 === 0 && h > 1.2) {
    addBoxPart(
      group,
      w + 0.22,
      plinthH,
      d + 0.22,
      cx,
      0,
      cz,
      mats.limestoneAccent,
      spec,
      selectableMeshes,
      disposables.geometries
    );
  }

  // 2) Main body with crisp scaled facade windows on the 4 vertical faces & stone roof on top
  const bodyY = y0 === 0 && h > 1.2 ? plinthH : y0;
  const bodyH = Math.max(0.2, h - (y0 === 0 && h > 1.2 ? plinthH : 0));

  const useWindows = part.roofType !== 'flat_terrace' && bodyH >= 1.5;
  const sideMatX = useWindows
    ? createScaledFacadeMaterial(mats.limestoneFacade, d, bodyH, floors, disposables)
    : mats.limestoneAccent;
  const sideMatZ = useWindows
    ? createScaledFacadeMaterial(mats.limestoneFacade, w, bodyH, floors, disposables)
    : mats.limestoneAccent;

  const bodyMaterials = [
    sideMatX, // +x
    sideMatX, // -x
    mats.limestoneRoof, // +y (top)
    mats.limestoneAccent, // -y
    sideMatZ, // +z
    sideMatZ, // -z
  ];

  addBoxPart(
    group,
    w,
    bodyH,
    d,
    cx,
    bodyY,
    cz,
    bodyMaterials,
    spec,
    selectableMeshes,
    disposables.geometries
  );

  const roofY = bodyY + bodyH;

  // 3) Roof architectural crown (parapets, pitched blue roof, skylight monitors, or dome)
  if (part.roofType === 'parapet' && w > 1.0 && d > 1.0) {
    const rimT = Math.min(0.26, Math.min(w, d) * 0.12);
    const rimH = 0.28;
    // 4 parapet coping walls around roof edge
    addBoxPart(group, w + 0.08, rimH, rimT, cx, roofY, z1 + rimT / 2, mats.limestoneAccent, spec, selectableMeshes, disposables.geometries);
    addBoxPart(group, w + 0.08, rimH, rimT, cx, roofY, z2 - rimT / 2, mats.limestoneAccent, spec, selectableMeshes, disposables.geometries);
    addBoxPart(group, rimT, rimH, d - rimT * 2, x1 + rimT / 2, roofY, cz, mats.limestoneAccent, spec, selectableMeshes, disposables.geometries);
    addBoxPart(group, rimT, rimH, d - rimT * 2, x2 - rimT / 2, roofY, cz, mats.limestoneAccent, spec, selectableMeshes, disposables.geometries);

    // Rooftop mechanical / stair penthouse on larger roofs
    if (w > 2.6 && d > 2.6) {
      addBoxPart(
        group,
        w * 0.34,
        0.55,
        d * 0.32,
        cx,
        roofY,
        cz,
        mats.limestoneAccent,
        spec,
        selectableMeshes,
        disposables.geometries
      );
    }
  } else if (part.roofType === 'pitched_blue') {
    // Signature cobalt-blue standing-seam gabled roof (matches screenshot!)
    const ridgeH = 1.05;
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-d / 2 - 0.14, 0);
    roofShape.lineTo(0, ridgeH);
    roofShape.lineTo(d / 2 + 0.14, 0);
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: w + 0.28,
      bevelEnabled: false,
    });
    roofGeo.translate(0, 0, -(w + 0.28) / 2);
    roofGeo.rotateY(Math.PI / 2);
    disposables.geometries.push(roofGeo);

    const roofMesh = new THREE.Mesh(roofGeo, mats.blueStandingSeamRoof);
    roofMesh.position.set(cx, roofY, cz);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    roofMesh.userData.buildingId = spec.id;
    roofMesh.userData.buildingSpec = spec;
    group.add(roofMesh);
    selectableMeshes.push(roofMesh);
  } else if (part.roofType === 'skylight_ribs') {
    // 3 parallel modern architectural skylight roof bays (matching Engineering Mega-Hall stripes in screenshot!)
    const rimT = 0.28;
    addBoxPart(group, w + 0.08, 0.34, rimT, cx, roofY, z1 + rimT / 2, mats.limestoneAccent, spec, selectableMeshes, disposables.geometries);
    addBoxPart(group, w + 0.08, 0.34, rimT, cx, roofY, z2 - rimT / 2, mats.limestoneAccent, spec, selectableMeshes, disposables.geometries);

    const bayCount = 3;
    const bayStep = d / (bayCount + 0.6);
    for (let i = 0; i < bayCount; i++) {
      const bz = z1 + bayStep * (i + 0.8);
      // Raised white concrete rib monitor
      addBoxPart(
        group,
        w * 0.84,
        0.52,
        bayStep * 0.42,
        cx,
        roofY,
        bz,
        mats.limestoneAccent,
        spec,
        selectableMeshes,
        disposables.geometries
      );
      // Glazed skylight strip on top of each monitor
      addBoxPart(
        group,
        w * 0.78,
        0.18,
        bayStep * 0.24,
        cx,
        roofY + 0.52,
        bz,
        mats.skylightGlass,
        spec,
        selectableMeshes,
        disposables.geometries,
        false
      );
    }
  } else if (part.roofType === 'dome') {
    // Grand stepped cornice + shallow monumental golden dome crowning Central Hall
    addBoxPart(group, w + 0.24, 0.35, d + 0.24, cx, roofY, cz, mats.limestoneAccent, spec, selectableMeshes, disposables.geometries);
    const domeRadius = Math.min(w, d) * 0.26;
    const drumGeo = new THREE.CylinderGeometry(domeRadius * 1.06, domeRadius * 1.12, 1.35, 24);
    const domeGeo = new THREE.SphereGeometry(domeRadius, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const finialGeo = new THREE.CylinderGeometry(0.06, 0.16, 0.9, 10);
    disposables.geometries.push(drumGeo, domeGeo, finialGeo);

    const drum = new THREE.Mesh(drumGeo, mats.limestoneAccent);
    drum.position.set(cx, roofY + 2.35, cz);
    drum.castShadow = true;
    drum.receiveShadow = true;
    drum.userData.buildingId = spec.id;
    drum.userData.buildingSpec = spec;
    group.add(drum);
    selectableMeshes.push(drum);

    const dome = new THREE.Mesh(domeGeo, mats.domeCrown);
    dome.position.set(cx, roofY + 2.95, cz);
    dome.castShadow = true;
    dome.receiveShadow = true;
    dome.userData.buildingId = spec.id;
    dome.userData.buildingSpec = spec;
    group.add(dome);
    selectableMeshes.push(dome);

    const finial = new THREE.Mesh(finialGeo, mats.domeCrown);
    finial.position.set(cx, roofY + 2.95 + domeRadius + 0.35, cz);
    finial.userData.buildingId = spec.id;
    finial.userData.buildingSpec = spec;
    group.add(finial);
  } else if (part.roofType === 'arch_bridge') {
    // Grand cornice over East Gatehouse skybridge
    addBoxPart(group, w + 0.32, 0.38, d + 0.32, cx, roofY, cz, mats.domeCrown, spec, selectableMeshes, disposables.geometries);
  }
}

function buildCircularFeature(
  group: THREE.Group,
  spec: CampusBuildingSpec,
  mats: CampusMaterialLibrary,
  selectableMeshes: THREE.Mesh[],
  disposables: { geometries: THREE.BufferGeometry[] }
) {
  if (!spec.circle) return;
  const { u, v, radiusU, height } = spec.circle;
  const cx = uToX(u);
  const cz = vToZ(v);
  const r = radiusU * 108;

  if (spec.style === 'garden_fountain') {
    // Ornate carved stone garden basin + tiered fountain
    const basinGeo = new THREE.CylinderGeometry(r * 1.15, r * 1.25, 0.45, 24);
    const waterGeo = new THREE.CylinderGeometry(r * 0.96, r * 0.96, 0.48, 24);
    const spireGeo = new THREE.CylinderGeometry(r * 0.16, r * 0.35, height, 16);
    disposables.geometries.push(basinGeo, waterGeo, spireGeo);

    const basin = new THREE.Mesh(basinGeo, mats.limestoneAccent);
    basin.position.set(cx, 0.225, cz);
    basin.castShadow = true;
    basin.receiveShadow = true;
    basin.userData.buildingId = spec.id;
    basin.userData.buildingSpec = spec;
    group.add(basin);
    selectableMeshes.push(basin);

    const water = new THREE.Mesh(waterGeo, mats.skylightGlass);
    water.position.set(cx, 0.25, cz);
    water.userData.buildingId = spec.id;
    water.userData.buildingSpec = spec;
    group.add(water);

    const spire = new THREE.Mesh(spireGeo, mats.domeCrown);
    spire.position.set(cx, height / 2 + 0.2, cz);
    spire.castShadow = true;
    spire.userData.buildingId = spec.id;
    spire.userData.buildingSpec = spec;
    group.add(spire);
    return;
  }

  // Ceremonial East Rotunda Pavilion: circular plinth + drum + 12 classical columns + golden dome
  const plinthGeo = new THREE.CylinderGeometry(r * 1.28, r * 1.38, 0.65, 28);
  const coreGeo = new THREE.CylinderGeometry(r * 0.78, r * 0.82, height * 0.65, 24);
  const corniceGeo = new THREE.CylinderGeometry(r * 1.16, r * 1.12, 0.42, 28);
  const domeGeo = new THREE.SphereGeometry(r * 0.95, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const colGeo = new THREE.CylinderGeometry(0.11, 0.14, height * 0.62, 10);
  disposables.geometries.push(plinthGeo, coreGeo, corniceGeo, domeGeo, colGeo);

  const plinth = new THREE.Mesh(plinthGeo, mats.limestoneAccent);
  plinth.position.set(cx, 0.325, cz);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  plinth.userData.buildingId = spec.id;
  plinth.userData.buildingSpec = spec;
  group.add(plinth);
  selectableMeshes.push(plinth);

  const core = new THREE.Mesh(coreGeo, mats.limestoneFacade);
  core.position.set(cx, 0.65 + (height * 0.65) / 2, cz);
  core.castShadow = true;
  core.receiveShadow = true;
  core.userData.buildingId = spec.id;
  core.userData.buildingSpec = spec;
  group.add(core);
  selectableMeshes.push(core);

  // 12 surrounding colonnade columns
  const colCount = 12;
  for (let i = 0; i < colCount; i++) {
    const angle = (i / colCount) * Math.PI * 2;
    const col = new THREE.Mesh(colGeo, mats.limestoneAccent);
    col.position.set(
      cx + Math.cos(angle) * r * 1.02,
      0.65 + (height * 0.62) / 2,
      cz + Math.sin(angle) * r * 1.02
    );
    col.castShadow = true;
    col.userData.buildingId = spec.id;
    col.userData.buildingSpec = spec;
    group.add(col);
  }

  const corniceY = 0.65 + height * 0.65;
  const cornice = new THREE.Mesh(corniceGeo, mats.limestoneAccent);
  cornice.position.set(cx, corniceY + 0.21, cz);
  cornice.castShadow = true;
  cornice.userData.buildingId = spec.id;
  cornice.userData.buildingSpec = spec;
  group.add(cornice);
  selectableMeshes.push(cornice);

  const dome = new THREE.Mesh(domeGeo, mats.domeCrown);
  dome.position.set(cx, corniceY + 0.36, cz);
  dome.castShadow = true;
  dome.userData.buildingId = spec.id;
  dome.userData.buildingSpec = spec;
  group.add(dome);
  selectableMeshes.push(dome);
}

function buildPerimeterWall(
  parent: THREE.Group,
  mats: CampusMaterialLibrary,
  geometries: THREE.BufferGeometry[]
) {
  const pts = CAMPUS_BOUNDARY_POLYGON_UV;
  const wallH = 0.72;
  const wallT = 0.42;

  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    // Leave open ceremonial roadway at the outer edge of the East Gatehouse (edge 4->5)
    if (i === 4) continue;

    const ax = uToX(a.u);
    const az = vToZ(a.v);
    const bx = uToX(b.u);
    const bz = vToZ(b.v);

    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dz, dx);

    const wallGeo = new THREE.BoxGeometry(len, wallH, wallT);
    geometries.push(wallGeo);
    const wall = new THREE.Mesh(wallGeo, mats.limestoneAccent);
    wall.position.set((ax + bx) / 2, wallH / 2, (az + bz) / 2);
    wall.rotation.y = -angle;
    wall.castShadow = true;
    wall.receiveShadow = true;
    parent.add(wall);
  }
}

function buildInstancedTrees(
  mats: CampusMaterialLibrary,
  geometries: THREE.BufferGeometry[]
): THREE.Group {
  const treesGroup = new THREE.Group();
  const rand = createSeededRandom(20261210);

  const transforms: Array<{ x: number; z: number; scale: number; tint: number }> = [];

  CAMPUS_TREE_CLUSTERS.forEach((cluster) => {
    if (cluster.type === 'line' && cluster.points && cluster.points.length >= 2) {
      const [p1, p2] = cluster.points;
      for (let i = 0; i < cluster.count; i++) {
        const t = i / Math.max(1, cluster.count - 1);
        const jitterU = (rand() - 0.5) * 0.005;
        const jitterV = (rand() - 0.5) * 0.004;
        const u = p1.u + (p2.u - p1.u) * t + jitterU;
        const v = p1.v + (p2.v - p1.v) * t + jitterV;
        transforms.push({
          x: uToX(u),
          z: vToZ(v),
          scale: cluster.scaleMin + rand() * (cluster.scaleMax - cluster.scaleMin),
          tint: rand(),
        });
      }
    } else if (cluster.type === 'ring' && cluster.center) {
      const { u: cu, v: cv } = cluster.center;
      const ru = cluster.radiusU ?? 0.04;
      const rv = cluster.radiusV ?? 0.04;
      for (let i = 0; i < cluster.count; i++) {
        const angle = (i / cluster.count) * Math.PI * 2 + (rand() - 0.5) * 0.2;
        const rFactor = 0.72 + rand() * 0.42;
        transforms.push({
          x: uToX(cu + Math.cos(angle) * ru * rFactor),
          z: vToZ(cv + Math.sin(angle) * rv * rFactor),
          scale: cluster.scaleMin + rand() * (cluster.scaleMax - cluster.scaleMin),
          tint: rand(),
        });
      }
    } else if (cluster.type === 'rect' && cluster.rect) {
      const { u1, v1, u2, v2 } = cluster.rect;
      for (let i = 0; i < cluster.count; i++) {
        transforms.push({
          x: uToX(u1 + rand() * (u2 - u1)),
          z: vToZ(v1 + rand() * (v2 - v1)),
          scale: cluster.scaleMin + rand() * (cluster.scaleMax - cluster.scaleMin),
          tint: rand(),
        });
      }
    }
  });

  const count = transforms.length;
  const trunkGeo = new THREE.CylinderGeometry(0.11, 0.17, 0.85, 6);
  trunkGeo.translate(0, 0.425, 0);

  const canopyLowerGeo = new THREE.DodecahedronGeometry(0.68, 0);
  canopyLowerGeo.scale(1.0, 1.35, 1.0);
  canopyLowerGeo.translate(0, 1.45, 0);

  const canopyUpperGeo = new THREE.ConeGeometry(0.46, 1.15, 7);
  canopyUpperGeo.translate(0, 2.35, 0);

  geometries.push(trunkGeo, canopyLowerGeo, canopyUpperGeo);

  const trunkMesh = new THREE.InstancedMesh(trunkGeo, mats.treeTrunk, count);
  const lowerMesh = new THREE.InstancedMesh(canopyLowerGeo, mats.treeFoliage, count);
  const upperMesh = new THREE.InstancedMesh(canopyUpperGeo, mats.treeFoliage, count);

  trunkMesh.castShadow = true;
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  upperMesh.castShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = [0x354d2b, 0x456035, 0x2c4225, 0x526b3c, 0x3a5430];

  transforms.forEach((tr, idx) => {
    dummy.position.set(tr.x, 0.02, tr.z);
    dummy.rotation.set(0, tr.tint * Math.PI * 2, 0);
    dummy.scale.setScalar(tr.scale);
    dummy.updateMatrix();

    trunkMesh.setMatrixAt(idx, dummy.matrix);
    lowerMesh.setMatrixAt(idx, dummy.matrix);
    upperMesh.setMatrixAt(idx, dummy.matrix);

    const baseHex = palette[Math.floor(tr.tint * palette.length) % palette.length];
    color.setHex(baseHex);
    lowerMesh.setColorAt(idx, color);
    color.offsetHSL(0, 0, 0.04);
    upperMesh.setColorAt(idx, color);
  });

  trunkMesh.instanceMatrix.needsUpdate = true;
  lowerMesh.instanceMatrix.needsUpdate = true;
  upperMesh.instanceMatrix.needsUpdate = true;
  if (lowerMesh.instanceColor) lowerMesh.instanceColor.needsUpdate = true;
  if (upperMesh.instanceColor) upperMesh.instanceColor.needsUpdate = true;

  trunkMesh.computeBoundingSphere();
  lowerMesh.computeBoundingSphere();
  upperMesh.computeBoundingSphere();

  treesGroup.add(trunkMesh, lowerMesh, upperMesh);
  return treesGroup;
}

export function buildCroppedCampusScene(
  renderer: THREE.WebGLRenderer,
  mats: CampusMaterialLibrary,
  isSoftwareGl: boolean,
  onTextureReady: () => void
): BuiltCampusScene {
  const rootGroup = new THREE.Group();
  const buildingsGroup = new THREE.Group();
  const selectableMeshes: THREE.Mesh[] = [];
  const buildingGroups: Record<string, THREE.Group> = {};

  const disposables = {
    geometries: [] as THREE.BufferGeometry[],
    materials: [] as THREE.Material[],
    textures: [] as THREE.Texture[],
  };

  // 1. CROPPED TERRAIN SLAB (EXACT 9-VERTEX CAMPUS BOUNDARY POLYGON)
  const campusShape = createCampusShape();

  // 1a. Top cropped satellite surface with pixel-exact per-vertex UV mapping
  const topCapGeo = new THREE.ShapeGeometry(campusShape, 1);
  topCapGeo.rotateX(-Math.PI / 2);
  const posAttr = topCapGeo.attributes.position;
  const uvArray = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const { u, v } = worldToTextureUV(x, z);
    uvArray[i * 2] = u;
    uvArray[i * 2 + 1] = v;
  }
  topCapGeo.setAttribute('uv', new THREE.BufferAttribute(uvArray, 2));
  disposables.geometries.push(topCapGeo);

  const satelliteTopMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  disposables.materials.push(satelliteTopMat);

  // Load the exact user screenshot onto the cropped top surface
  const loader = new THREE.TextureLoader();
  loader.load(
    CAMPUS_IMAGE_PATH,
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = isSoftwareGl
        ? 1
        : Math.min(8, renderer.capabilities.getMaxAnisotropy());
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      satelliteTopMat.map = tex;
      satelliteTopMat.needsUpdate = true;
      disposables.textures.push(tex);
      onTextureReady();
    },
    undefined,
    () => {
      // Fallback limestone desert surface if image fails to load
      satelliteTopMat.color.setHex(0xc8b288);
      satelliteTopMat.needsUpdate = true;
      onTextureReady();
    }
  );

  const topCapMesh = new THREE.Mesh(topCapGeo, satelliteTopMat);
  topCapMesh.position.y = 0.02;
  topCapMesh.receiveShadow = true;
  rootGroup.add(topCapMesh);

  // 1b. Geological cutaway slab body (y = 0 down to y = -5.5)
  const slabDepth = 5.5;
  const slabGeo = new THREE.ExtrudeGeometry(campusShape, {
    depth: slabDepth,
    bevelEnabled: false,
  });
  slabGeo.translate(0, 0, -slabDepth);
  slabGeo.rotateX(-Math.PI / 2);
  disposables.geometries.push(slabGeo);

  const slabMesh = new THREE.Mesh(slabGeo, [mats.limestoneRoof, mats.terrainCutaway]);
  slabMesh.castShadow = true;
  slabMesh.receiveShadow = true;
  rootGroup.add(slabMesh);

  // 1c. Museum architectural dark plinth collar at the base (y = -5.5 down to -7.1)
  const plinthGeo = new THREE.ExtrudeGeometry(campusShape, {
    depth: 1.5,
    bevelEnabled: true,
    bevelThickness: 0.25,
    bevelSize: 0.65,
    bevelSegments: 2,
  });
  plinthGeo.translate(0, 0, -1.5);
  plinthGeo.rotateX(-Math.PI / 2);
  disposables.geometries.push(plinthGeo);

  const plinthMesh = new THREE.Mesh(plinthGeo, mats.plinthBase);
  plinthMesh.position.y = -slabDepth;
  plinthMesh.receiveShadow = true;
  rootGroup.add(plinthMesh);

  // 1d. Soft radial contact shadow grounding under the floating cropped campus maquette
  const shadowGeo = new THREE.PlaneGeometry(140, 210);
  shadowGeo.rotateX(-Math.PI / 2);
  disposables.geometries.push(shadowGeo);
  const contactShadowMesh = new THREE.Mesh(shadowGeo, mats.contactShadow);
  contactShadowMesh.position.set(0, -slabDepth - 1.9, 0);
  rootGroup.add(contactShadowMesh);

  // 2. PERIMETER BOUNDARY WALL
  buildPerimeterWall(buildingsGroup, mats, disposables.geometries);

  // 3. ALL EXTRUDED 3D CAMPUS BUILDINGS (EXACT FOOTPRINTS)
  CAMPUS_BUILDINGS.forEach((spec) => {
    const bGroup = new THREE.Group();
    bGroup.name = spec.id;
    bGroup.userData.buildingSpec = spec;

    spec.parts.forEach((part) =>
      buildRectPart(bGroup, part, spec, mats, selectableMeshes, disposables)
    );
    if (spec.circle) {
      buildCircularFeature(bGroup, spec, mats, selectableMeshes, disposables);
    }

    buildingGroups[spec.id] = bGroup;
    buildingsGroup.add(bGroup);
  });

  // Subtle helipad perimeter beacon bollards (keeping satellite "H" markings 100% clear)
  const beaconGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.42, 8);
  disposables.geometries.push(beaconGeo);
  const beaconCoords = [
    { u: 0.318, v: 0.364 },
    { u: 0.446, v: 0.364 },
    { u: 0.318, v: 0.450 },
    { u: 0.446, v: 0.450 },
  ];
  beaconCoords.forEach((pt) => {
    const b = new THREE.Mesh(beaconGeo, mats.domeCrown);
    b.position.set(uToX(pt.u), 0.21, vToZ(pt.v));
    buildingsGroup.add(b);
  });

  rootGroup.add(buildingsGroup);

  // 4. INSTANCED 3D PERIMETER & PARK TREES
  const treesGroup = buildInstancedTrees(mats, disposables.geometries);
  rootGroup.add(treesGroup);

  // Store original materials for clay/satellite toggle and selection highlight
  const originalMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  selectableMeshes.forEach((m) => {
    originalMaterials.set(m, m.material);
  });

  const highlightMat = new THREE.MeshStandardMaterial({
    color: 0xf4d28c,
    emissive: 0xc27d1c,
    emissiveIntensity: 0.38,
    roughness: 0.45,
    metalness: 0.15,
  });
  disposables.materials.push(highlightMat);

  let currentSurfaceMode: 'satellite' | 'clay' = 'satellite';
  let currentSelectedId: string | null = null;

  const applyVisualMaterials = () => {
    topCapMesh.material =
      currentSurfaceMode === 'clay' ? mats.clayModel : satelliteTopMat;

    selectableMeshes.forEach((mesh) => {
      const isSelected =
        currentSelectedId !== null && mesh.userData.buildingId === currentSelectedId;
      if (isSelected) {
        mesh.material = highlightMat;
      } else if (currentSurfaceMode === 'clay') {
        mesh.material = mats.clayModel;
      } else {
        mesh.material = originalMaterials.get(mesh) ?? mats.limestoneAccent;
      }
    });
  };

  return {
    rootGroup,
    buildingsGroup,
    treesGroup,
    selectableMeshes,
    buildingGroups,
    setSurfaceMode: (mode) => {
      currentSurfaceMode = mode;
      applyVisualMaterials();
    },
    setSelectedBuilding: (buildingId) => {
      currentSelectedId = buildingId;
      applyVisualMaterials();
    },
    dispose: () => {
      disposables.geometries.forEach((g) => g.dispose());
      disposables.materials.forEach((m) => m.dispose());
      disposables.textures.forEach((t) => t.dispose());
    },
  };
}
