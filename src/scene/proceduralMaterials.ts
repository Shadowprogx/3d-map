import * as THREE from 'three';

export interface CampusMaterialLibrary {
  limestoneFacade: THREE.MeshStandardMaterial;
  limestoneAccent: THREE.MeshStandardMaterial;
  limestoneRoof: THREE.MeshStandardMaterial;
  clayModel: THREE.MeshStandardMaterial;
  blueStandingSeamRoof: THREE.MeshStandardMaterial;
  skylightGlass: THREE.MeshPhysicalMaterial;
  solarPanel: THREE.MeshPhysicalMaterial;
  metalFrame: THREE.MeshStandardMaterial;
  domeCrown: THREE.MeshStandardMaterial;
  terrainCutaway: THREE.MeshStandardMaterial;
  plinthBase: THREE.MeshStandardMaterial;
  treeFoliage: THREE.MeshStandardMaterial;
  treeTrunk: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  textures: THREE.Texture[];
  dispose: () => void;
}

function createLimestoneFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Warm Cairo travertine / sandstone base
  ctx.fillStyle = '#ddd0b8';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle horizontal stone ashlar courses
  for (let y = 0; y < 512; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? 'rgba(130, 108, 78, 0.12)' : 'rgba(255, 250, 240, 0.10)';
    ctx.fillRect(0, y, 512, 2);
  }

  // Architectural window bands (4 stories repeated seamlessly)
  const rows = 4;
  const rowH = 512 / rows;
  const cols = 8;
  const colW = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const yBase = r * rowH;

    // Subtle floor cornice shadow line
    ctx.fillStyle = 'rgba(92, 76, 56, 0.28)';
    ctx.fillRect(0, yBase + 6, 512, 5);
    ctx.fillStyle = 'rgba(255, 250, 238, 0.45)';
    ctx.fillRect(0, yBase, 512, 6);

    for (let c = 0; c < cols; c++) {
      const x = c * colW + 10;
      const y = yBase + 28;
      const w = colW - 20;
      const h = rowH - 50;

      // Deep window recess frame
      ctx.fillStyle = '#8b7b66';
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);

      // Tinted bronze/slate reflective architectural glass
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, '#2a3542');
      grad.addColorStop(0.45, '#3b4a5a');
      grad.addColorStop(1, '#1d2630');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      // Subtle glass mullion bar
      ctx.fillStyle = 'rgba(220, 210, 195, 0.35)';
      ctx.fillRect(x + w / 2 - 1, y, 2, h);

      // Stone sill
      ctx.fillStyle = '#eee4d2';
      ctx.fillRect(x - 3, y + h + 1, w + 6, 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createBlueMetalRoofTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#485da8';
  ctx.fillRect(0, 0, 256, 256);

  // Standing seam metallic ribs
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(x, 0, 2, 256);
    ctx.fillStyle = 'rgba(18, 28, 66, 0.25)';
    ctx.fillRect(x + 2, 0, 2, 256);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSolarCellTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f1c38';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(148, 197, 255, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createTerrainStrataTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Layered Cairo desert limestone & ochre geological cutaway strata
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#b59969');
  grad.addColorStop(0.18, '#9f8255');
  grad.addColorStop(0.36, '#846944');
  grad.addColorStop(0.62, '#624d34');
  grad.addColorStop(0.84, '#3e3326');
  grad.addColorStop(1.0, '#24201c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle sedimentary striations
  for (let i = 0; i < 48; i++) {
    const y = (i / 48) * 256;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255, 232, 195, 0.06)' : 'rgba(20, 14, 8, 0.12)';
    ctx.fillRect(0, y, 512, 2 + (i % 3));
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.24)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createCampusMaterialLibrary(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): CampusMaterialLibrary {
  const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const facadeTex = createLimestoneFacadeTexture(maxAniso);
  const blueRoofTex = createBlueMetalRoofTexture(maxAniso);
  const solarTex = createSolarCellTexture(maxAniso);
  const strataTex = createTerrainStrataTexture(maxAniso);
  const shadowTex = createContactShadowTexture();

  const textures = [facadeTex, blueRoofTex, solarTex, strataTex, shadowTex];

  const limestoneFacade = new THREE.MeshStandardMaterial({
    color: 0xf4ead7,
    map: facadeTex,
    roughness: 0.72,
    metalness: 0.06,
  });

  const limestoneAccent = new THREE.MeshStandardMaterial({
    color: 0xe9dec8,
    roughness: 0.78,
    metalness: 0.04,
  });

  const limestoneRoof = new THREE.MeshStandardMaterial({
    color: 0xd8cbb4,
    roughness: 0.88,
    metalness: 0.02,
  });

  const clayModel = new THREE.MeshStandardMaterial({
    color: 0xebe4d8,
    roughness: 0.74,
    metalness: 0.04,
  });

  const blueStandingSeamRoof = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: blueRoofTex,
    roughness: 0.38,
    metalness: 0.42,
  });

  const skylightGlass = new THREE.MeshPhysicalMaterial({
    color: 0x8fb5d4,
    roughness: 0.14,
    metalness: 0.15,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.2,
  });

  const solarPanel = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: solarTex,
    roughness: 0.16,
    metalness: 0.45,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.3,
  });

  const metalFrame = new THREE.MeshStandardMaterial({
    color: 0x525760,
    roughness: 0.35,
    metalness: 0.78,
  });

  const domeCrown = new THREE.MeshStandardMaterial({
    color: 0xdcc592,
    roughness: 0.36,
    metalness: 0.35,
  });

  const terrainCutaway = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: strataTex,
    roughness: 0.92,
    metalness: 0.02,
  });

  const plinthBase = new THREE.MeshStandardMaterial({
    color: 0x1e2026,
    roughness: 0.55,
    metalness: 0.35,
  });

  const treeFoliage = new THREE.MeshStandardMaterial({
    color: 0x415a35,
    roughness: 0.86,
    metalness: 0.0,
  });

  const treeTrunk = new THREE.MeshStandardMaterial({
    color: 0x5c4632,
    roughness: 0.94,
    metalness: 0.0,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.52,
  });

  const allMaterials: THREE.Material[] = [
    limestoneFacade,
    limestoneAccent,
    limestoneRoof,
    clayModel,
    blueStandingSeamRoof,
    skylightGlass,
    solarPanel,
    metalFrame,
    domeCrown,
    terrainCutaway,
    plinthBase,
    treeFoliage,
    treeTrunk,
    contactShadow,
  ];

  return {
    limestoneFacade,
    limestoneAccent,
    limestoneRoof,
    clayModel,
    blueStandingSeamRoof,
    skylightGlass,
    solarPanel,
    metalFrame,
    domeCrown,
    terrainCutaway,
    plinthBase,
    treeFoliage,
    treeTrunk,
    contactShadow,
    textures,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
