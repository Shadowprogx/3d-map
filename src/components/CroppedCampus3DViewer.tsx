import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  Layers,
  Map as MapIcon,
  RotateCcw,
  RotateCw,
  Sun,
  Trees,
  X,
} from 'lucide-react';
import {
  CAMPUS_BUILDINGS,
  type CampusBuildingSpec,
} from '../scene/campusBlueprint';
import { createCampusMaterialLibrary } from '../scene/proceduralMaterials';
import {
  buildCroppedCampusScene,
  type BuiltCampusScene,
} from '../scene/campusBuilder';

type CameraPresetId = 'overview' | 'topdown' | 'palace' | 'west' | 'east';

interface CameraPreset {
  id: CameraPresetId;
  labelAr: string;
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'overview',
    labelAr: 'منظور 3D شامل',
    position: [112, 86, 108],
    target: [2, 2, 0],
  },
  {
    id: 'topdown',
    labelAr: 'مطابقة عمودية 0°',
    position: [2, 188, 0.25],
    target: [2, 0, 0],
  },
  {
    id: 'palace',
    labelAr: 'المبنى الرئيسي والقبة',
    position: [34, 24, 28],
    target: [2, 3.5, -1],
  },
  {
    id: 'west',
    labelAr: 'المجمع الغربي والمهبط',
    position: [-66, 36, 62],
    target: [-21, 3, 20],
  },
  {
    id: 'east',
    labelAr: 'البوابة والحدائق الشرقية',
    position: [82, 34, 38],
    target: [25, 2.5, 0],
  },
];

interface ViewerBridge {
  flyToPreset: (presetId: CameraPresetId) => void;
  focusBuilding: (buildingId: string) => void;
  selectBuilding: (buildingId: string | null) => void;
  setHeightScale: (scale: number) => void;
  setSunAngle: (deg: number) => void;
  setSurfaceMode: (mode: 'satellite' | 'clay') => void;
  setTreesVisible: (visible: boolean) => void;
  setAutoRotate: (enabled: boolean) => void;
}

interface CroppedCampus3DViewerProps {
  onSwitchToGoogleMaps?: () => void;
}

function detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return false;
    const rendererStr = String(
      gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? ''
    );
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      rendererStr
    );
  } catch {
    return false;
  }
}

