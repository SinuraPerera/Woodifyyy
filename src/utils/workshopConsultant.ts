import type {
  AppTab,
  CostEstimate,
  CutList,
  InventoryItem,
  LanguageCode,
  Project,
  WorkshopConsultResponse,
} from '../types/karumate.ts';

export const MAX_CONSULT_QUESTION_CHARS = 1500;
export const MAX_CONSULT_HISTORY_ITEMS = 8;

export interface ValidatedConsultantPayload {
  question: string;
  language: LanguageCode | 'auto';
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  workshopContextSummary: string;
}

const VALID_SUGGESTED_TOOLS: AppTab[] = [
  'measure',
  'studio',
  'planner',
  'materials',
  'cutlist',
  'optimizer',
  'joinery',
  'hardware',
  'edgebanding',
  'geometry',
  'projects',
  'costing',
  'intelligence',
  'business',
];

export function validateConsultantPayload(raw: unknown): ValidatedConsultantPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid AI Workshop Consultant request.');
  }

  const body = raw as Record<string, unknown>;
  const question = typeof body.question === 'string' ? body.question.trim() : '';

  if (question.length < 2) {
    throw new Error('Please type a woodworking or workshop question first.');
  }
  if (question.length > MAX_CONSULT_QUESTION_CHARS) {
    throw new Error(`Question must be ${MAX_CONSULT_QUESTION_CHARS} characters or less.`);
  }

  const validLangs = ['auto', 'en', 'si', 'ta'] as const;
  const language = validLangs.includes(body.language as (typeof validLangs)[number])
    ? (body.language as LanguageCode | 'auto')
    : 'auto';

  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const history = rawHistory
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(-MAX_CONSULT_HISTORY_ITEMS)
    .map((item) => ({
      role: (item.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
      text: typeof item.text === 'string' ? item.text.trim().slice(0, 800) : '',
    }))
    .filter((item) => item.text.length > 0);

  const workshopContextSummary =
    typeof body.workshopContextSummary === 'string'
      ? body.workshopContextSummary.trim().slice(0, 2200)
      : '';

  return {
    question,
    language,
    history,
    workshopContextSummary,
  };
}

export function buildWorkshopContextSummary(input: {
  projects: Project[];
  cutLists: CutList[];
  inventory: InventoryItem[];
  costEstimates: CostEstimate[];
}): string {
  const activeProjects = input.projects.filter((p) => p.status !== 'completed');
  const lowStock = input.inventory.filter((i) => i.quantity <= i.minThreshold);
  const totalParts = input.cutLists.reduce(
    (sum, cl) => sum + cl.parts.reduce((s, p) => s + p.quantity, 0),
    0
  );

  const lines: string[] = [
    `Projects: ${input.projects.length} total (${activeProjects.length} active: ${
      activeProjects
        .slice(0, 5)
        .map((p) => `${p.name} [${p.furnitureType}, ${p.status}]`)
        .join('; ') || 'none'
    })`,
    `Cut Lists: ${input.cutLists.length} lists (${totalParts} total parts: ${
      input.cutLists
        .slice(0, 4)
        .map((c) => c.title)
        .join('; ') || 'none'
    })`,
    `Inventory: ${input.inventory.length} SKUs, ${lowStock.length} low-stock alerts (${
      lowStock
        .slice(0, 5)
        .map((i) => `${i.name}: ${i.quantity}/${i.minThreshold} ${i.unitLabel}`)
        .join('; ') || 'all healthy'
    })`,
    `Cost Estimates (LKR): ${input.costEstimates.length} saved (${
      input.costEstimates
        .slice(0, 3)
        .map((e) => `${e.title}: LKR ${Math.round(e.finalQuotationLkr).toLocaleString()}`)
        .join('; ') || 'none'
    })`,
  ];

  return lines.join('\n').slice(0, 2000);
}

export function normalizeConsultantResponse(rawJsonOrObj: unknown): WorkshopConsultResponse {
  let parsed: unknown = rawJsonOrObj;
  if (typeof rawJsonOrObj === 'string') {
    const trimmed = rawJsonOrObj
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '');
    if (!trimmed) {
      throw new Error('No response was returned from AI Workshop Consultant.');
    }
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('Could not parse AI Workshop Consultant response.');
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid AI Workshop Consultant response format.');
  }

  const obj = parsed as Record<string, unknown>;
  const answer =
    typeof obj.answer === 'string' && obj.answer.trim()
      ? obj.answer.trim().slice(0, 2500)
      : '';

  if (!answer) {
    throw new Error('Empty answer returned by AI Workshop Consultant.');
  }

  const keyPoints = Array.isArray(obj.keyPoints)
    ? obj.keyPoints
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim().slice(0, 240))
        .slice(0, 6)
    : [];

  const practicalNextSteps = Array.isArray(obj.practicalNextSteps)
    ? obj.practicalNextSteps
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim().slice(0, 240))
        .slice(0, 5)
    : [];

  const rawTool = typeof obj.suggestedTool === 'string' ? obj.suggestedTool.trim().toLowerCase() : '';
  const suggestedTool: AppTab | null = VALID_SUGGESTED_TOOLS.includes(rawTool as AppTab)
    ? (rawTool as AppTab)
    : null;

  return {
    answer,
    keyPoints,
    practicalNextSteps,
    suggestedTool,
  };
}
