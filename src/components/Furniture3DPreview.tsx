import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  DoorOpen,
  Layers,
  RotateCcw,
} from 'lucide-react';
import {
  STUDIO_FINISHES,
  getStudioFinish,
  type BoxPart3D,
  type StudioPlanResult,
} from '../calculations/furnitureStudio';
import type { StudioFinishId } from '../types/karumate';
import {
  createSoftFloorContactTexture,
  createStudioMaterialBundle,
  type StudioMaterialBundle,
} from '../utils/studio3dMaterials';
import { useI18n } from '../i18n/I18nContext';

interface Furniture3DPreviewProps {
  plan: StudioPlanResult;
  finishId: StudioFinishId;
  onChangeFinish: (finishId: StudioFinishId) => void;
}

type CameraPreset = 'iso' | 'front' | 'side' | 'top';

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

interface AnimatedPartEntry {
  node: THREE.Object3D;
  part: BoxPart3D;
  basePos: THREE.Vector3;
}

export const Furniture3DPreview: React.FC<Furniture3DPreviewProps> = ({
  plan,
  finishId,
  onChangeFinish,
}) => {
  const { t } = useI18n();
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [doorsOpen, setDoorsOpen] = useState(false);
  const [explodeFactor, setExplodeFactor] = useState(0);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPreset>('iso');
  const [contextLost, setContextLost] = useState(false);
  const [webglReady, setWebglReady] = useState(false);

  const doorsOpenTargetRef = useRef(0);
  const explodeTargetRef = useRef(0);
  doorsOpenTargetRef.current = doorsOpen ? 1 : 0;
  explodeTargetRef.current = explodeFactor;

  const sceneRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    furnitureGroup: THREE.Group;
    contactPlane: THREE.Mesh;
    materials: StudioMaterialBundle | null;
    animatedEntries: AnimatedPartEntry[];
    isSoftwareGl: boolean;
    currentOpen: number;
    currentExplode: number;
    cameraGoalPos: THREE.Vector3 | null;
    cameraGoalTarget: THREE.Vector3 | null;
    requestRender: () => void;
  } | null>(null);

  // Initialize Three.js WebGL scene once on mount
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = probeSoftwareWebGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.outline = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#EFE9DF');

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(260, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 40);
    camera.position.set(2.3, 1.65, 3.1);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 0.65;
    controls.maxDistance = 8.5;
    controls.target.set(0, 0.72, 0);

    // Three-point warm architectural workshop lighting
    const hemi = new THREE.HemisphereLight('#F2F6FF', '#8A735B', 0.68);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF5E6', 1.65);
    keyLight.position.set(3.2, 4.8, 3.8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 14;
      keyLight.shadow.camera.left = -2.4;
      keyLight.shadow.camera.right = 2.4;
      keyLight.shadow.camera.top = 2.6;
      keyLight.shadow.camera.bottom = -1.2;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#FFE4C4', 0.72);
    rimLight.position.set(-3.0, 2.4, -2.8);
    scene.add(rimLight);

    // Ground floor + soft radial contact shadow disc + subtle architectural grid
    const shadowPlaneGeo = new THREE.PlaneGeometry(14, 14);
    const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.16 });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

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
    scene.add(contactPlane);

    const grid = new THREE.GridHelper(6, 18, '#D2C6B8', '#E2D9CE');
    grid.position.y = 0.001;
    scene.add(grid);

    const furnitureGroup = new THREE.Group();
    scene.add(furnitureGroup);

    renderer.setSize(width, height, false);

    let rafId: number | null = null;
    let lastTime = performance.now();

    const afterDraw = () => {
      if (isSoftwareGl) {
        const gl = renderer.getContext();
        gl.finish();
      }
    };

    const tick = (now: number) => {
      rafId = null;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const st = sceneRef.current;
      if (!st) return;

      let needsMore = false;

      // Animate open doors / drawers smoothly
      const openDiff = doorsOpenTargetRef.current - st.currentOpen;
      if (Math.abs(openDiff) > 0.002) {
        st.currentOpen = THREE.MathUtils.damp(st.currentOpen, doorsOpenTargetRef.current, 10, dt);
        needsMore = true;
      } else {
        st.currentOpen = doorsOpenTargetRef.current;
      }

      // Animate exploded view smoothly
      const expDiff = explodeTargetRef.current - st.currentExplode;
      if (Math.abs(expDiff) > 0.002) {
        st.currentExplode = THREE.MathUtils.damp(st.currentExplode, explodeTargetRef.current, 12, dt);
        needsMore = true;
      } else {
        st.currentExplode = explodeTargetRef.current;
      }

      // Apply open & explode transforms to multi-part group entries
      for (const entry of st.animatedEntries) {
        const { node, part, basePos } = entry;
        const ex = st.currentExplode * 0.24;
        const dx = part.explodeVec[0] * ex;
        const dy = part.explodeVec[1] * ex;
        const dz = part.explodeVec[2] * ex + (part.drawerPullZMm ? (part.drawerPullZMm / 1000) * st.currentOpen : 0);
        node.position.set(basePos.x + dx, basePos.y + dy, basePos.z + dz);

        if (part.role === 'door' && part.hingeSide) {
          const swingAngle = (part.hingeSide === 'left' ? -1 : 1) * st.currentOpen * (Math.PI * 0.42);
          node.rotation.y = swingAngle;
        }
      }

      // Smooth camera preset glide
      if (st.cameraGoalPos && st.cameraGoalTarget) {
        camera.position.lerp(st.cameraGoalPos, Math.min(1, dt * 8));
        controls.target.lerp(st.cameraGoalTarget, Math.min(1, dt * 8));
        if (
          camera.position.distanceTo(st.cameraGoalPos) < 0.01 &&
          controls.target.distanceTo(st.cameraGoalTarget) < 0.01
        ) {
          camera.position.copy(st.cameraGoalPos);
          controls.target.copy(st.cameraGoalTarget);
          st.cameraGoalPos = null;
          st.cameraGoalTarget = null;
        } else {
          needsMore = true;
        }
      }

      if (controls.update()) {
        needsMore = true;
      }

      renderer.render(scene, camera);
      afterDraw();

      if (needsMore) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const requestRender = () => {
      if (rafId === null) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    sceneRef.current = {
      renderer,
      scene,
      camera,
      controls,
      furnitureGroup,
      contactPlane,
      materials: null,
      animatedEntries: [],
      isSoftwareGl,
      currentOpen: 0,
      currentExplode: 0,
      cameraGoalPos: null,
      cameraGoalTarget: null,
      requestRender,
    };

    const onControlStart = () => {
      if (sceneRef.current) {
        sceneRef.current.cameraGoalPos = null;
        sceneRef.current.cameraGoalTarget = null;
      }
    };
    const onControlChange = () => requestRender();

    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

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
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    });
    ro.observe(container);

    setWebglReady(true);
    requestRender();

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();

      // Dispose geometries & materials
      furnitureGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      sceneRef.current?.materials?.dispose();
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      contactGeo.dispose();
      contactMat.dispose();
      contactTex.dispose();
      grid.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
    };
  }, []);

  // Trigger render whenever open/explode UI state changes
  useEffect(() => {
    sceneRef.current?.requestRender();
  }, [doorsOpen, explodeFactor]);

  // Helper to orient camera nicely around current furniture bounding box
  const focusCameraPreset = (preset: CameraPreset, instant = false) => {
    const st = sceneRef.current;
    if (!st || !plan.valid) return;
    setActivePreset(preset);
    const wM = plan.dimensionsMm.widthMm / 1000;
    const hM = plan.dimensionsMm.heightMm / 1000;
    const dM = plan.dimensionsMm.depthMm / 1000;
    const maxDim = Math.max(wM * 1.05, hM * 1.16, dM * 1.05, 0.9);
    const dist = maxDim * 2.38;
    // Lower target slightly so the furniture shifts upward, leaving legs clearly above the bottom dock
    const target = new THREE.Vector3(0, hM * 0.28, 0);

    let pos: THREE.Vector3;
    if (preset === 'front') {
      pos = new THREE.Vector3(0, hM * 0.36, dist);
    } else if (preset === 'side') {
      pos = new THREE.Vector3(dist, hM * 0.36, 0.001);
    } else if (preset === 'top') {
      pos = new THREE.Vector3(0, dist * 1.15, 0.001);
    } else {
      pos = new THREE.Vector3(dist * 0.66, hM * 0.36 + dist * 0.28, dist * 0.88);
    }

    if (instant) {
      st.camera.position.copy(pos);
      st.controls.target.copy(target);
      st.cameraGoalPos = null;
      st.cameraGoalTarget = null;
      st.controls.update();
    } else {
      st.cameraGoalPos = pos;
      st.cameraGoalTarget = target;
    }
    st.requestRender();
  };

  // Rebuild 3D geometry & wood materials when plan or finish changes
  useEffect(() => {
    const st = sceneRef.current;
    if (!st) return;

    // Clean old meshes & materials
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
    st.animatedEntries = [];

    if (!plan.valid) {
      st.requestRender();
      return;
    }

    const finishDef = getStudioFinish(finishId);
    const mats = createStudioMaterialBundle(finishDef, st.renderer.capabilities.getMaxAnisotropy());
    st.materials = mats;

    // Resize contact shadow plane to fit footprint cleanly
    const footW = (plan.dimensionsMm.widthMm / 1000) * 1.45;
    const footD = (plan.dimensionsMm.depthMm / 1000) * 1.65;
    st.contactPlane.scale.set(Math.max(0.8, footW), Math.max(0.8, footD), 1);

    const doorHandlesById = new Map<string, BoxPart3D>();
    for (const b of plan.boxes3d) {
      if (b.id.startsWith('door-handle-')) {
        doorHandlesById.set(b.id.replace('door-handle-', 'door-'), b);
      }
    }

    for (const part of plan.boxes3d) {
      // Door handles are attached as children of their hinge-pivoted door group so they swing together!
      if (part.id.startsWith('door-handle-')) continue;

      const wM = Math.max(0.004, part.wMm / 1000);
      const hM = Math.max(0.004, part.hMm / 1000);
      const dM = Math.max(0.004, part.dMm / 1000);
      const cx = part.xMm / 1000;
      const cy = part.yMm / 1000;
      const cz = part.zMm / 1000;

      const chooseMaterial = () => {
        if (part.role === 'rod') return mats.rodMaterial;
        if (part.role === 'handle') return mats.handleMaterial;
        if (part.role === 'back') return mats.backMaterial;
        if (part.role === 'leg') return mats.legMaterial;
        return mats.panelMaterial;
      };

      if (part.role === 'door' && part.hingeSide) {
        // Create hinge-pivoted group at left or right edge
        const pivotOffsetX = part.hingeSide === 'left' ? -wM / 2 : wM / 2;
        const pivotGroup = new THREE.Group();
        pivotGroup.position.set(cx + pivotOffsetX, cy, cz);

        const doorGeo = new THREE.BoxGeometry(wM, hM, dM);
        const doorMesh = new THREE.Mesh(doorGeo, mats.panelMaterial);
        doorMesh.position.set(-pivotOffsetX, 0, 0);
        doorMesh.castShadow = !st.isSoftwareGl;
        doorMesh.receiveShadow = !st.isSoftwareGl;
        pivotGroup.add(doorMesh);

        // Attach handle if matched
        const hPart = doorHandlesById.get(part.id);
        if (hPart) {
          const hw = Math.max(0.008, hPart.wMm / 1000);
          const hh = Math.max(0.02, hPart.hMm / 1000);
          const hd = Math.max(0.01, hPart.dMm / 1000);
          const hRelX = hPart.xMm / 1000 - (cx + pivotOffsetX);
          const hRelY = hPart.yMm / 1000 - cy;
          const hRelZ = hPart.zMm / 1000 - cz;
          const handleGeo = new THREE.BoxGeometry(hw, hh, hd);
          const handleMesh = new THREE.Mesh(handleGeo, mats.handleMaterial);
          handleMesh.position.set(hRelX, hRelY, hRelZ);
          handleMesh.castShadow = !st.isSoftwareGl;
          pivotGroup.add(handleMesh);
        }

        st.furnitureGroup.add(pivotGroup);
        st.animatedEntries.push({
          node: pivotGroup,
          part,
          basePos: pivotGroup.position.clone(),
        });
        continue;
      }

      let geometry: THREE.BufferGeometry;
      let meshRotationY = 0;
      let meshRotationZ = 0;

      if (part.isCylinder) {
        const radius = Math.max(0.006, hM / 2);
        geometry = new THREE.CylinderGeometry(radius, radius, wM, 20);
        if (part.cylinderAxis === 'x') {
          meshRotationZ = Math.PI / 2;
        }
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
      mesh.castShadow = !st.isSoftwareGl;
      mesh.receiveShadow = !st.isSoftwareGl;

      st.furnitureGroup.add(mesh);
      st.animatedEntries.push({
        node: mesh,
        part,
        basePos: mesh.position.clone(),
      });
    }

    // Re-frame camera cleanly when furniture dimensions change substantially
    focusCameraPreset(activePreset, st.animatedEntries.length > 0 && st.camera.position.length() < 0.1);
    st.requestRender();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, finishId]);

  // Reframe nicely when furnitureType changes
  useEffect(() => {
    focusCameraPreset('iso', true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan.spec.furnitureType]);

  return (
    <div
      className="relative h-[420px] sm:h-[470px] w-full overflow-hidden rounded-xl border border-[#E5DDD2] bg-[#EFE9DF]"
      data-webgl-ready={webglReady ? 'true' : 'false'}
      data-studio-parts={plan.boxes3d.length}
      data-studio-material={finishId}
    >
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#FAF7F2]/90 p-6 text-center">
          <p className="text-sm font-semibold text-[#231F1D]">{t('studio.webglLost')}</p>
        </div>
      )}

      {/* Quiet bottom-left interaction hint (auto-clear concise copy) */}
      <div className="pointer-events-none absolute top-3 left-3 rounded-lg bg-[#231F1D]/85 px-2.5 py-1 text-[11px] font-medium text-[#FAF7F2]">
        {t('studio.orbitHint')}
      </div>

      {/* Collapsible Bottom Control Dock (solid dark surface, zero backdrop-blur over WebGL) */}
      <div className="absolute bottom-3 left-3 right-3 z-10">
        <div className="mx-auto max-w-2xl rounded-xl border border-[#3A332E] bg-[#231F1D] text-[#FAF7F2] shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
            {/* Camera Presets */}
            <div className="flex items-center gap-1">
              {(['iso', 'front', 'side', 'top'] as CameraPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => focusCameraPreset(preset)}
                  className={`min-h-[30px] rounded-md px-2.5 text-[11px] font-semibold transition-colors ${
                    activePreset === preset
                      ? 'bg-[#D97706] text-white'
                      : 'bg-[#322C29] text-[#DDD4C8] hover:text-white'
                  }`}
                >
                  {t(`studio.cam.${preset}`)}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setDoorsOpen(false);
                  setExplodeFactor(0);
                  focusCameraPreset('iso');
                }}
                aria-label={t('studio.cam.reset')}
                title={t('studio.cam.reset')}
                className="inline-flex min-h-[30px] items-center justify-center rounded-md bg-[#322C29] px-2 text-[#DDD4C8] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Interactive Actions + Collapse Toggle */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDoorsOpen((prev) => !prev)}
                className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-md px-2.5 text-[11px] font-semibold transition-colors ${
                  doorsOpen
                    ? 'bg-[#D97706] text-white'
                    : 'bg-[#322C29] text-[#DDD4C8] hover:text-white'
                }`}
              >
                <DoorOpen className="h-3.5 w-3.5" />
                <span>{doorsOpen ? t('studio.closeDoors') : t('studio.openDoors')}</span>
              </button>

              <button
                type="button"
                onClick={() => setDockCollapsed((c) => !c)}
                aria-label={dockCollapsed ? t('studio.expandControls') : t('studio.collapseControls')}
                className="inline-flex min-h-[30px] min-w-[30px] items-center justify-center rounded-md bg-[#322C29] text-[#DDD4C8] hover:text-white"
              >
                {dockCollapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {!dockCollapsed && (
            <div className="flex flex-col gap-2.5 border-t border-[#3A332E] px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              {/* Color / Wood Material Swatches */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-semibold text-[#C4B7A6]">{t('studio.materialFinish')}:</span>
                <div className="flex items-center gap-1.5">
                  {STUDIO_FINISHES.map((fin) => {
                    const active = fin.id === finishId;
                    return (
                      <button
                        key={fin.id}
                        type="button"
                        onClick={() => onChangeFinish(fin.id)}
                        title={t(fin.labelKey)}
                        aria-label={t(fin.labelKey)}
                        aria-pressed={active}
                        className={`h-6 w-6 rounded-full border-2 transition-transform ${
                          active ? 'scale-110 border-[#F59E0B] ring-2 ring-[#F59E0B]/40' : 'border-[#5C524A] hover:scale-105'
                        }`}
                        style={{ backgroundColor: fin.baseHex }}
                      />
                    );
                  })}
                </div>
                <span className="text-[11px] font-medium text-[#FAF7F2]">
                  {t(getStudioFinish(finishId).labelKey)}
                </span>
              </div>

              {/* Exploded Assembly Slider */}
              <label className="flex items-center gap-2 text-[11px] font-semibold text-[#C4B7A6]">
                <Layers className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span>{t('studio.explodeView')}</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={explodeFactor}
                  onChange={(e) => setExplodeFactor(Number.parseFloat(e.target.value))}
                  aria-label={t('studio.explodeView')}
                  className="h-1.5 w-24 accent-[#D97706] cursor-pointer"
                />
                <span className="font-mono-num w-8 text-right text-[#FAF7F2]">
                  {Math.round(explodeFactor * 100)}%
                </span>
              </label>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