export function CroppedCampus3DViewer({
  onSwitchToGoogleMaps,
}: CroppedCampus3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const bridgeRef = useRef<ViewerBridge | null>(null);

  const [activePreset, setActivePreset] = useState<CameraPresetId | null>(
    'overview'
  );
  const [heightScale, setHeightScale] = useState(1.25);
  const [sunAngle, setSunAngle] = useState(52);
  const [surfaceMode, setSurfaceMode] = useState<'satellite' | 'clay'>(
    'satellite'
  );
  const [treesVisible, setTreesVisible] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [selectedBuilding, setSelectedBuilding] =
    useState<CampusBuildingSpec | null>(null);
  const [textureReady, setTextureReady] = useState(false);

  // Keyboard shortcut: H to toggle bottom control dock, Escape to clear selection
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H' || e.key === 'ا') {
        setDockOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSelectedBuilding(null);
        bridgeRef.current?.selectBuilding(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Initialize Three.js WebGL scene once on mount
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Renderer setup & software WebGL detection
    const probeCanvas = document.createElement('canvas');
    let isSoftwareGl = false;
    try {
      const probeGl =
        probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (probeGl) {
        const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          const rStr = String(
            probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? ''
          );
          isSoftwareGl =
            /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rStr);
        }
      }
    } catch {
      isSoftwareGl = false;
    }

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    if (!isSoftwareGl) {
      isSoftwareGl = detectSoftwareWebGL(renderer);
    }

    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(
      Math.max(1, container.clientWidth),
      Math.max(1, container.clientHeight)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // 2. Scene, studio architectural atmosphere & PMREM environment reflections
    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0x111319);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(0x111319, 0.00145);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // 3. Camera & OrbitControls
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 950);
    camera.position.set(112, 86, 108);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(2, 2, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 18;
    controls.maxDistance = 280;
    controls.autoRotateSpeed = 0.55;
    controls.update();

    // 4. Studio architectural lighting rig (Cairo sun + sky bounce + rim fill)
    const hemiLight = new THREE.HemisphereLight(0xcbe0ff, 0x7b6343, 0.82);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
    sunLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      sunLight.shadow.mapSize.set(2048, 2048);
      sunLight.shadow.camera.near = 20;
      sunLight.shadow.camera.far = 360;
      const d = 105;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.04;
    }
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x9ab9e8, 0.48);
    rimLight.position.set(-95, 55, -85);
    scene.add(rimLight);

    const updateSunPosition = (angleDeg: number) => {
      const rad = THREE.MathUtils.degToRad(angleDeg);
      const radius = 145;
      // Arc sun smoothly from East morning across South noon to West golden hour
      const elev = Math.sin(rad) * 105 + 22;
      const sunX = Math.cos(rad) * radius;
      const sunZ = Math.sin(rad) * 68 + 26;
      sunLight.position.set(sunX, elev, sunZ);
      // Warm golden-hour tint at low sun angles, crisp neutral sunlight near zenith
      const warmth = 1 - Math.sin(rad);
      sunLight.color.setHSL(0.095 - warmth * 0.025, 0.42 + warmth * 0.3, 0.92 - warmth * 0.06);
      sunLight.intensity = 2.0 + Math.sin(rad) * 0.48;
    };
    updateSunPosition(52);

    // 5. Build cropped university terrain slab + all extruded 3D buildings + instanced trees
    const materialLibrary = createCampusMaterialLibrary(renderer, isSoftwareGl);

    let campusScene: BuiltCampusScene | null = null;
    let disposed = false;

    // On-demand coalesced rendering loop with software-GL fenceSync pacing
    let dirty = false;
    let rafId = 0;
    let waitId = 0;
    let lastTime = performance.now();

    // Smooth camera transition & height extrusion state
    let transitionActive = false;
    const goalPos = new THREE.Vector3();
    const goalTarget = new THREE.Vector3();
    let targetHeightScale = 1.25;
    let currentHeightScale = 1.25;
    let autoRotateEnabled = false;

    // Pre-allocated helpers to prevent per-frame garbage collection
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const tmpBox = new THREE.Box3();
    const tmpCenter = new THREE.Vector3();
    const tmpSize = new THREE.Vector3();

    const afterDraw = (onReady: () => void) => {
      if (!isSoftwareGl) {
        onReady();
        return;
      }
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync =
        typeof gl.fenceSync === 'function'
          ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
          : null;
      if (!sync) {
        waitId = window.setTimeout(onReady, 16);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.clientWaitSync(sync, 0, 0);
        if (
          status === gl.ALREADY_SIGNALED ||
          status === gl.CONDITION_SATISFIED ||
          status === gl.WAIT_FAILED
        ) {
          gl.deleteSync(sync);
          onReady();
        } else {
          waitId = window.setTimeout(poll, 4);
        }
      };
      poll();
    };

    const requestRender = () => {
      if (disposed || dirty) return;
      dirty = true;
      rafId = requestAnimationFrame(draw);
    };

    const draw = () => {
      rafId = 0;
      dirty = false;
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      let needsNextFrame = false;

      // Smooth damped camera preset / building focus transition
      if (transitionActive) {
        const lambda = 7.5;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          goalPos.x,
          lambda,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          goalPos.y,
          lambda,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          goalPos.z,
          lambda,
          dt
        );
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          goalTarget.x,
          lambda,
          dt
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          goalTarget.y,
          lambda,
          dt
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          goalTarget.z,
          lambda,
          dt
        );

        if (
          camera.position.distanceTo(goalPos) < 0.18 &&
          controls.target.distanceTo(goalTarget) < 0.12
        ) {
          camera.position.copy(goalPos);
          controls.target.copy(goalTarget);
          transitionActive = false;
        } else {
          needsNextFrame = true;
        }
      }

      // Smooth damped 3D building extrusion scale
      if (
        campusScene &&
        Math.abs(currentHeightScale - targetHeightScale) > 0.003
      ) {
        currentHeightScale = THREE.MathUtils.damp(
          currentHeightScale,
          targetHeightScale,
          9.5,
          dt
        );
        campusScene.buildingsGroup.scale.y = Math.max(0.01, currentHeightScale);
        needsNextFrame = true;
      } else if (campusScene && currentHeightScale !== targetHeightScale) {
        currentHeightScale = targetHeightScale;
        campusScene.buildingsGroup.scale.y = Math.max(0.01, currentHeightScale);
      }

      if (controls.update()) {
        needsNextFrame = true;
      }
      if (autoRotateEnabled && !isSoftwareGl) {
        needsNextFrame = true;
      }

      renderer.render(scene, camera);

      if (needsNextFrame && !disposed) {
        afterDraw(() => {
          if (!disposed) requestRender();
        });
      }
    };

    campusScene = buildCroppedCampusScene(
      renderer,
      materialLibrary,
      isSoftwareGl,
      () => {
        if (!disposed) {
          setTextureReady(true);
          requestRender();
        }
      }
    );
    campusScene.buildingsGroup.scale.y = currentHeightScale;
    scene.add(campusScene.rootGroup);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Cancel camera preset transitions immediately when user drags or zooms
    const onControlStart = () => {
      transitionActive = false;
      setActivePreset(null);
      requestRender();
    };
    const onControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    // Click picking on 3D buildings (ignore drags > 5px)
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!campusScene) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(
        campusScene.selectableMeshes,
        false
      );

      if (hits.length > 0) {
        const spec = hits[0].object.userData.buildingSpec as
          | CampusBuildingSpec
          | undefined;
        if (spec) {
          campusScene.setSelectedBuilding(spec.id);
          setSelectedBuilding(spec);
          requestRender();
          return;
        }
      }

      // Clicking empty studio backdrop clears highlight
      campusScene.setSelectedBuilding(null);
      setSelectedBuilding(null);
      requestRender();
    };

    // Subtle cursor pointer on building hover
    const onPointerMove = (e: PointerEvent) => {
      if (!campusScene || isSoftwareGl) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(
        campusScene.selectableMeshes,
        false
      );
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    // ResizeObserver for crisp responsive viewport
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    // Expose imperative bridge to React controls
    bridgeRef.current = {
      flyToPreset: (presetId) => {
        const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
        if (!preset) return;
        goalPos.set(...preset.position);
        goalTarget.set(...preset.target);
        transitionActive = true;
        lastTime = performance.now();
        requestRender();
      },
      focusBuilding: (buildingId) => {
        if (!campusScene) return;
        const group = campusScene.buildingGroups[buildingId];
        if (!group) return;
        tmpBox.setFromObject(group);
        tmpBox.getCenter(tmpCenter);
        tmpBox.getSize(tmpSize);
        const radius = Math.max(tmpSize.x, tmpSize.z, 12);
        goalTarget.set(tmpCenter.x, Math.max(1.5, tmpCenter.y), tmpCenter.z);
        goalPos.set(
          tmpCenter.x + radius * 1.45,
          Math.max(18, radius * 1.15),
          tmpCenter.z + radius * 1.45
        );
        transitionActive = true;
        setActivePreset(null);
        lastTime = performance.now();
        requestRender();
      },
      selectBuilding: (buildingId) => {
        campusScene?.setSelectedBuilding(buildingId);
        requestRender();
      },
      setHeightScale: (scale) => {
        targetHeightScale = Math.max(0.01, scale);
        lastTime = performance.now();
        requestRender();
      },
      setSunAngle: (deg) => {
        updateSunPosition(deg);
        requestRender();
      },
      setSurfaceMode: (mode) => {
        campusScene?.setSurfaceMode(mode);
        requestRender();
      },
      setTreesVisible: (visible) => {
        if (campusScene) {
          campusScene.treesGroup.visible = visible;
          requestRender();
        }
      },
      setAutoRotate: (enabled) => {
        autoRotateEnabled = enabled;
        controls.autoRotate = enabled && !isSoftwareGl;
        requestRender();
      },
    };

    // Trigger initial render
    requestRender();

    return () => {
      disposed = true;
      bridgeRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
      if (waitId) window.clearTimeout(waitId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      campusScene?.dispose();
      materialLibrary.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handlePresetClick = (presetId: CameraPresetId) => {
    setActivePreset(presetId);
    bridgeRef.current?.flyToPreset(presetId);
  };

  const handleHeightChange = (val: number) => {
    setHeightScale(val);
    bridgeRef.current?.setHeightScale(val);
  };

  const handleSunChange = (val: number) => {
    setSunAngle(val);
    bridgeRef.current?.setSunAngle(val);
  };

  const handleSurfaceToggle = (mode: 'satellite' | 'clay') => {
    setSurfaceMode(mode);
    bridgeRef.current?.setSurfaceMode(mode);
  };

  const handleTreesToggle = () => {
    const next = !treesVisible;
    setTreesVisible(next);
    bridgeRef.current?.setTreesVisible(next);
  };

  const handleAutoRotateToggle = () => {
    const next = !autoRotate;
    setAutoRotate(next);
    bridgeRef.current?.setAutoRotate(next);
  };

  const handleClearSelection = () => {
    setSelectedBuilding(null);
    bridgeRef.current?.selectBuilding(null);
  };

  const handleResetView = () => {
    setHeightScale(1.25);
    setSunAngle(52);
    setSurfaceMode('satellite');
    setTreesVisible(true);
    setAutoRotate(false);
    setSelectedBuilding(null);
    setActivePreset('overview');
    bridgeRef.current?.setHeightScale(1.25);
    bridgeRef.current?.setSunAngle(52);
    bridgeRef.current?.setSurfaceMode('satellite');
    bridgeRef.current?.setTreesVisible(true);
    bridgeRef.current?.setAutoRotate(false);
    bridgeRef.current?.selectBuilding(null);
    bridgeRef.current?.flyToPreset('overview');
  };

  return (
    <div className="relative w-full h-full bg-[#111319] overflow-hidden select-none">
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* Subtle loading indicator while high-res satellite slab texture binds */}
      {!textureReady && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#111319]/80 z-30">
          <div className="rounded-xl bg-[#161922] border border-white/10 px-5 py-3 text-sm text-zinc-200 shadow-2xl">
            جاري قص حدود الجامعة ورفع المباني ثلاثية الأبعاد...
          </div>
        </div>
      )}

      {/* Top-Right Compact Identity Header (No backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-4 right-4 z-20 flex flex-col items-end gap-2">
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl bg-[#141720]/95 border border-white/12 px-4 py-2.5 shadow-xl">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300 shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="text-right">
            <h1 className="text-sm md:text-base font-bold text-zinc-100 leading-tight">
              جامعة شرق العاصمة · مجسم 3D مقصوص
            </h1>
            <p
              className="text-[11px] text-zinc-400 font-mono-tabular mt-0.5"
              dir="ltr"
            >
              University of East Capital · {CAMPUS_BUILDINGS.length} Raised 3D
              Structures
            </p>
          </div>
        </div>
      </div>

      {/* Top-Left Switcher to Live Google Maps + Selected Building Architectural Spec Card */}
      <div className="pointer-events-none absolute top-4 left-4 z-20 flex flex-col items-start gap-2.5 max-w-[300px]">
        {onSwitchToGoogleMaps && (
          <button
            type="button"
            onClick={onSwitchToGoogleMaps}
            className="pointer-events-auto flex items-center gap-2 rounded-xl bg-[#141720]/95 hover:bg-[#1b202d] border border-white/15 px-3.5 py-2 text-xs font-semibold text-zinc-200 transition-colors shadow-xl cursor-pointer"
          >
            <MapIcon className="w-4 h-4 text-amber-400 shrink-0" />
            <span>خريطة Google 3D الحية</span>
          </button>
        )}

        {selectedBuilding && (
          <div className="pointer-events-auto w-full rounded-xl bg-[#141720]/95 border border-amber-400/35 p-3.5 shadow-2xl text-right">
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={handleClearSelection}
                aria-label="إغلاق تفاصيل المبنى"
                className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="flex-1">
                <span className="inline-block text-[10px] font-semibold text-amber-300 mb-0.5">
                  {selectedBuilding.zoneAr}
                </span>
                <h2 className="text-sm font-bold text-zinc-100 leading-snug">
                  {selectedBuilding.nameAr}
                </h2>
                <p className="text-[11px] text-zinc-400" dir="ltr">
                  {selectedBuilding.nameEn}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 mt-3 pt-2.5 border-t border-white/10 text-center">
              <div className="rounded-lg bg-white/[0.04] px-1.5 py-1.5">
                <div className="text-[10px] text-zinc-400">الأدوار</div>
                <div className="text-xs font-bold text-zinc-100 font-mono-tabular">
                  {selectedBuilding.floors}
                </div>
              </div>
              <div className="rounded-lg bg-white/[0.04] px-1.5 py-1.5">
                <div className="text-[10px] text-zinc-400">الارتفاع</div>
                <div
                  className="text-xs font-bold text-amber-300 font-mono-tabular"
                  dir="ltr"
                >
                  {Math.round(
                    selectedBuilding.estimatedHeightMeters *
                      Math.max(0.2, heightScale)
                  )}
                  m
                </div>
              </div>
              <div className="rounded-lg bg-white/[0.04] px-1.5 py-1.5">
                <div className="text-[10px] text-zinc-400">المساحة</div>
                <div
                  className="text-xs font-bold text-zinc-100 font-mono-tabular"
                  dir="ltr"
                >
                  {selectedBuilding.footprintAreaSqm.toLocaleString()}m²
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => bridgeRef.current?.focusBuilding(selectedBuilding.id)}
              className="mt-2.5 w-full flex items-center justify-center gap-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/35 py-1.5 text-xs font-semibold text-amber-200 transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>تقريب الكاميرا على المبنى</span>
            </button>
          </div>
        )}
      </div>

      {/* Collapsible Bottom-Center Architectural Control Dock (Zero side panels, no backdrop-blur) */}
      <div className="pointer-events-none absolute bottom-4 inset-x-4 z-20 flex flex-col items-center">
        <div className="pointer-events-auto flex flex-col items-center max-w-[920px] w-full">
          {/* Collapse / Expand Toggle Handle */}
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            className="mb-1.5 flex items-center gap-1.5 rounded-lg bg-[#141720]/95 hover:bg-[#1c212e] border border-white/15 px-3 py-1 text-[11px] font-semibold text-zinc-200 shadow-lg transition-colors cursor-pointer"
          >
            {dockOpen ? (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-amber-400" />
                <span>إخفاء أدوات التحكم (H)</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
                <span>إظهار أدوات المجسم 3D (H)</span>
              </>
            )}
          </button>

          {dockOpen && (
            <div className="w-full rounded-2xl bg-[#141720]/95 border border-white/12 px-4 py-3 shadow-2xl space-y-3">
              {/* Row 1: Camera View Presets */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-zinc-400 ml-1">
                    <Compass className="w-3.5 h-3.5 text-amber-400" />
                    <span>زوايا الكاميرا:</span>
                  </span>
                  {CAMERA_PRESETS.map((preset) => {
                    const isActive = activePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handlePresetClick(preset.id)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-amber-500 text-zinc-950 shadow-sm'
                            : 'bg-white/[0.06] text-zinc-200 hover:bg-white/[0.12]'
                        }`}
                      >
                        {preset.labelAr}
                      </button>
                    );
                  })}
                </div>

                {/* Reset button */}
                <button
                  type="button"
                  onClick={handleResetView}
                  title="إعادة ضبط المنظور"
                  className="flex items-center gap-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>إعادة ضبط</span>
                </button>
              </div>

              {/* Row 2: Height Extrusion Slider, Sun Angle Slider, & Mode Toggles */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/10">
                {/* 3D Building Height Multiplier */}
                <div className="flex items-center gap-2.5 min-w-[205px] flex-1">
                  <Building2 className="w-4 h-4 text-amber-400 shrink-0" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="text-zinc-300 font-medium">
                        رفع المباني 3D
                      </span>
                      <span
                        className="font-mono-tabular text-amber-300 font-semibold"
                        dir="ltr"
                      >
                        {heightScale.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={2.2}
                      step={0.05}
                      value={heightScale}
                      onChange={(e) =>
                        handleHeightChange(parseFloat(e.target.value))
                      }
                      aria-label="ارتفاع المباني ثلاثية الأبعاد"
                      className="studio-slider w-full"
                    />
                  </div>
                </div>

                {/* Real-time Sun & Shadows */}
                <div className="flex items-center gap-2.5 min-w-[195px] flex-1">
                  <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="text-zinc-300 font-medium">
                        الشمس والظلال
                      </span>
                      <span
                        className="font-mono-tabular text-zinc-300"
                        dir="ltr"
                      >
                        {sunAngle}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={165}
                      step={1}
                      value={sunAngle}
                      onChange={(e) =>
                        handleSunChange(parseInt(e.target.value, 10))
                      }
                      aria-label="زاوية الشمس والظلال"
                      className="studio-slider w-full"
                    />
                  </div>
                </div>

                {/* Surface Material & Scene Toggles */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="flex items-center rounded-lg bg-white/[0.06] p-0.5">
                    <button
                      type="button"
                      onClick={() => handleSurfaceToggle('satellite')}
                      className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        surfaceMode === 'satellite'
                          ? 'bg-amber-500 text-zinc-950'
                          : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>قمر صناعي</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSurfaceToggle('clay')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        surfaceMode === 'clay'
                          ? 'bg-amber-500 text-zinc-950'
                          : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      مجسم أبيض
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleTreesToggle}
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-colors cursor-pointer ${
                      treesVisible
                        ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                        : 'bg-white/[0.05] border-white/10 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Trees className="w-3.5 h-3.5" />
                    <span>الأشجار 3D</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAutoRotateToggle}
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-colors cursor-pointer ${
                      autoRotate
                        ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                        : 'bg-white/[0.05] border-white/10 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>دوران 360°</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
