import type {
  LengthUnit,
  SinhalaVoiceAssistantResult,
  SinhalaVoiceCalculationIntent,
  SinhalaVoiceComputedMetrics,
  VoiceLanguageHint,
} from '../types/karumate.ts';
import {
  SQ_MM_PER_SQ_FT,
  SQ_MM_PER_SQ_M,
  cleanFloat,
  fromMm,
  toMm,
} from '../calculations/units.ts';

const MM_PER_FT = toMm(1, 'ft');
const MM_PER_INCH = toMm(1, 'in');
import {
  ALLOWED_AUDIO_MIME_TYPES,
  MAX_AUDIO_BYTES,
  MAX_TRANSCRIPT_CHARS,
  estimateAudioBase64Bytes,
  normalizeAudioMimeType,
  type AllowedAudioMimeType,
} from './voiceMeasurement.ts';

export interface ValidatedSinhalaVoiceRequest {
  mode: 'audio' | 'text';
  audioBase64: string;
  mimeType: AllowedAudioMimeType | null;
  transcriptText: string;
  languageHint: VoiceLanguageHint;
}

const VALID_UNITS: LengthUnit[] = ['mm', 'cm', 'm', 'in', 'ft'];
const VALID_INTENTS: SinhalaVoiceCalculationIntent[] = [
  'area',
  'volume',
  'perimeter',
  'sheet_estimate',
  'timber_volume',
  'unit_conversion',
  'general_calc',
];

export function validateSinhalaVoicePayload(raw: unknown): ValidatedSinhalaVoiceRequest {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid Sinhala Voice Assistant request.');
  }

  const body = raw as Record<string, unknown>;
  const validLangs: VoiceLanguageHint[] = ['auto', 'si', 'ta', 'en'];
  const languageHint = validLangs.includes(body.languageHint as VoiceLanguageHint)
    ? (body.languageHint as VoiceLanguageHint)
    : 'si';

  const rawTranscript =
    typeof body.transcriptText === 'string' ? body.transcriptText.trim() : '';
  const rawAudio = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';

  if (rawAudio) {
    const rawMime = typeof body.mimeType === 'string' ? body.mimeType : '';
    const normalizedMime = normalizeAudioMimeType(rawMime);
    if (!ALLOWED_AUDIO_MIME_TYPES.includes(normalizedMime as AllowedAudioMimeType)) {
      throw new Error(
        'Unsupported audio format. Please record with your microphone or upload WebM, MP4, MP3, WAV, or OGG audio.'
      );
    }

    const stripped = rawAudio
      .replace(/^data:audio\/[a-z0-9.+-]+(?:;[^;,]+=[^;,]+)*;base64,/i, '')
      .replace(/\s+/g, '');

    if (!stripped || !/^[A-Za-z0-9+/]+={0,2}$/.test(stripped)) {
      throw new Error('Recorded audio data is empty or invalid.');
    }

    const byteLength = estimateAudioBase64Bytes(stripped);
    if (byteLength <= 0 || byteLength > MAX_AUDIO_BYTES) {
      throw new Error('Audio recording must be 10 MB or smaller.');
    }

    return {
      mode: 'audio',
      audioBase64: stripped,
      mimeType: normalizedMime as AllowedAudioMimeType,
      transcriptText: rawTranscript.slice(0, MAX_TRANSCRIPT_CHARS),
      languageHint,
    };
  }

  if (!rawTranscript) {
    throw new Error('Please speak or type a Sinhala, Tamil, or English carpentry calculation question.');
  }

  if (rawTranscript.length > MAX_TRANSCRIPT_CHARS) {
    throw new Error(`Voice query must be ${MAX_TRANSCRIPT_CHARS} characters or less.`);
  }

  return {
    mode: 'text',
    audioBase64: '',
    mimeType: null,
    transcriptText: rawTranscript,
    languageHint,
  };
}

