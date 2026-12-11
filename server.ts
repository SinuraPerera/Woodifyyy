import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  normalizeFurnitureEstimate,
  validateFurnitureImagePayload,
} from './src/utils/furnitureEstimate.ts';
import {
  normalizeVoiceMeasurementResponse,
  validateVoicePayload,
} from './src/utils/voiceMeasurement.ts';
import {
  normalizeOptimizerAdviceResponse,
  validateOptimizerAdvicePayload,
} from './src/utils/optimizerAdvice.ts';
import {
  normalizeSinhalaVoiceResponse,
  validateSinhalaVoicePayload,
} from './src/utils/sinhalaVoiceAssistant.ts';
import {
  normalizeAiDesignProposal,
  validateAiDesignPayload,
} from './src/utils/aiDesignProposal.ts';
import {
  normalizeConsultantResponse,
  validateConsultantPayload,
} from './src/utils/workshopConsultant.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function extractCleanApiErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : fallback;
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string }; message?: string };
    const nested = parsed?.error?.message || parsed?.message;
    if (typeof nested === 'string' && nested.trim()) {
      return nested.trim();
    }
  } catch {
    // Not a JSON-wrapped error string
  }
  return raw || fallback;
}

function getErrorStatus(err: unknown): number {
  if (typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number') {
    return err.status;
  }
  return 500;
}

async function withTransientRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      const status = getErrorStatus(err);
      const msg = err instanceof Error ? err.message : '';
      const isTransient =
        status === 503 || status === 500 || /UNAVAILABLE|high demand|overloaded/i.test(msg);
      if (!isTransient || attempt >= maxRetries) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      attempt += 1;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

const FURNITURE_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    furnitureName: {
      type: Type.STRING,
      description: 'Short descriptive furniture title, e.g. 2-Door Wooden Wardrobe',
    },
    furnitureType: {
      type: Type.STRING,
      description: 'One of: wardrobe, bed, table, door, cupboard, custom',
    },
    summary: {
      type: Type.STRING,
      description:
        'Brief carpentry overview noting structure and that all dimensions are preliminary visual estimates.',
    },
    preliminaryOverallDimensions: {
      type: Type.OBJECT,
      properties: {
        lengthMm: { type: Type.NUMBER, description: 'Estimated overall length or width in mm' },
        widthMm: { type: Type.NUMBER, description: 'Estimated overall depth in mm' },
        heightMm: { type: Type.NUMBER, description: 'Estimated overall height in mm' },
      },
      required: ['lengthMm', 'widthMm', 'heightMm'],
    },
    assumptions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Key construction and sizing assumptions made from the photo, including thickness and verification reminders.',
    },
    components: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: 'Component name such as Side Panel, Top, Shelf, Door Leaf' },
          lengthMm: { type: Type.NUMBER, description: 'Estimated cut length in mm' },
          widthMm: { type: Type.NUMBER, description: 'Estimated cut width in mm' },
          thicknessMm: { type: Type.NUMBER, description: 'Estimated thickness in mm (e.g. 18, 12, 6, 50)' },
          quantity: { type: Type.INTEGER, description: 'Estimated number of identical pieces' },
          materialCategory: {
            type: Type.STRING,
            description: 'One of: plywood, mdf, melamine, timber, hardware, other',
          },
          grainLock: {
            type: Type.STRING,
            description: 'One of: none, length, width',
          },
          notes: {
            type: Type.STRING,
            description: 'Joinery or manual verification note for this component',
          },
        },
        required: [
          'name',
          'lengthMm',
          'widthMm',
          'thicknessMm',
          'quantity',
          'materialCategory',
          'grainLock',
          'notes',
        ],
      },
    },
  },
  required: [
    'furnitureName',
    'furnitureType',
    'summary',
    'preliminaryOverallDimensions',
    'assumptions',
    'components',
  ],
};

