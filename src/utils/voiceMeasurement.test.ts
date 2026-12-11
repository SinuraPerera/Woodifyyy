import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_AUDIO_BYTES,
  convertVoiceEntryUnit,
  normalizeAudioMimeType,
  normalizeVoiceMeasurementResponse,
  validateVoicePayload,
  voiceEntriesToCutParts,
} from './voiceMeasurement.ts';
import type { MaterialPreset } from '../types/karumate.ts';

const SAMPLE_AUDIO_B64 = Buffer.from('fake-webm-audio-data').toString('base64');

test('normalizeAudioMimeType strips codec parameters and validates audio payloads', () => {
  assert.equal(normalizeAudioMimeType('audio/webm;codecs=opus'), 'audio/webm');
  assert.equal(normalizeAudioMimeType('AUDIO/MP3'), 'audio/mpeg');

  const audioReq = validateVoicePayload({
    audioBase64: `data:audio/webm;codecs=opus;base64,${SAMPLE_AUDIO_B64}`,
    mimeType: 'audio/webm;codecs=opus',
    languageHint: 'si',
    targetUnit: 'mm',
  });

  assert.equal(audioReq.mode, 'audio');
  assert.equal(audioReq.mimeType, 'audio/webm');
  assert.equal(audioReq.languageHint, 'si');
  assert.equal(audioReq.targetUnit, 'mm');
});

test('validateVoicePayload accepts text phrases and rejects invalid MIME or oversized audio', () => {
  const textReq = validateVoicePayload({
    transcriptText: 'දිග අඩි 4යි අඟල් 6යි, පළල අඩි 2යි',
    languageHint: 'si',
    targetUnit: 'in',
  });
  assert.equal(textReq.mode, 'text');
  assert.equal(textReq.targetUnit, 'in');

  assert.throws(
    () =>
      validateVoicePayload({
        audioBase64: SAMPLE_AUDIO_B64,
        mimeType: 'application/octet-stream',
      }),
    /Unsupported audio format/
  );

  const oversized = Buffer.alloc(MAX_AUDIO_BYTES + 64, 65).toString('base64');
  assert.throws(
    () =>
      validateVoicePayload({
        audioBase64: oversized,
        mimeType: 'audio/webm',
      }),
    /10 MB or smaller/
  );
});

test('normalizeVoiceMeasurementResponse converts units cleanly and filters invalid entries', () => {
  const result = normalizeVoiceMeasurementResponse(
    JSON.stringify({
      transcript: 'දිග අඩි 8, පළල අඩි 4',
      detectedLanguage: 'si',
      entries: [
        {
          label: 'Plywood Sheet',
          unit: 'ft',
          length: 8,
          width: 4,
          height: null,
          thickness: null,
          quantity: 2,
          detectedLanguage: 'si',
          notes: '8 ft × 4 ft',
        },
        {
          label: 'Broken Entry',
          unit: 'mm',
          length: -5,
          width: 100,
          quantity: 1,
        },
      ],
    }),
    '',
    'in'
  );

  assert.equal(result.detectedLanguage, 'si');
  assert.equal(result.entries.length, 1);
  assert.equal(result.entries[0].unit, 'in');
  assert.equal(result.entries[0].length, 96);
  assert.equal(result.entries[0].width, 48);
  assert.equal(result.entries[0].quantity, 2);
});

test('convertVoiceEntryUnit and voiceEntriesToCutParts preserve exact measurements', () => {
  const converted = convertVoiceEntryUnit(
    {
      id: 'v-1',
      label: 'Side Panel',
      unit: 'mm',
      length: 2438.4,
      width: 1219.2,
      height: null,
      thickness: 18,
      quantity: 2,
      detectedLanguage: 'ta',
      notes: 'Tamil voice entry',
    },
    'ft'
  );

  assert.equal(converted.length, 8);
  assert.equal(converted.width, 4);

  const presets: MaterialPreset[] = [
    {
      id: 'preset-ply-18',
      name: '18mm Plywood',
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
  ];

  let idx = 0;
  const parts = voiceEntriesToCutParts([converted], presets, (p) => `${p}-${++idx}`);
  assert.equal(parts.length, 1);
  assert.equal(parts[0].unit, 'ft');
  assert.equal(parts[0].length, 8);
  assert.equal(parts[0].width, 4);
  assert.equal(parts[0].quantity, 2);
  assert.equal(parts[0].materialPresetId, 'preset-ply-18');
});