export function computeVoiceCalculationMetrics(params: {
  unit: LengthUnit;
  length: number | null;
  width: number | null;
  height: number | null;
  thickness: number | null;
  quantity: number;
}): SinhalaVoiceComputedMetrics {
  const { unit, length, width, height, thickness, quantity } = params;
  const qty = Number.isFinite(quantity) && quantity >= 1 ? Math.round(quantity) : 1;

  if (length === null || length <= 0 || width === null || width <= 0) {
    return {
      areaSqFt: null,
      areaSqM: null,
      areaSqIn: null,
      perimeterFt: null,
      perimeterM: null,
      volumeCuFt: null,
      volumeCuM: null,
      boardFeet: null,
      estimatedSheets8x4: null,
    };
  }

  const lenMm = toMm(length, unit);
  const widMm = toMm(width, unit);

  const singleAreaSqMm = lenMm * widMm;
  const totalAreaSqMm = singleAreaSqMm * qty;

  const areaSqFt = cleanFloat(totalAreaSqMm / SQ_MM_PER_SQ_FT, 4);
  const areaSqM = cleanFloat(totalAreaSqMm / SQ_MM_PER_SQ_M, 4);
  const areaSqIn = cleanFloat(totalAreaSqMm / (MM_PER_INCH * MM_PER_INCH), 3);

  const singlePerimeterMm = 2 * (lenMm + widMm);
  const perimeterFt = cleanFloat((singlePerimeterMm * qty) / MM_PER_FT, 4);
  const perimeterM = cleanFloat((singlePerimeterMm * qty) / 1000, 4);

  // Depth / height / thickness third dimension (thickness takes precedence if height omitted)
  const thirdVal = height !== null && height > 0 ? height : thickness !== null && thickness > 0 ? thickness : null;
  let volumeCuFt: number | null = null;
  let volumeCuM: number | null = null;
  let boardFeet: number | null = null;

  if (thirdVal !== null) {
    const thirdMm = toMm(thirdVal, unit);
    const totalVolCuMm = totalAreaSqMm * thirdMm;
    const cuFtMm = Math.pow(MM_PER_FT, 3);
    volumeCuFt = cleanFloat(totalVolCuMm / cuFtMm, 4);
    volumeCuM = cleanFloat(totalVolCuMm / 1_000_000_000, 5);
    const thirdInches = fromMm(thirdMm, 'in');
    boardFeet = cleanFloat(areaSqFt * thirdInches, 3);
  }

  // Standard 8ft x 4ft (2440 x 1220 mm) sheet yield estimate
  const stdSheetAreaSqMm = 2440 * 1220;
  const estimatedSheets8x4 = Math.max(1, Math.ceil(totalAreaSqMm / stdSheetAreaSqMm));

  return {
    areaSqFt,
    areaSqM,
    areaSqIn,
    perimeterFt,
    perimeterM,
    volumeCuFt,
    volumeCuM,
    boardFeet,
    estimatedSheets8x4,
  };
}

function toOptPos(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num) || num <= 0 || num > 1_000_000) return null;
  return cleanFloat(num, 4);
}

