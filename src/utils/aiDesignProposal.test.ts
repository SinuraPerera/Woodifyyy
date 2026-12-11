import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeAiDesignProposal, validateAiDesignPayload } from './aiDesignProposal.ts';
import { buildFurnitureStudioPlan } from '../calculations/furnitureStudio.ts';

test('validateAiDesignPayload validates prompt length and preferred unit', () => {
  assert.throws(() => validateAiDesignPayload({ prompt: 'hi' }), /at least 5 characters/);

  const validated = validateAiDesignPayload({
    prompt: 'Two-door teak wardrobe 180cm wide 210cm tall with 2 bottom drawers',
    preferredUnit: 'cm',
    defaultMainPresetId: 'ply-18',
    defaultBackPresetId: 'ply-6',
    defaultWastagePercent: 12,
  });

  assert.equal(validated.preferredUnit, 'cm');
  assert.equal(validated.defaultWastagePercent, 12);
});

test('normalizeAiDesignProposal clamps bounds and produces a valid StudioPlanResult', () => {
  const proposal = normalizeAiDesignProposal(
    JSON.stringify({
      title: 'Teak Loft Wardrobe',
      furnitureType: 'wardrobe',
      widthMm: 1800,
      heightMm: 2100,
      depthMm: 580,
      boardThicknessMm: 18,
      baseHeightMm: 120,
      doorCount: 2,
      drawerCount: 2,
      shelfCount: 4,
      verticalDividers: 1,
      hasHangingRod: true,
      finishId: 'natural_teak',
      joineryConstruction: 'between_sides',
      baseStyle: 'plinth',
      doorStyle: 'overlay',
      backMethod: 'rabbeted',
      backThicknessMm: 6,
      summary: 'Spacious two-door wardrobe sized for three standard 8x4 boards.',
      rationale: 'Double bay layout balances hanging space and folded shelf storage.',
      assumptions: ['18mm teak plywood sides and doors', '6mm back panel in rabbet'],
      recommendedMaterialNote: '3 sheets of 18mm Teak Plywood + 1 sheet 6mm back ply',
    }),
    {
      preferredUnit: 'cm',
      defaultMainPresetId: 'preset-18',
      defaultBackPresetId: 'preset-6',
      defaultWastagePercent: 10,
    }
  );

  assert.equal(proposal.requiresManualVerification, true);
  assert.equal(proposal.spec.width, 180);
  assert.equal(proposal.spec.height, 210);
  assert.equal(proposal.spec.depth, 58);

  const plan = buildFurnitureStudioPlan(proposal.spec, { presets: [] });
  assert.equal(plan.valid, true);
  assert.ok(plan.components.length >= 6);
  assert.ok(plan.boxes3d.length >= 6);
});