const VOICE_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    transcript: {
      type: Type.STRING,
      description: 'Clean normalized transcription of what the user said.',
    },
    detectedLanguage: {
      type: Type.STRING,
      description: 'One of: en, si, ta, mixed',
    },
    entries: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          label: {
            type: Type.STRING,
            description: 'Short label for the measurement or furniture part, e.g. Wardrobe Door, Side Panel',
          },
          unit: {
            type: Type.STRING,
            description: 'One of: mm, cm, m, in, ft',
          },
          length: {
            type: Type.NUMBER,
            description: 'Length measurement in the chosen unit (> 0)',
          },
          width: {
            type: Type.NUMBER,
            description: 'Width measurement in the chosen unit, or null if only one dimension was spoken',
            nullable: true,
          },
          height: {
            type: Type.NUMBER,
            description: 'Height measurement in the chosen unit, or null if omitted',
            nullable: true,
          },
          thickness: {
            type: Type.NUMBER,
            description: 'Board/timber thickness in the chosen unit, or null if omitted',
            nullable: true,
          },
          quantity: {
            type: Type.INTEGER,
            description: 'Piece count if spoken (default 1)',
          },
          detectedLanguage: {
            type: Type.STRING,
            description: 'One of: en, si, ta, mixed',
          },
          notes: {
            type: Type.STRING,
            description: 'Helpful note such as compound feet-and-inches breakdown (e.g. 6 ft 4 in = 76 in)',
          },
        },
        required: [
          'label',
          'unit',
          'length',
          'quantity',
          'detectedLanguage',
          'notes',
        ],
      },
    },
  },
  required: ['transcript', 'detectedLanguage', 'entries'],
};

const OPTIMIZER_ADVICE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description: 'Concise 1-2 sentence assessment of the sheet cutting yield and saw workflow.',
    },
    cuttingSequence: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Ordered practical rip and cross-cut steps for a table saw or track saw.',
    },
    wasteReductionTips: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Actionable woodworking suggestions to improve yield or kerf efficiency.',
    },
    offcutReuseIdeas: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Practical uses for the leftover reusable offcuts (drawer boxes, cleats, aprons, shelves).',
    },
  },
  required: ['summary', 'cuttingSequence', 'wasteReductionTips', 'offcutReuseIdeas'],
};

const SINHALA_VOICE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    transcript: {
      type: Type.STRING,
      description: 'Clean normalized transcription of the carpentry query.',
    },
    detectedLanguage: {
      type: Type.STRING,
      description: 'One of: si, ta, en, mixed',
    },
    intent: {
      type: Type.STRING,
      description: 'One of: area, volume, perimeter, sheet_estimate, timber_volume, unit_conversion, general_calc',
    },
    subject: {
      type: Type.STRING,
      description: 'What is being calculated, e.g. ලෑල්ල (Timber Board) or Plywood Sheet',
    },
    unit: {
      type: Type.STRING,
      description: 'Primary single unit for length, width, height: mm, cm, m, in, or ft',
    },
    length: { type: Type.NUMBER, nullable: true, description: 'Length in the chosen unit' },
    width: { type: Type.NUMBER, nullable: true, description: 'Width in the chosen unit' },
    height: { type: Type.NUMBER, nullable: true, description: 'Height/depth in the chosen unit' },
    thickness: { type: Type.NUMBER, nullable: true, description: 'Thickness in the chosen unit' },
    quantity: { type: Type.INTEGER, description: 'Piece count (default 1)' },
    spokenAnswer: {
      type: Type.STRING,
      description: 'Clear, helpful carpentry answer written in the same language as the user query (Sinhala when user asked in Sinhala).',
    },
    formulaUsed: {
      type: Type.STRING,
      description: 'Short formula summary e.g. 6 ft × 3 ft = 18 sq ft',
    },
    notes: {
      type: Type.STRING,
      description: 'Concise practical tip for cutting or wastage.',
    },
  },
  required: ['transcript', 'detectedLanguage', 'intent', 'subject', 'unit', 'quantity', 'spokenAnswer', 'formulaUsed'],
};