export function normalizeSinhalaVoiceResponse(
  rawJsonOrObj: unknown,
  fallbackTranscript = ''
): SinhalaVoiceAssistantResult {
  let parsed: unknown = rawJsonOrObj;
  if (typeof rawJsonOrObj === 'string') {
    const trimmed = rawJsonOrObj
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '');
    if (!trimmed) {
      throw new Error('No calculation response was returned from the voice assistant.');
    }
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('Could not parse structured calculation from the voice assistant.');
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid Sinhala Voice Assistant response format.');
  }

  const obj = parsed as Record<string, unknown>;
  const transcript =
    typeof obj.transcript === 'string' && obj.transcript.trim()
      ? obj.transcript.trim().slice(0, MAX_TRANSCRIPT_CHARS)
      : fallbackTranscript.trim();

  const rawLang = typeof obj.detectedLanguage === 'string' ? obj.detectedLanguage.trim().toLowerCase() : 'si';
  const detectedLanguage: SinhalaVoiceAssistantResult['detectedLanguage'] =
    rawLang === 'en' || rawLang === 'si' || rawLang === 'ta' || rawLang === 'mixed'
      ? rawLang
      : 'si';

  const rawIntent = typeof obj.intent === 'string' ? obj.intent.trim().toLowerCase() : 'general_calc';
  const intent: SinhalaVoiceCalculationIntent = VALID_INTENTS.includes(
    rawIntent as SinhalaVoiceCalculationIntent
  )
    ? (rawIntent as SinhalaVoiceCalculationIntent)
    : 'general_calc';

  const rawUnit = typeof obj.unit === 'string' ? obj.unit.trim().toLowerCase() : 'ft';
  const unit: LengthUnit = VALID_UNITS.includes(rawUnit as LengthUnit)
    ? (rawUnit as LengthUnit)
    : 'ft';

  const length = toOptPos(obj.length);
  const width = toOptPos(obj.width);
  const height = toOptPos(obj.height);
  const thickness = toOptPos(obj.thickness);
  const qtyNum = Number(obj.quantity);
  const quantity = Number.isFinite(qtyNum) && qtyNum >= 1 ? Math.min(Math.round(qtyNum), 1000) : 1;

  const computed = computeVoiceCalculationMetrics({
    unit,
    length,
    width,
    height,
    thickness,
    quantity,
  });

  const subject =
    typeof obj.subject === 'string' && obj.subject.trim()
      ? obj.subject.trim().slice(0, 120)
      : 'Timber / Board';

  const spokenAnswer =
    typeof obj.spokenAnswer === 'string' && obj.spokenAnswer.trim()
      ? obj.spokenAnswer.trim().slice(0, 1000)
      : computed.areaSqFt !== null
        ? `වර්ගඵලය වර්ග අඩි ${computed.areaSqFt} (වර්ග මීටර් ${computed.areaSqM}) කි.`
        : 'ගණනය කිරීම සම්පූර්ණයි.';

  const formulaUsed =
    typeof obj.formulaUsed === 'string' && obj.formulaUsed.trim()
      ? obj.formulaUsed.trim().slice(0, 240)
      : length !== null && width !== null
        ? `${length} ${unit} × ${width} ${unit}${quantity > 1 ? ` × ${quantity}` : ''}`
        : 'Conversion / Workshop Math';

  const notes =
    typeof obj.notes === 'string' ? obj.notes.trim().slice(0, 300) : '';

  return {
    transcript,
    detectedLanguage,
    intent,
    subject,
    unit,
    length,
    width,
    height,
    thickness,
    quantity,
    spokenAnswer,
    formulaUsed,
    computed,
    notes,
    source: 'ai',
  };
}

/**
 * Deterministic offline calculator for common Sinhala / English / Tamil workshop queries
 * e.g. "අඩි 6ක් දිග, අඩි 3ක් පළල ලෑල්ලක වර්ගඵලය කීයද?"
 */
