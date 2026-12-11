import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Camera,
  Download,
  ImagePlus,
  Move,
  RotateCcw,
  Ruler,
  Sliders,
  Video,
  VideoOff,
} from 'lucide-react';
import {
  STUDIO_FINISHES,
  buildFurnitureStudioPlan,
  createDefaultStudioSpec,
  getStudioFinish,
  type BoxPart3D,
} from '../../calculations/furnitureStudio';
import { formatMeasure, fromMm } from '../../calculations/units';
import { useI18n } from '../../i18n/I18nContext';
import type {
  MaterialPreset,
  StudioFinishId,
  StudioFurnitureType,
  StudioSpec,
} from '../../types/karumate';
import {
  clampArOffset,
  computeArCameraDistanceMeters,
  computeCalibratedFootprintPx,
  computePixelsPerMeter,
} from '../../utils/arCalibration';
import {
  createSoftFloorContactTexture,
  createStudioMaterialBundle,
  type StudioMaterialBundle,
} from '../../utils/studio3dMaterials';

interface ArFurniturePlacementPanelProps {
  presets: MaterialPreset[];
  initialSpec?: StudioSpec | null;
}

type BackgroundSource = 'room_preset' | 'camera' | 'photo';

const AR_FURNITURE_TYPES: StudioFurnitureType[] = [
  'wardrobe',
  'kitchen_cupboard',
  'office_table',
  'tv_cabinet',
  'bookshelf',
  'drawer_chest',
  'shoe_rack',
  'bed',
];

function probeSoftwareWebGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

/**
 * Generates an inline SVG room scene (warm plaster wall, ceramic/teak baseboard, timber plank floor,
 * and a standard 210cm doorway outline on the left for intuitive scale calibration).
 */
function createSampleRoomDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720">
    <defs>
      <linearGradient id="wallGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#F2ECE2"/>
        <stop offset="100%" stop-color="#E4DACB"/>
      </linearGradient>
      <linearGradient id="floorGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#C8A984"/>
        <stop offset="100%" stop-color="#A8825B"/>
      </linearGradient>
    </defs>
    <rect x="0" y="0" width="1200" height="468" fill="url(#wallGrad)"/>
    <polygon points="0,468 1200,468 1200,720 0,720" fill="url(#floorGrad)"/>
    <rect x="0" y="454" width="1200" height="16" fill="#78583B" opacity="0.72"/>
    <!-- Perspective floor planks -->
    <g stroke="#805D3D" stroke-width="1.5" opacity="0.32">
      <line x1="600" y1="470" x2="600" y2="720"/>
      <line x1="480" y1="470" x2="310" y2="720"/>
      <line x1="360" y1="470" x2="40" y2="720"/>
      <line x1="220" y1="470" x2="-240" y2="720"/>
      <line x1="720" y1="470" x2="890" y2="720"/>
      <line x1="840" y1="470" x2="1160" y2="720"/>
      <line x1="980" y1="470" x2="1440" y2="720"/>
      <line x1="0" y1="530" x2="1200" y2="530"/>
      <line x1="0" y1="602" x2="1200" y2="602"/>
    </g>
    <!-- Standard 210cm doorway on left for scale visual cue -->
    <rect x="78" y="112" width="155" height="342" fill="#D5C6B4" stroke="#6E4E34" stroke-width="7"/>
    <circle cx="215" cy="290" r="5" fill="#4A2E17"/>
    <!-- Subtle wall window highlight -->
    <rect x="920" y="110" width="195" height="175" fill="#FAF7F2" stroke="#B6A591" stroke-width="6" rx="3"/>
    <line x1="1017" y1="110" x2="1017" y2="285" stroke="#B6A591" stroke-width="4"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const ArFurniturePlacementPanel: React.FC<ArFurniturePlacementPanelProps> = ({
  presets,
  initialSpec,
}) => {
  const { t } = useI18n();

  const sheetPresets = useMemo(() => presets.filter((p) => p.unitType === 'sheet'), [presets]);
  const defaultMainPreset =
    sheetPresets.find((p) => p.thicknessMm === 18)?.id ?? sheetPresets[0]?.id ?? presets[0]?.id ?? '';
  const defaultBackPreset = sheetPresets.find((p) => p.thicknessMm <= 12)?.id ?? defaultMainPreset;

  const [spec, setSpec] = useState<StudioSpec>(() =>
    initialSpec
      ? { ...initialSpec }
      : createDefaultStudioSpec('wardrobe', 'cm', defaultMainPreset, defaultBackPreset, 10)
  );

  // Sync if user clicked "Preview in AR" from AI Design Assistant
  useEffect(() => {
    if (initialSpec) {
      setSpec({ ...initialSpec });
    }
  }, [initialSpec]);

  const [bgSource, setBgSource] = useState<BackgroundSource>('room_preset');
  const [roomPhotoUrl, setRoomPhotoUrl] = useState<string>('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');

  // Calibrated real-world scale controls
  const [showCalibBar, setShowCalibBar] = useState(true);
  const [refPixelLength, setRefPixelLength] = useState(195);
  const [refRealCm, setRefRealCm] = useState(210);
  const [cameraFovDeg, setCameraFovDeg] = useState(44);
  const [viewportSize, setViewportSize] = useState({ width: 800, height: 460 });

  // Furniture placement transforms in room space
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(-0.14);
  const [rotationDeg, setRotationDeg] = useState(-18);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [webglReady, setWebglReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const roomImgRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const dragStateRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const sampleRoomUrl = useMemo(() => createSampleRoomDataUrl(), []);
  const activeBgImageUrl = bgSource === 'photo' && roomPhotoUrl ? roomPhotoUrl : sampleRoomUrl;

  const plan = useMemo(() => buildFurnitureStudioPlan(spec, { presets }), [spec, presets]);

  const pixelsPerMeter = useMemo(
    () => computePixelsPerMeter({ referencePixelLength: refPixelLength, referenceRealCm: refRealCm }),
    [refPixelLength, refRealCm]
  );

  const cameraDistanceM = useMemo(
    () =>
      computeArCameraDistanceMeters({
        viewportHeightPx: viewportSize.height,
        pixelsPerMeter,
        cameraFovDeg,
      }),
    [viewportSize.height, pixelsPerMeter, cameraFovDeg]
  );

  const footprintPx = useMemo(
    () =>
      computeCalibratedFootprintPx({
        widthMm: plan.dimensionsMm.widthMm,
        heightMm: plan.dimensionsMm.heightMm,
        pixelsPerMeter,
      }),
    [plan.dimensionsMm.widthMm, plan.dimensionsMm.heightMm, pixelsPerMeter]
  );

  const sceneRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    furnitureGroup: THREE.Group;
    placementRoot: THREE.Group;
    contactPlane: THREE.Mesh;
    materials: StudioMaterialBundle | null;
    isSoftwareGl: boolean;
    requestRender: () => void;
  } | null>(null);

  // Stop live camera stream helper
  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const handleStartCamera = async () => {
    setCameraError('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(t('ar.cameraUnsupported'));
      return;
    }
    try {
      stopCameraStream();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setBgSource('camera');
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch {
      setCameraError(t('ar.cameraDenied'));
      setBgSource('room_preset');
    }
  };

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  // Initialize transparent WebGL overlay scene
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const isSoftwareGl = probeSoftwareWebGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const width = Math.max(300, host.clientWidth);
    const height = Math.max(260, host.clientHeight);
    setViewportSize({ width, height });

    const camera = new THREE.PerspectiveCamera(cameraFovDeg, width / height, 0.05, 50);

    const hemi = new THREE.HemisphereLight('#F8FAFC', '#78624D', 0.62);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight('#FFF6E8', 1.32);
    keyLight.position.set(2.8, 4.6, 3.5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#E6EEFA', 0.48);
    rimLight.position.set(-2.6, 2.0, -2.5);
    scene.add(rimLight);

    const placementRoot = new THREE.Group();
    scene.add(placementRoot);

    const contactTex = createSoftFloorContactTexture();
    const contactGeo = new THREE.PlaneGeometry(1, 1);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
    });
    const contactPlane = new THREE.Mesh(contactGeo, contactMat);
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.002;
    placementRoot.add(contactPlane);

    const furnitureGroup = new THREE.Group();
    placementRoot.add(furnitureGroup);

    renderer.setSize(width, height, false);

    let rafId: number | null = null;
    const renderNow = () => {
      rafId = null;
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        renderer.getContext().finish();
      }
    };

    const requestRender = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(renderNow);
      }
    };

    sceneRef.current = {
      renderer,
      scene,
      camera,
      furnitureGroup,
      placementRoot,
      contactPlane,
      materials: null,
      isSoftwareGl,
      requestRender,
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(280, Math.round(entry.contentRect.width));
      const h = Math.max(260, Math.round(entry.contentRect.height));
      setViewportSize({ width: w, height: h });
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    });
    ro.observe(host);

    setWebglReady(true);
    requestRender();

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      furnitureGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      sceneRef.current?.materials?.dispose();
      contactGeo.dispose();
      contactMat.dispose();
      contactTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update calibrated camera & placement transform whenever slider/drag changes
  useEffect(() => {
    const st = sceneRef.current;
    if (!st) return;

    const hM = Math.max(0.4, plan.dimensionsMm.heightMm / 1000);
    st.camera.fov = cameraFovDeg;
    st.camera.updateProjectionMatrix();
    st.camera.position.set(0, Math.max(0.95, hM * 0.56), cameraDistanceM);
    st.camera.lookAt(0, Math.max(0.45, hM * 0.36), 0);

    st.placementRoot.position.set(offsetX, offsetY, 0);
    st.placementRoot.rotation.y = (rotationDeg * Math.PI) / 180;
    st.requestRender();
  }, [cameraDistanceM, cameraFovDeg, offsetX, offsetY, rotationDeg, plan.dimensionsMm.heightMm]);

  // Rebuild 3D geometry when furniture plan, finish, or doorsOpen changes
  useEffect(() => {
    const st = sceneRef.current;
    if (!st) return;

    while (st.furnitureGroup.children.length > 0) {
      const child = st.furnitureGroup.children[0];
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      st.furnitureGroup.remove(child);
    }
    st.materials?.dispose();

    if (!plan.valid) {
      st.requestRender();
      return;
    }

    const finishDef = getStudioFinish(spec.finishId);
    const mats = createStudioMaterialBundle(finishDef, st.renderer.capabilities.getMaxAnisotropy());
    st.materials = mats;

    const footW = (plan.dimensionsMm.widthMm / 1000) * 1.38;
    const footD = (plan.dimensionsMm.depthMm / 1000) * 1.55;
    st.contactPlane.scale.set(Math.max(0.65, footW), Math.max(0.65, footD), 1);

    const doorHandlesById = new Map<string, BoxPart3D>();
    for (const b of plan.boxes3d) {
      if (b.id.startsWith('door-handle-')) {
        doorHandlesById.set(b.id.replace('door-handle-', 'door-'), b);
      }
    }

    for (const part of plan.boxes3d) {
      if (part.id.startsWith('door-handle-')) continue;

      const wM = Math.max(0.004, part.wMm / 1000);
      const hM = Math.max(0.004, part.hMm / 1000);
      const dM = Math.max(0.004, part.dMm / 1000);
      const cx = part.xMm / 1000;
      const cy = part.yMm / 1000;
      const cz = part.zMm / 1000 + (doorsOpen && part.drawerPullZMm ? part.drawerPullZMm / 1000 : 0);

      const chooseMaterial = () => {
        if (part.role === 'rod') return mats.rodMaterial;
        if (part.role === 'handle') return mats.handleMaterial;
        if (part.role === 'back') return mats.backMaterial;
        if (part.role === 'leg') return mats.legMaterial;
        return mats.panelMaterial;
      };

      if (part.role === 'door' && part.hingeSide) {
        const pivotOffsetX = part.hingeSide === 'left' ? -wM / 2 : wM / 2;
        const pivotGroup = new THREE.Group();
        pivotGroup.position.set(cx + pivotOffsetX, cy, cz);
        pivotGroup.rotation.y = doorsOpen
          ? (part.hingeSide === 'left' ? -1 : 1) * (Math.PI * 0.4)
          : 0;

        const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(wM, hM, dM), mats.panelMaterial);
        doorMesh.position.set(-pivotOffsetX, 0, 0);
        pivotGroup.add(doorMesh);

        const hPart = doorHandlesById.get(part.id);
        if (hPart) {
          const handleMesh = new THREE.Mesh(
            new THREE.BoxGeometry(
              Math.max(0.008, hPart.wMm / 1000),
              Math.max(0.02, hPart.hMm / 1000),
              Math.max(0.01, hPart.dMm / 1000)
            ),
            mats.handleMaterial
          );
          handleMesh.position.set(
            hPart.xMm / 1000 - (cx + pivotOffsetX),
            hPart.yMm / 1000 - cy,
            hPart.zMm / 1000 - cz
          );
          pivotGroup.add(handleMesh);
        }

        st.furnitureGroup.add(pivotGroup);
        continue;
      }

      let geometry: THREE.BufferGeometry;
      let meshRotationY = 0;
      let meshRotationZ = 0;
      if (part.isCylinder) {
        const radius = Math.max(0.006, hM / 2);
        geometry = new THREE.CylinderGeometry(radius, radius, wM, 20);
        if (part.cylinderAxis === 'x') meshRotationZ = Math.PI / 2;
      } else if (part.role === 'leg' && (part.taperBottomRatio ?? 1) < 0.99) {
        const topR = Math.max(wM, dM) * 0.707;
        const botR = topR * (part.taperBottomRatio ?? 0.6);
        geometry = new THREE.CylinderGeometry(topR, botR, hM, 4);
        meshRotationY = Math.PI / 4;
      } else {
        geometry = new THREE.BoxGeometry(wM, hM, dM);
      }

      const mesh = new THREE.Mesh(geometry, chooseMaterial());
      mesh.position.set(cx, cy, cz);
      mesh.rotation.y = meshRotationY;
      mesh.rotation.z = meshRotationZ;
      st.furnitureGroup.add(mesh);
    }

    st.requestRender();
  }, [plan, spec.finishId, doorsOpen]);

  const handleRoomPhotoUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        stopCameraStream();
        setRoomPhotoUrl(reader.result);
        setBgSource('photo');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCaptureSnapshot = () => {
    const st = sceneRef.current;
    const stage = stageRef.current;
    if (!st || !stage) return;

    const w = viewportSize.width;
    const h = viewportSize.height;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = w;
    outCanvas.height = h;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#EFE9DF';
    ctx.fillRect(0, 0, w, h);

    if (bgSource === 'camera' && videoRef.current && videoRef.current.readyState >= 2) {
      ctx.drawImage(videoRef.current, 0, 0, w, h);
    } else if (roomImgRef.current && roomImgRef.current.complete) {
      ctx.drawImage(roomImgRef.current, 0, 0, w, h);
    }

    st.renderer.render(st.scene, st.camera);
    ctx.drawImage(st.renderer.domElement, 0, 0, w, h);

    const dataUrl = outCanvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `karumate-ar-${spec.furnitureType}.png`;
    a.click();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offsetX,
      origY: offsetY,
    };
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    const dxMeters = (e.clientX - dragStateRef.current.startX) / Math.max(40, pixelsPerMeter);
    const dyMeters = -(e.clientY - dragStateRef.current.startY) / Math.max(40, pixelsPerMeter);
    setOffsetX(clampArOffset(dragStateRef.current.origX + dxMeters, 2.2));
    setOffsetY(clampArOffset(dragStateRef.current.origY + dyMeters, 1.2));
  };

  const handlePointerUp = () => {
    dragStateRef.current.active = false;
  };

  return (
    <div className="space-y-5">
      {/* Controls & Background Source Strip */}
      <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
              {t('ar.badge')}
            </p>
            <h3 className="font-display text-xl font-bold text-[#231F1D]">{t('ar.title')}</h3>
            <p className="mt-1 text-sm text-[#5C524A]">{t('ar.subtitle')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleStartCamera()}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                bgSource === 'camera' && cameraActive
                  ? 'bg-[#D97706] text-white'
                  : 'border border-[#D0C3B4] bg-white text-[#231F1D] hover:bg-[#F3ECE2]'
              }`}
            >
              {cameraActive ? <Video className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
              <span>{cameraActive ? t('ar.cameraOn') : t('ar.useCamera')}</span>
            </button>

            {cameraActive && (
              <button
                type="button"
                onClick={() => {
                  stopCameraStream();
                  setBgSource('room_preset');
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
              >
                <VideoOff className="h-4 w-4" />
                <span>{t('ar.stopCamera')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                stopCameraStream();
                setBgSource('room_preset');
              }}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                bgSource === 'room_preset'
                  ? 'bg-[#231F1D] text-white'
                  : 'border border-[#D0C3B4] bg-white text-[#231F1D] hover:bg-[#F3ECE2]'
              }`}
            >
              <span>{t('ar.sampleRoom')}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => handleRoomPhotoUpload(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                bgSource === 'photo'
                  ? 'bg-[#231F1D] text-white'
                  : 'border border-[#D0C3B4] bg-white text-[#231F1D] hover:bg-[#F3ECE2]'
              }`}
            >
              <ImagePlus className="h-4 w-4" />
              <span>{t('ar.uploadRoomPhoto')}</span>
            </button>
          </div>
        </div>

        {cameraError && (
          <div
            role="status"
            className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900"
          >
            {cameraError}
          </div>
        )}

        {/* AR Viewport + Calibration Stage */}
        <div
          ref={stageRef}
          className="relative h-[420px] sm:h-[480px] w-full overflow-hidden rounded-2xl border border-[#D0C3B4] bg-[#EFE9DF] select-none"
          data-ar-ready={webglReady ? 'true' : 'false'}
          data-ar-px-per-meter={pixelsPerMeter}
        >
          {/* Layer 1: Live Video or Room Photo/Scene */}
          {bgSource === 'camera' && cameraActive ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <img
              ref={roomImgRef}
              src={activeBgImageUrl}
              alt="Calibrated room scene for AR furniture placement"
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}

          {/* Layer 2: Transparent Three.js Furniture Canvas */}
          <div
            ref={canvasHostRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="absolute inset-0 cursor-grab active:cursor-grabbing touch-none"
          />

          {/* Layer 3: Calibrated Reference Dimension Ruler Bar */}
          {showCalibBar && (
            <div
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 flex flex-col items-center gap-1"
              aria-hidden="true"
            >
              <div className="rounded bg-[#231F1D]/90 px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#F59E0B] shadow">
                Ref: {refRealCm} cm
              </div>
              <div
                className="w-1.5 rounded-full bg-[#F59E0B] ring-2 ring-[#231F1D]/80 shadow"
                style={{ height: `${Math.min(340, Math.max(40, refPixelLength))}px` }}
              />
            </div>
          )}

          {/* Top Dimension & Scale HUD */}
          <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
            <div className="rounded-xl bg-[#231F1D]/90 px-3 py-1.5 text-xs text-[#FAF7F2] shadow">
              <span className="font-semibold text-[#F59E0B]">
                {spec.name || t(`studio.type.${spec.furnitureType}`)}
              </span>
              <span className="mx-2 text-[#8A7D70]">|</span>
              <span className="font-mono-num">
                {Math.round(fromMm(plan.dimensionsMm.widthMm, 'cm'))} ×{' '}
                {Math.round(fromMm(plan.dimensionsMm.heightMm, 'cm'))} ×{' '}
                {Math.round(fromMm(plan.dimensionsMm.depthMm, 'cm'))} cm
              </span>
              <span className="mx-2 text-[#8A7D70]">|</span>
              <span className="font-mono-num text-[#C4B7A6]">
                ~{footprintPx.widthPx}×{footprintPx.heightPx}px ({pixelsPerMeter} px/m)
              </span>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowCalibBar((v) => !v)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#231F1D]/90 px-2.5 text-[11px] font-semibold text-[#FAF7F2] hover:bg-[#322C29]"
              >
                <Ruler className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span>{showCalibBar ? t('ar.hideRefBar') : t('ar.showRefBar')}</span>
              </button>
              <button
                type="button"
                onClick={handleCaptureSnapshot}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#D97706] px-3 text-[11px] font-semibold text-white hover:bg-[#B45309]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t('ar.saveSnapshot')}</span>
              </button>
            </div>
          </div>

          {/* Bottom Drag Hint */}
          <div className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-lg bg-[#231F1D]/85 px-2.5 py-1 text-[11px] font-medium text-[#FAF7F2]">
            <Move className="h-3.5 w-3.5 text-[#F59E0B]" />
            <span>{t('ar.dragHint')}</span>
          </div>

          {contextLost && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#FAF7F2]/90 p-6 text-center">
              <p className="text-sm font-semibold text-[#231F1D]">{t('studio.webglLost')}</p>
            </div>
          )}
        </div>

        {/* Calibration + Furniture Parameters Controls */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 pt-1">
          {/* Scale Calibration Panel */}
          <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-4 space-y-3 lg:col-span-6">
            <div className="flex items-center justify-between">
              <p className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-[#231F1D]">
                <Sliders className="h-4 w-4 text-[#B45309]" />
                <span>{t('ar.calibrationTitle')}</span>
              </p>
              <button
                type="button"
                onClick={() => {
                  setOffsetX(0);
                  setOffsetY(-0.14);
                  setRotationDeg(-18);
                  setRefPixelLength(195);
                  setRefRealCm(210);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B45309] hover:underline"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t('ar.resetPose')}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#4A2E17]">
                  {t('ar.knownRefHeight')}
                </span>
                <input
                  type="number"
                  min={20}
                  max={500}
                  value={refRealCm}
                  onChange={(e) => {
                    const n = Number.parseFloat(e.target.value);
                    if (Number.isFinite(n) && n >= 20) setRefRealCm(n);
                  }}
                  className="font-mono-num min-h-[38px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2.5 text-sm font-semibold text-[#231F1D]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#4A2E17]">
                  {t('ar.refBarPx')} ({refPixelLength} px)
                </span>
                <input
                  type="range"
                  min={60}
                  max={360}
                  value={refPixelLength}
                  onChange={(e) => setRefPixelLength(Number.parseInt(e.target.value, 10))}
                  className="w-full accent-[#D97706] cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#4A2E17]">
                  {t('ar.rotateLabel')} ({rotationDeg}°)
                </span>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={rotationDeg}
                  onChange={(e) => setRotationDeg(Number.parseInt(e.target.value, 10))}
                  className="w-full accent-[#D97706] cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#4A2E17]">
                  {t('ar.cameraFov')} ({cameraFovDeg}°)
                </span>
                <input
                  type="range"
                  min={28}
                  max={72}
                  value={cameraFovDeg}
                  onChange={(e) => setCameraFovDeg(Number.parseInt(e.target.value, 10))}
                  className="w-full accent-[#D97706] cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* Quick Furniture Model & Finish Selector */}
          <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-4 space-y-3 lg:col-span-6">
            <p className="font-display text-sm font-bold text-[#231F1D]">
              {t('ar.furnitureModelTitle')}
            </p>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className="col-span-2 block space-y-1">
                <span className="text-xs font-semibold text-[#4A2E17]">{t('ar.furnitureType')}</span>
                <select
                  value={spec.furnitureType}
                  onChange={(e) =>
                    setSpec(
                      createDefaultStudioSpec(
                        e.target.value as StudioFurnitureType,
                        'cm',
                        defaultMainPreset,
                        defaultBackPreset,
                        10
                      )
                    )
                  }
                  className="min-h-[38px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2.5 text-xs font-semibold text-[#231F1D]"
                >
                  {AR_FURNITURE_TYPES.map((ft) => (
                    <option key={ft} value={ft}>
                      {t(`studio.type.${ft}`)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#4A2E17]">W ({spec.unit})</span>
                <input
                  type="number"
                  step="any"
                  min={1}
                  value={spec.width}
                  onChange={(e) => {
                    const n = Number.parseFloat(e.target.value);
                    if (Number.isFinite(n) && n > 0) setSpec((p) => ({ ...p, width: n }));
                  }}
                  className="font-mono-num min-h-[38px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2 text-sm text-[#231F1D]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#4A2E17]">H ({spec.unit})</span>
                <input
                  type="number"
                  step="any"
                  min={1}
                  value={spec.height}
                  onChange={(e) => {
                    const n = Number.parseFloat(e.target.value);
                    if (Number.isFinite(n) && n > 0) setSpec((p) => ({ ...p, height: n }));
                  }}
                  className="font-mono-num min-h-[38px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2 text-sm text-[#231F1D]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-semibold text-[#4A2E17]">
                  {t('studio.materialFinish')}:
                </span>
                {STUDIO_FINISHES.map((fin) => {
                  const active = fin.id === spec.finishId;
                  return (
                    <button
                      key={fin.id}
                      type="button"
                      onClick={() => setSpec((p) => ({ ...p, finishId: fin.id as StudioFinishId }))}
                      title={t(fin.labelKey)}
                      aria-label={t(fin.labelKey)}
                      className={`h-6 w-6 rounded-full border-2 transition-transform ${
                        active ? 'scale-110 border-[#D97706]' : 'border-[#D0C3B4]'
                      }`}
                      style={{ backgroundColor: fin.baseHex }}
                    />
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setDoorsOpen((d) => !d)}
                className="min-h-[34px] rounded-lg border border-[#D0C3B4] bg-white px-3 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
              >
                {doorsOpen ? t('studio.closeDoors') : t('studio.openDoors')}
              </button>
            </div>

            <p className="text-[11px] text-[#5C524A]">
              {t('ar.calibratedNote')}:{' '}
              <span className="font-mono-num font-semibold text-[#231F1D]">
                {formatMeasure(cameraDistanceM, 2)} m
              </span>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