const AI_DESIGN_PROPOSAL_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: 'Short furniture title e.g. 2-Door Teak Wardrobe' },
    furnitureType: {
      type: Type.STRING,
      description: 'One of: wardrobe, kitchen_cupboard, office_table, bed, bookshelf, shoe_rack, drawer_chest, tv_cabinet, custom',
    },
    widthMm: { type: Type.NUMBER, description: 'Overall width in mm (300 - 4200)' },
    heightMm: { type: Type.NUMBER, description: 'Overall height in mm (300 - 3000)' },
    depthMm: { type: Type.NUMBER, description: 'Overall depth in mm (200 - 2400)' },
    boardThicknessMm: { type: Type.NUMBER, description: 'Carcass board thickness in mm (e.g. 18, 15, 25)' },
    baseHeightMm: { type: Type.NUMBER, description: 'Plinth or leg height in mm (e.g. 100, 150, 0)' },
    doorCount: { type: Type.INTEGER, description: 'Number of doors (0 - 8)' },
    drawerCount: { type: Type.INTEGER, description: 'Number of drawers (0 - 12)' },
    shelfCount: { type: Type.INTEGER, description: 'Number of shelves (0 - 16)' },
    verticalDividers: { type: Type.INTEGER, description: 'Internal vertical partitions (0 - 4)' },
    hasHangingRod: { type: Type.BOOLEAN, description: 'Whether a wardrobe hanging rail is included' },
    finishId: {
      type: Type.STRING,
      description: 'One of: natural_teak, warm_oak, dark_walnut, cream_melamine, charcoal_matte, honey_pine',
    },
    joineryConstruction: { type: Type.STRING, description: 'One of: between_sides, over_sides' },
    baseStyle: { type: Type.STRING, description: 'One of: plinth, tapered_legs, straight_legs, flush' },
    doorStyle: { type: Type.STRING, description: 'One of: overlay, inset' },
    backMethod: { type: Type.STRING, description: 'One of: rabbeted, surface, none' },
    backThicknessMm: { type: Type.NUMBER, description: 'Back panel thickness in mm (e.g. 6, 9, 12)' },
    summary: { type: Type.STRING, description: '2-sentence furniture design summary' },
    rationale: { type: Type.STRING, description: 'Why these proportions and joinery rules fit the request' },
    assumptions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Key construction assumptions requiring carpenter verification',
    },
    recommendedMaterialNote: {
      type: Type.STRING,
      description: 'Practical Sri Lankan material and hardware recommendation',
    },
  },
  required: [
    'title',
    'furnitureType',
    'widthMm',
    'heightMm',
    'depthMm',
    'boardThicknessMm',
    'baseHeightMm',
    'doorCount',
    'drawerCount',
    'shelfCount',
    'verticalDividers',
    'hasHangingRod',
    'finishId',
    'joineryConstruction',
    'baseStyle',
    'doorStyle',
    'backMethod',
    'backThicknessMm',
    'summary',
    'rationale',
    'assumptions',
    'recommendedMaterialNote',
  ],
};

