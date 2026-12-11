import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_IMAGE_BYTES,
  convertAiComponentsToCutParts,
  matchPresetForAiComponent,
  normalizeFurnitureEstimate,
  validateFurnitureImagePayload,
} from './furnitureEstimate.ts';
import type { MaterialPreset } from '../types/karumate.ts';

const SAMPLE_BASE64 = Buffer.from('fake-jpeg-bytes-for-test').toString('base64');

const SAMPLE_PRESETS: MaterialPreset[] = [
  {
    id: 'preset-ply-18-8x4',
    name: '18mm Plywood Sheet (8 ft × 4 ft)',
    category: 'plywood',
    unitType: 'sheet',
    lengthMm: 2438.4,
    widthMm: 1219.2,
    thicknessMm: 18,
    displayUnit: 'ft',
    unitPriceLkr: null,
    isCustom: false,
    updatedAt: '2026-12-08T00:00:00.000Z',
  },
  {
    id: 'preset-ply-12-8x4',
    name: '12mm Plywood Sheet (8 ft × 4 ft)',
    category: 'plywood',
    unitType: 'sheet',
    lengthMm: 2438.4,
    widthMm: 1219.2,
    thicknessMm: 12,
    displayUnit: 'ft',
    unitPriceLkr: null,
    isCustom: false,
    updatedAt: '2026-12-08T00:00:00.000Z',
  },
  {
    id: 'preset-timber-2x4',
    name: 'Timber Beam 2x4',
    category: 'timber',
    unitType: 'linear',
    lengthMm: 3657.6,
    widthMm: 101.6,
    thicknessMm: 50.8,
    displayUnit: 'ft',
    unitPriceLkr: null,
    isCustom: false,
    updatedAt: '2026-12-08T00:00:00.000Z',
  },
];

test('validateFurnitureImagePayload accepts valid JPEG data URL and strips prefix', () => {
  const result = validateFurnitureImagePayload({
    imageBase64: `data:image/jpeg;base64,${SAMPLE_BASE64}`,
    mimeType: 'IMAGE/JPEG',
    notes: '2-door teak wardrobe',
    knownHeightMm: 2100,
    preferredUnit: 'mm',
  });

  assert.equal(result.cleanBase64, SAMPLE_BASE64);
  assert.equal(result.mimeType, 'image/jpeg');
  assert.equal(result.notes, '2-door teak wardrobe');
  assert.equal(result.knownHeightMm, 2100);
  assert.equal(result.preferredUnit, 'mm');
});

test('validateFurnitureImagePayload rejects unsupported MIME types and oversized payloads', () => {
  assert.throws(
    () =>
      validateFurnitureImagePayload({
        imageBase64: SAMPLE_BASE64,
        mimeType: 'image/svg+xml',
      }),
    /Unsupported image format/
  );

  const oversizedBase64 = Buffer.alloc(MAX_IMAGE_BYTES + 128, 65).toString('base64');
  assert.throws(
    () =>
      validateFurnitureImagePayload({
        imageBase64: oversizedBase64,
        mimeType: 'image/png',
      }),
    /5 MB or smaller/
  );

  assert.throws(
    () =>
      validateFurnitureImagePayload({
        imageBase64: SAMPLE_BASE64,
        mimeType: 'image/png',
        knownHeightMm: -50,
      }),
    /positive numbers/
  );
});

test('normalizeFurnitureEstimate enforces mandatory estimate & manual verification flags', () => {
  const rawJson = JSON.stringify({
    furnitureName: 'Study Desk',
    furnitureType: 'table',
    summary: 'Rectangular writing desk with 2 drawers.',
    preliminaryOverallDimensions: { lengthMm: 1200, widthMm: 600, heightMm: 750 },
    assumptions: ['Assumed 18mm plywood top'],
    components: [
      {
        name: 'Desktop Panel',
        lengthMm: 1200,
        widthMm: 600,
        thicknessMm: 18,
        quantity: 1,
        materialCategory: 'plywood',
        grainLock: 'length',
        notes: 'Check edge banding allowance',
      },
      {
        name: 'Invalid Zero Part',
        lengthMm: 0,
        widthMm: 500,
        thicknessMm: 18,
        quantity: 1,
        materialCategory: 'plywood',
        grainLock: 'none',
        notes: '',
      },
    ],
  });

  const normalized = normalizeFurnitureEstimate(rawJson);
  assert.equal(normalized.isEstimate, true);
  assert.equal(normalized.requiresManualVerification, true);
  assert.match(normalized.verificationNotice, /verify/i);
  assert.equal(normalized.components.length, 1);
  assert.equal(normalized.components[0].name, 'Desktop Panel');
  assert.equal(normalized.assumptions.length >= 2, true);
});

test('matchPresetForAiComponent & convertAiComponentsToCutParts match nearest thickness and convert units', () => {
  const presetId = matchPresetForAiComponent(
    { materialCategory: 'plywood', thicknessMm: 12 },
    SAMPLE_PRESETS
  );
  assert.equal(presetId, 'preset-ply-12-8x4');

  let seq = 0;
  const parts = convertAiComponentsToCutParts(
    [
      {
        id: 'ai-1',
        name: 'Desk Leg',
        lengthMm: 732,
        widthMm: 75,
        thicknessMm: 50,
        quantity: 4,
        materialCategory: 'timber',
        grainLock: 'length',
        notes: 'Solid leg',
      },
    ],
    'cm',
    SAMPLE_PRESETS,
    (prefix) => `${prefix}-${++seq}`
  );

  assert.equal(parts.length, 1);
  assert.equal(parts[0].unit, 'cm');
  assert.equal(parts[0].length, 73.2);
  assert.equal(parts[0].width, 7.5);
  assert.equal(parts[0].materialPresetId, 'preset-timber-2x4');
  assert.match(parts[0].notes ?? '', /AI Estimate/);
});
