import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildWorkshopContextSummary,
  normalizeConsultantResponse,
  validateConsultantPayload,
} from './workshopConsultant.ts';

test('validateConsultantPayload validates question, language, and caps history', () => {
  assert.throws(() => validateConsultantPayload({ question: 'a' }), /Please type/);

  const validated = validateConsultantPayload({
    question: 'Which plywood thickness should I use for a 90cm wardrobe shelf span?',
    language: 'en',
    history: Array.from({ length: 12 }, (_, idx) => ({
      role: idx % 2 === 0 ? 'user' : 'assistant',
      text: `Msg ${idx}`,
    })),
  });

  assert.equal(validated.history.length, 8);
  assert.equal(validated.language, 'en');
});

test('buildWorkshopContextSummary summarizes active projects, cut lists, and low stock', () => {
  const summary = buildWorkshopContextSummary({
    projects: [
      {
        id: 'p1',
        name: 'Perera Wardrobe',
        description: '',
        furnitureType: 'wardrobe',
        status: 'in_progress',
        customerId: null,
        createdAt: '',
        updatedAt: '',
      },
    ],
    cutLists: [],
    inventory: [
      {
        id: 'i1',
        name: '18mm Teak Plywood',
        category: 'plywood',
        quantity: 2,
        unitLabel: 'sheets',
        minThreshold: 5,
        unitCostLkr: 14500,
        materialPresetId: null,
        updatedAt: '',
      },
    ],
    costEstimates: [],
  });

  assert.match(summary, /Perera Wardrobe/);
  assert.match(summary, /1 low-stock alerts/);
  assert.match(summary, /18mm Teak Plywood/);
});

test('normalizeConsultantResponse parses clean JSON and validates suggestedTool', () => {
  const res = normalizeConsultantResponse(
    JSON.stringify({
      answer: 'Use 18mm plywood or add a center divider for spans over 800mm.',
      keyPoints: ['Keep shelf deflection under 2mm', 'Band front exposed edge with 0.8mm PVC'],
      practicalNextSteps: ['Open Design Studio to add center vertical divider'],
      suggestedTool: 'studio',
    })
  );

  assert.equal(res.suggestedTool, 'studio');
  assert.equal(res.keyPoints.length, 2);
});