const WORKSHOP_CONSULTANT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    answer: {
      type: Type.STRING,
      description: 'Clear, grounded carpentry advice answering the user question directly.',
    },
    keyPoints: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2-5 concise technical or costing bullet points.',
    },
    practicalNextSteps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '1-3 shop-floor or planning next steps.',
    },
    suggestedTool: {
      type: Type.STRING,
      nullable: true,
      description:
        'Optional Woodify tool id most relevant to follow up: measure, studio, planner, materials, cutlist, optimizer, joinery, hardware, edgebanding, geometry, projects, costing, intelligence, business, or null',
    },
  },
  required: ['answer', 'keyPoints', 'practicalNextSteps'],
};

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/furniture-assistant', async (req, res) => {
    let validated;
    try {
      validated = validateFurnitureImagePayload(req.body);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid furniture photo payload.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'AI Furniture Assistant is unavailable because GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const refParts: string[] = [];
      if (validated.knownLengthMm) {
        refParts.push(`User-provided overall length/width reference: ${validated.knownLengthMm} mm`);
      }
      if (validated.knownWidthMm) {
        refParts.push(`User-provided overall depth reference: ${validated.knownWidthMm} mm`);
      }
      if (validated.knownHeightMm) {
        refParts.push(`User-provided overall height reference: ${validated.knownHeightMm} mm`);
      }
      if (validated.notes) {
        refParts.push(`Carpenter notes: ${validated.notes}`);
      }

      const userPrompt = [
        'Analyze this furniture photograph for a carpenter in Sri Lanka.',
        'Provide preliminary estimated overall dimensions (in mm) and a practical suggested carpentry component cut list.',
        'Clearly note standard assumptions (for example, 18mm plywood/melamine panels, 6mm/12mm backing, or solid timber framing) and remind that all measurements are visual estimates requiring manual verification before cutting.',
        refParts.length > 0 ? `Additional carpenter context:\n${refParts.join('\n')}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: [
            {
              role: 'user',
              parts: [
                { text: userPrompt },
                {
                  inlineData: {
                    mimeType: validated.mimeType,
                    data: validated.cleanBase64,
                  },
                },
              ],
            },
          ],
          config: {
            systemInstruction:
              'You are an expert woodworking and furniture construction estimator. Inspect the uploaded photograph carefully and return practical carpentry component dimensions in millimetres (mm). Always treat visual dimensions as preliminary estimates that require manual site verification, and include realistic material categories and wood grain directions.',
            responseMimeType: 'application/json',
            responseSchema: FURNITURE_RESPONSE_SCHEMA,
          },
        })
      );

      const estimate = normalizeFurnitureEstimate(response.text ?? '');
      res.json(estimate);
    } catch (err) {
      const message = extractCleanApiErrorMessage(err, 'Failed to analyze furniture photograph.');
      const status = getErrorStatus(err);

      if (status === 429) {
        res.status(429).json({
          error: 'AI analysis rate limit reached. Please wait a moment and try again.',
        });
        return;
      }

      const safeStatus = status >= 400 && status < 600 ? status : 500;
      res.status(safeStatus).json({
        error: message,
      });
    }
  });

  app.post('/api/voice-measurement', async (req, res) => {
    let validated;
    try {
      validated = validateVoicePayload(req.body);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid voice measurement request.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'Voice Measurement Entry is unavailable because GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const languageLabelMap = {
        auto: 'Sinhala, Tamil, or English (auto-detect)',
        en: 'English',
        si: 'Sinhala (සිංහල)',
        ta: 'Tamil (தமிழ்)',
      };
      const hintLabel = languageLabelMap[validated.languageHint];

      let transcript = validated.transcriptText;

      if (validated.mode === 'audio' && validated.mimeType) {
        const mimeType = validated.mimeType;
        const transcribeResponse = await withTransientRetry(() =>
          ai.models.generateContent({
            model: 'gemini-3.5-transcribe',
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: validated.audioBase64,
                  },
                },
                {
                  text: `Transcribe this carpentry workshop audio accurately in ${hintLabel}. Preserve exact spoken numbers, units (mm, cm, m, inches, feet, adi, agal, angal, angulam), furniture part names, and quantities verbatim.`,
                },
              ],
            },
          })
        );

        transcript = transcribeResponse.text?.trim() ?? '';
        if (!transcript) {
          res.status(400).json({
            error: 'No clear speech was detected in the recording. Please speak closer to the microphone and try again.',
          });
          return;
        }
      }

      const extractionPrompt = [
        `Language hint: ${hintLabel}.`,
        `Spoken/entered carpentry measurement text:\n"${transcript}"`,
        'Extract every measurement or component mentioned into structured entries.',
      ].join('\n\n');

      const parseResponse = await withTransientRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: extractionPrompt,
          config: {
            systemInstruction: [
              'You are a multilingual carpentry measurement parser for Sri Lankan workshops (Sinhala, Tamil, English, and mixed workshop speech).',
              'Understand Sri Lankan carpentry terms: Sinhala (දිග=length, පළල=width, උස=height, ඝනකම=thickness, අඩි/අඩිය=feet, අඟල්/අඟල=inches, මිලිමීටර්=mm, සෙන්ටිමීටර්=cm, මීටර්=m, කෑලි/කැබලි=quantity), Tamil (நீளம்=length, அகலம்=width, உயரம்=height, தடிமன்=thickness, அடி=feet, அங்குலம்=inches, மில்லிமீட்டர்=mm, சென்டிமீட்டர்=cm, மீட்டர்=m, எண்ணிக்கை=quantity), and English.',
              'Accuracy rule: Never silently round or introduce repeating-decimal approximations for compound feet and inches. When both feet and inches are given (e.g. 6 ft 4 in or අඩි 6යි අඟල් 4යි), convert cleanly to total inches (unit="in", length=76) or millimetres (unit="mm", length=1930.4) and record the spoken feet+inches in notes.',
              'If multiple components or measurements are spoken in one sentence, emit one entry object per measurement/component with its label and quantity.',
              'All dimensions within a single entry must be expressed in that entry\'s single chosen unit ("mm", "cm", "m", "in", or "ft").',
            ].join(' '),
            responseMimeType: 'application/json',
            responseSchema: VOICE_RESPONSE_SCHEMA,
          },
        })
      );

      const structured = normalizeVoiceMeasurementResponse(
        parseResponse.text ?? '',
        transcript,
        validated.targetUnit
      );

      res.json(structured);
    } catch (err) {
      const message = extractCleanApiErrorMessage(err, 'Failed to process voice measurement.');
      const status = getErrorStatus(err);

      if (status === 429) {
        res.status(429).json({
          error: 'Voice parsing rate limit reached. Please wait a moment and try again.',
        });
        return;
      }

      const safeStatus = status >= 400 && status < 600 ? status : 500;
      res.status(safeStatus).json({ error: message });
    }
  });

  app.post('/api/optimizer-advice', async (req, res) => {
    let validated;
    try {
      validated = validateOptimizerAdvicePayload(req.body);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid optimizer payload.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'AI Cutting Strategy is unavailable because GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = [
        `Stock sheet: ${validated.sheetLengthMm} × ${validated.sheetWidthMm} mm, saw blade kerf: ${validated.kerfMm} mm.`,
        `Sheet grain direction: ${validated.sheetGrain}. Allow 90° rotation for un-grained parts: ${validated.allowRotation ? 'yes' : 'no'}.`,
        `Current layout result: ${validated.fullSheetsUsed} full sheet(s), ${validated.offcutsUsedCount} saved offcut(s) used, ${validated.overallUtilizationPercent.toFixed(1)}% utilization (${validated.overallWastePercent.toFixed(1)}% waste).`,
        `Parts to cut:\n- ${validated.partsSummary.join('\n- ')}`,
        validated.reusableOffcutsSummary.length > 0
          ? `Reusable offcuts produced:\n- ${validated.reusableOffcutsSummary.join('\n- ')}`
          : 'No large reusable offcuts remained.',
      ].join('\n\n');

      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'You are a master cabinetmaker and panel-saw operator. Provide concise, practical sheet-cutting sequence guidance (rip cuts vs cross-cuts to maintain square reference edges), waste-reduction tips, and smart carpentry uses for leftover offcuts. Keep advice brief and shop-floor actionable.',
            responseMimeType: 'application/json',
            responseSchema: OPTIMIZER_ADVICE_SCHEMA,
          },
        })
      );

      const advice = normalizeOptimizerAdviceResponse(response.text ?? '');
      res.json(advice);
    } catch (err) {
      const message = extractCleanApiErrorMessage(err, 'Failed to generate AI cutting strategy.');
      const status = getErrorStatus(err);
      const safeStatus = status >= 400 && status < 600 ? status : 500;
      res.status(safeStatus).json({ error: message });
    }
  });

  app.post('/api/sinhala-voice-assistant', async (req, res) => {
    let validated;
    try {
      validated = validateSinhalaVoicePayload(req.body);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid voice assistant query.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'Sinhala Voice Assistant is unavailable because GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      let transcript = validated.transcriptText;
      if (validated.mode === 'audio' && validated.mimeType) {
        const mimeType = validated.mimeType;
        const transcribeResponse = await withTransientRetry(() =>
          ai.models.generateContent({
            model: 'gemini-3.5-transcribe',
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: validated.audioBase64,
                  },
                },
                {
                  text: 'Transcribe this Sinhala, Tamil, or English carpentry question accurately verbatim, preserving all numbers, units (අඩි, අඟල්, මීටර්, feet, inches, mm, cm), and woodworking terms (ලෑල්ල, වර්ගඵලය, පරිමාව, ප්ලයිවුඩ්).',
                },
              ],
            },
          })
        );
        transcript = transcribeResponse.text?.trim() ?? '';
        if (!transcript) {
          res.status(400).json({
            error: 'No clear speech was detected in the recording. Please try speaking again.',
          });
          return;
        }
      }

      const calcResponse = await withTransientRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Language hint: ${validated.languageHint}\nCarpenter question:\n"${transcript}"`,
          config: {
            systemInstruction: [
              'You are Woodify Sinhala Voice Assistant for Sri Lankan carpenters (also fluent in Tamil and English).',
              'Extract all numbers, convert mixed feet+inches carefully into a single numeric unit (e.g. ft or in or mm) without sloppy rounding, and identify intent (area, volume, perimeter, sheet_estimate, timber_volume, unit_conversion, general_calc).',
              'Write "spokenAnswer" clearly and naturally in the SAME language the user asked (if Sinhala, answer in clear natural Sinhala using correct terms such as වර්ග අඩි / වර්ග මීටර් / ඝන අඩි).',
              'Example: For "අඩි 6ක් දිග, අඩි 3ක් පළල ලෑල්ලක වර්ගඵලය කීයද?", unit="ft", length=6, width=3, quantity=1, intent="area", spokenAnswer="අඩි 6ක් දිග, අඩි 3ක් පළල ලෑල්ලේ වර්ගඵලය වර්ග අඩි 18 කි (වර්ග මීටර් 1.672 කි)."',
            ].join(' '),
            responseMimeType: 'application/json',
            responseSchema: SINHALA_VOICE_SCHEMA,
          },
        })
      );

      const normalized = normalizeSinhalaVoiceResponse(calcResponse.text ?? '', transcript);
      res.json(normalized);
    } catch (err) {
      const message = extractCleanApiErrorMessage(err, 'Failed to process Sinhala Voice Assistant query.');
      const status = getErrorStatus(err);
      const safeStatus = status >= 400 && status < 600 ? status : 500;
      res.status(safeStatus).json({ error: message });
    }
  });

  app.post('/api/ai-design-assistant', async (req, res) => {
    let validated;
    try {
      validated = validateAiDesignPayload(req.body);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid design description.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'AI Design Assistant is unavailable because GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = [
        `Furniture design request (can be English, Sinhala, or Tamil): "${validated.prompt}"`,
        `Preferred workshop display unit: ${validated.preferredUnit}.`,
        'Return realistic parametric dimensions in millimetres (widthMm, heightMm, depthMm, boardThicknessMm, baseHeightMm) plus practical door, drawer, shelf counts and Sri Lankan material finish.',
      ].join('\n\n');

      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'You are a master furniture designer and cabinetmaker for Sri Lankan woodworking shops. Convert natural-language furniture briefs into ergonomic, buildable parametric furniture specifications in millimetres ready for CNC/panel-saw cutting.',
            responseMimeType: 'application/json',
            responseSchema: AI_DESIGN_PROPOSAL_SCHEMA,
          },
        })
      );

      const proposal = normalizeAiDesignProposal(response.text ?? '', {
        preferredUnit: validated.preferredUnit,
        defaultMainPresetId: validated.defaultMainPresetId,
        defaultBackPresetId: validated.defaultBackPresetId,
        defaultWastagePercent: validated.defaultWastagePercent,
      });

      res.json(proposal);
    } catch (err) {
      const message = extractCleanApiErrorMessage(err, 'Failed to generate AI design proposal.');
      const status = getErrorStatus(err);
      const safeStatus = status >= 400 && status < 600 ? status : 500;
      res.status(safeStatus).json({ error: message });
    }
  });

  app.post('/api/workshop-consultant', async (req, res) => {
    let validated;
    try {
      validated = validateConsultantPayload(req.body);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid consultant question.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'AI Workshop Consultant is unavailable because GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const historyText =
        validated.history.length > 0
          ? `Recent conversation:\n${validated.history
              .map((m) => `${m.role === 'user' ? 'Carpenter' : 'Consultant'}: ${m.text}`)
              .join('\n')}\n\n`
          : '';

      const contextText = validated.workshopContextSummary
        ? `Live Workshop Snapshot:\n${validated.workshopContextSummary}\n\n`
        : '';

      const langNote =
        validated.language === 'si'
          ? 'Respond primarily in natural Sinhala (with English technical terms where helpful).'
          : validated.language === 'ta'
            ? 'Respond primarily in natural Tamil (with English technical terms where helpful).'
            : validated.language === 'en'
              ? 'Respond in clear English.'
              : 'Respond in the same language used in the carpenter question (Sinhala, Tamil, or English).';

      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `${contextText}${historyText}Carpenter Question:\n${validated.question}`,
          config: {
            systemInstruction: [
              'You are a senior master carpenter, timber engineer, and workshop operations consultant in Sri Lanka.',
              'Advise clearly on material requirements (teak, jak/kos, mahogany, 18mm/12mm/6mm plywood, melamine MDF), joinery methods (mortise & tenon, dovetail, dado, pocket hole, dowels), calculation checks, finishing/edging, and project scheduling.',
              'Reference the live workshop snapshot whenever relevant to the question, and recommend concrete next actions without inventing missing project numbers.',
              langNote,
            ].join(' '),
            responseMimeType: 'application/json',
            responseSchema: WORKSHOP_CONSULTANT_SCHEMA,
          },
        })
      );

      const consult = normalizeConsultantResponse(response.text ?? '');
      res.json(consult);
    } catch (err) {
      const message = extractCleanApiErrorMessage(err, 'Failed to get AI Workshop Consultant answer.');
      const status = getErrorStatus(err);
      const safeStatus = status >= 400 && status < 600 ? status : 500;
      res.status(safeStatus).json({ error: message });
    }
  });

  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.too.large') {
      res.status(413).json({ error: 'Uploaded payload exceeds the maximum request limit.' });
      return;
    }
    next(err);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Woodify server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Woodify server:', err);
  process.exit(1);
});
