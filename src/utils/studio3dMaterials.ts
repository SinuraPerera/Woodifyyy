import * as THREE from 'three';
import type { StudioFinishDef } from '../calculations/furnitureStudio';

export interface StudioMaterialBundle {
  panelMaterial: THREE.MeshStandardMaterial;
  edgeMaterial: THREE.MeshStandardMaterial;
  backMaterial: THREE.MeshStandardMaterial;
  legMaterial: THREE.MeshStandardMaterial;
  handleMaterial: THREE.MeshStandardMaterial;
  rodMaterial: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = Number.parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixRgb(a: [number, number, number], b: [number, number, number], t: number): string {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

/**
 * Generates procedural wood-grain or melamine CanvasTexture + matching grayscale bump map
 * so zero external image URLs or network fetches are needed.
 */
export function createStudioMaterialBundle(
  finish: StudioFinishDef,
  maxAnisotropy: number
): StudioMaterialBundle {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const baseRgb = hexToRgb(finish.baseHex);
  const grainRgb = hexToRgb(finish.grainHex);

  if (cCtx && bCtx) {
    cCtx.fillStyle = finish.baseHex;
    cCtx.fillRect(0, 0, size, size);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    if (!finish.isMelamine) {
      // Crisp vertical longitudinal timber grain (authentic door/carcass orientation)
      for (let i = 0; i < 280; i++) {
        const x = (i / 280) * size;
        const t = ((Math.sin(i * 0.61) + 1) * 0.5) * 0.65 + ((i % 9) / 9) * 0.22;
        cCtx.strokeStyle = mixRgb(baseRgb, grainRgb, Math.min(0.9, t));
        cCtx.lineWidth = 0.8 + ((i * 5) % 3) * 0.6;
        cCtx.globalAlpha = 0.16 + ((i * 11) % 5) * 0.05;
        cCtx.beginPath();
        cCtx.moveTo(x, 0);
        const amp = 0.5 + (i % 4) * 0.35;
        const phase = i * 0.37;
        for (let y = 0; y <= size; y += 64) {
          const wx = x + Math.sin((y / size) * Math.PI * 2 + phase) * amp;
          cCtx.lineTo(wx, y);
        }
        cCtx.stroke();

        // Matching fine linear pore bump
        bCtx.strokeStyle = i % 3 === 0 ? '#727272' : '#8E8E8E';
        bCtx.lineWidth = 1;
        bCtx.globalAlpha = 0.24;
        bCtx.beginPath();
        bCtx.moveTo(x, 0);
        for (let y = 0; y <= size; y += 64) {
          const wx = x + Math.sin((y / size) * Math.PI * 2 + phase) * amp;
          bCtx.lineTo(wx, y);
        }
        bCtx.stroke();
      }
      cCtx.globalAlpha = 1;
      bCtx.globalAlpha = 1;
    } else {
      // Matte satin melamine micro-stipple
      for (let i = 0; i < 900; i++) {
        const x = (i * 97) % size;
        const y = (i * 53) % size;
        cCtx.fillStyle = mixRgb(baseRgb, grainRgb, (i % 5) * 0.14);
        cCtx.fillRect(x, y, 2, 2);
      }
    }
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(2, 1);
  colorMap.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  colorMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 1);
  bumpMap.anisotropy = Math.min(4, Math.max(1, maxAnisotropy));
  bumpMap.needsUpdate = true;

  const panelMaterial = new THREE.MeshStandardMaterial({
    map: colorMap,
    bumpMap,
    bumpScale: finish.isMelamine ? 0.0008 : 0.0035,
    roughness: finish.roughness,
    metalness: 0.02,
  });

  const edgeMaterial = new THREE.MeshStandardMaterial({
    color: finish.edgeHex,
    roughness: Math.min(0.85, finish.roughness + 0.08),
    metalness: 0.02,
  });

  const backMaterial = new THREE.MeshStandardMaterial({
    color: finish.isMelamine ? '#EAE2D6' : '#C8B08F',
    roughness: 0.78,
    metalness: 0.0,
  });

  const legMaterial = new THREE.MeshStandardMaterial({
    map: colorMap,
    color: finish.isMelamine ? '#6B4E35' : '#FFFFFF',
    roughness: finish.isMelamine ? 0.6 : finish.roughness,
    metalness: 0.02,
  });

  const handleMaterial = new THREE.MeshStandardMaterial({
    color: finish.handleHex,
    roughness: 0.22,
    metalness: 0.88,
  });

  const rodMaterial = new THREE.MeshStandardMaterial({
    color: '#DCE1E6',
    roughness: 0.18,
    metalness: 0.92,
  });

  return {
    panelMaterial,
    edgeMaterial,
    backMaterial,
    legMaterial,
    handleMaterial,
    rodMaterial,
    dispose: () => {
      colorMap.dispose();
      bumpMap.dispose();
      panelMaterial.dispose();
      edgeMaterial.dispose();
      backMaterial.dispose();
      legMaterial.dispose();
      handleMaterial.dispose();
      rodMaterial.dispose();
    },
  };
}

export function createSoftFloorContactTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.06, size / 2, size / 2, size * 0.48);
    grad.addColorStop(0, 'rgba(35, 31, 29, 0.26)');
    grad.addColorStop(0.55, 'rgba(35, 31, 29, 0.11)');
    grad.addColorStop(1, 'rgba(35, 31, 29, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