export function tryLocalSinhalaMathParse(rawText: string): SinhalaVoiceAssistantResult | null {
  const text = rawText.trim();
  if (!text) return null;

  const hasSinhala = /[\u0D80-\u0DFF]/.test(text);
  const hasTamil = /[\u0B80-\u0BFF]/.test(text);
  const detectedLanguage: SinhalaVoiceAssistantResult['detectedLanguage'] = hasSinhala
    ? 'si'
    : hasTamil
      ? 'ta'
      : 'en';

  // Detect overall primary unit in the query
  let unit: LengthUnit = 'ft';
  if (/(මිලිමීටර්|millimet|(?:\b|\d)mm\b)/i.test(text)) unit = 'mm';
  else if (/(සෙන්ටිමීටර්|centimet|(?:\b|\d)cm\b)/i.test(text)) unit = 'cm';
  else if (/(මීටර්|meter|metre|(?:\b|\d)m\b)/i.test(text) && !/(mm|cm)/i.test(text)) unit = 'm';
  else if (/(අඟල්|අඟල|inch|inches|angal|(?:\b|\d)in\b)/i.test(text) && !/(අඩි|feet|ft)/i.test(text)) unit = 'in';
  else if (/(අඩි|අඩිය|feet|foot|adi|(?:\b|\d)ft\b)/i.test(text)) unit = 'ft';

  // Extract dimension numbers cleanly (ignoring quantity numbers preceded by කෑලි/pieces/qty)
  const qtyMatch =
    text.match(/(?:කෑලි|කැබලි|pieces?|pcs|qty|sheets?)\s*(\d+)/i) ||
    text.match(/(\d+)\s*(?:කෑලි|කැබලි|pieces?|pcs|sheets?|ක්\s*(?:ඕන|ඕනෑ))/i);
  const quantity = qtyMatch ? Math.max(1, Math.min(1000, Number.parseInt(qtyMatch[1], 10))) : 1;

  // Extract length / width / height numbers in order of appearance (excluding exact matched quantity token index if any)
  const numbers: number[] = [];
  const numRegex = /\d+(?:\.\d+)?/g;
  let match: RegExpExecArray | null;
  while ((match = numRegex.exec(text)) !== null) {
    const val = Number.parseFloat(match[0]);
    if (Number.isFinite(val) && val > 0) {
      // Skip if this exact number was parsed as quantity
      if (qtyMatch && match[0] === qtyMatch[1] && numbers.length >= 2) {
        continue;
      }
      numbers.push(val);
    }
  }

  if (numbers.length < 2) {
    return null;
  }

  const length = numbers[0];
  const width = numbers[1];
  const height = numbers.length >= 3 ? numbers[2] : null;

  const isVolume =
    height !== null ||
    /(පරිමාව|ඝන|volume|cubic|cu\.?\s*ft|board\s*feet|කියුබික්)/i.test(text);
  const isPerimeter = /(වටප්‍රමාණය|perimeter)/i.test(text);
  const isSheet = /(ප්ලයිවුඩ්|plywood|sheet|බෝඩ්|board|sheets)/i.test(text);

  const intent: SinhalaVoiceCalculationIntent = isVolume
    ? 'volume'
    : isPerimeter
      ? 'perimeter'
      : isSheet
        ? 'sheet_estimate'
        : 'area';

  const computed = computeVoiceCalculationMetrics({
    unit,
    length,
    width,
    height,
    thickness: null,
    quantity,
  });

  if (computed.areaSqFt === null) return null;

  const subject = /ලෑල්ල|plank|board/i.test(text)
    ? hasSinhala
      ? 'ලෑල්ල (Plank / Board)'
      : 'Timber Plank / Board'
    : /ප්ලයිවුඩ්|plywood/i.test(text)
      ? 'Plywood Sheet'
      : hasSinhala
        ? 'ලී / බෝඩ් මිනුම'
        : 'Timber / Sheet Panel';

  let spokenAnswer = '';
  if (hasSinhala) {
    if (isVolume && computed.volumeCuFt !== null) {
      spokenAnswer = `පරිමාව ඝන අඩි ${computed.volumeCuFt} (ඝන මීටර් ${computed.volumeCuM}) සහ මතුපිට වර්ගඵලය වර්ග අඩි ${computed.areaSqFt} කි.`;
    } else if (isPerimeter && computed.perimeterFt !== null) {
      spokenAnswer = `වටප්‍රමාණය අඩි ${computed.perimeterFt} (මීටර් ${computed.perimeterM}) සහ වර්ගඵලය වර්ග අඩි ${computed.areaSqFt} කි.`;
    } else {
      spokenAnswer = `${length} × ${width} ${unit === 'ft' ? 'අඩි' : unit} ${subject} වර්ගඵලය වර්ග අඩි ${computed.areaSqFt} (වර්ග මීටර් ${computed.areaSqM}) කි.`;
    }
  } else {
    spokenAnswer =
      isVolume && computed.volumeCuFt !== null
        ? `Volume is ${computed.volumeCuFt} cu ft (${computed.volumeCuM} cu m) and surface area is ${computed.areaSqFt} sq ft.`
        : `Area is ${computed.areaSqFt} sq ft (${computed.areaSqM} sq m), perimeter is ${computed.perimeterFt} ft.`;
  }

  return {
    transcript: text,
    detectedLanguage,
    intent,
    subject,
    unit,
    length,
    width,
    height,
    thickness: null,
    quantity,
    spokenAnswer,
    formulaUsed: `${length} ${unit} × ${width} ${unit}${height ? ` × ${height} ${unit}` : ''}${quantity > 1 ? ` × ${quantity} pcs` : ''}`,
    computed,
    notes: hasSinhala
      ? 'සම්මත 8×4 ප්ලයිවුඩ් පුවරු ඇස්තමේන්තුව සහ පරිමාවන් නිවැරදි දශම ගණනයෙන් ලබා දී ඇත.'
      : 'Exact deterministic woodworking area, perimeter & sheet calculation.',
    source: 'offline_calc',
  };
}
