import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeVoiceCalculationMetrics,
  normalizeSinhalaVoiceResponse,
  tryLocalSinhalaMathParse,
  validateSinhalaVoicePayload,
} from './sinhalaVoiceAssistant.ts';

test('tryLocalSinhalaMathParse computes exact area for the prompt Sinhala plank query', () => {
  const res = tryLocalSinhalaMathParse(
    'අඩි 6ක් දිග, අඩි 3ක් පළල ලෑල්ලක වර්ගඵලය කීයද?'
  );
  assert.ok(res);
  assert.equal(res.detectedLanguage, 'si');
  assert.equal(res.intent, 'area');
  assert.equal(res.unit, 'ft');
  assert.equal(res.length, 6);
  assert.equal(res.width, 3);
  assert.equal(res.computed.areaSqFt, 18);
  assert.ok(Math.abs((res.computed.areaSqM ?? 0) - 1.6723) < 0.001);
  assert.equal(res.computed.perimeterFt, 18);
  assert.equal(res.source, 'offline_calc');
});

test('computeVoiceCalculationMetrics handles multiple pieces and thickness volume accurately', () => {
  const m = computeVoiceCalculationMetrics({
    unit: 'ft',
    length: 8,
    width: 4,
    height: null,
    thickness: 0.0833333, // ~1 inch
    quantity: 2,
  });

  assert.equal(m.areaSqFt, 64);
  assert.equal(m.estimatedSheets8x4, 2);
  assert.ok((m.boardFeet ?? 0) > 63.5 && (m.boardFeet ?? 0) < 64.5);
});

test('validateSinhalaVoicePayload rejects empty text/audio and accepts Sinhala queries', () => {
  assert.throws(() => validateSinhalaVoicePayload({}), /Please speak or type/);

  const valid = validateSinhalaVoicePayload({
    transcriptText: 'අඩි 6ක් දිග, අඩි 3ක් පළල ලෑල්ලක වර්ගඵලය කීයද?',
    languageHint: 'si',
  });
  assert.equal(valid.mode, 'text');
  assert.equal(valid.languageHint, 'si');
});

test('normalizeSinhalaVoiceResponse overrides AI metrics with deterministic workshop math', () => {
  const res = normalizeSinhalaVoiceResponse(
    JSON.stringify({
      transcript: 'අඩි 6ක් දිග, අඩි 3ක් පළල ලෑල්ලක වර්ගඵලය කීයද?',
      detectedLanguage: 'si',
      intent: 'area',
      subject: 'ලෑල්ල',
      unit: 'ft',
      length: 6,
      width: 3,
      height: null,
      thickness: null,
      quantity: 1,
      spokenAnswer: 'ලෑල්ලේ වර්ගඵලය වර්ග අඩි 18 කි.',
      formulaUsed: '6 ft × 3 ft',
      notes: 'Standard plank surface area',
    })
  );

  assert.equal(res.computed.areaSqFt, 18);
  assert.equal(res.computed.perimeterFt, 18);
  assert.equal(res.source, 'ai');
});
