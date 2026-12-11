import type {
  CutPart,
  LengthUnit,
  MaterialPreset,
  VoiceLanguageHint,
  VoiceMeasurementEntry,
  VoiceMeasurementResult,
} from '../types/karumate.ts';
import { cleanFloat, fromMm, toMm } from '../calculations/units.ts';

export const ALLOWED_AUDIO_MIME_TYPES = [
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/aac',
] as const;

export type AllowedAudioMimeType = (typeof ALLOWED_AUDIO_MIME_TYPES)[number];

export const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_TRANSCRIPT_CHARS = 1500;

export interface ValidatedVoiceRequest {
  mode: 'audio' | 'text';
  audioBase64: string;
  mimeType: AllowedAudioMimeType | null;
  transcriptText: string;
  languageHint: VoiceLanguageHint;
  targetUnit: LengthUnit | 'auto';
}

export function normalizeAudioMimeType(rawMime: string): string {
  const base = rawMime.trim().toLowerCase().split(';')[0]?.trim() ?? '';
  if (base === 'audio/mp3') return 'audio/mpeg';
  return base;
}

export function estimateAudioBase64Bytes(cleanBase64: string): number {
  const len = cleanBase64.length;
  if (len === 0) return 0;
  let padding = 0;
  if (cleanBase64.endsWith('==')) padding = 2;
  else if (cleanBase64.endsWith('=')) padding = 1;
  return Math.floor((len * 3) / 4) - padding;
}

export function validateVoicePayload(raw: unknown): ValidatedVoiceRequest {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid voice measurement request.');
  }

  const body = raw as Record<string, unknown>;
  const validLangs: VoiceLanguageHint[] = ['auto', 'en', 'si', 'ta'];
  const languageHint = validLangs.includes(body.languageHint as VoiceLanguageHint)
    ? (body.languageHint as VoiceLanguageHint)
    : 'auto';

  const validUnits: Array<LengthUnit | 'auto'> = ['auto', 'mm', 'cm', 'm', 'in', 'ft'];
  const targetUnit = validUnits.includes(body.targetUnit as LengthUnit | 'auto')
    ? (body.targetUnit as LengthUnit | 'auto')
    : 'auto';

  const rawTranscript =
    typeof body.transcriptText === 'string' ? body.transcriptText.trim() : '';
  const rawAudio = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';

  if (rawAudio) {
    const rawMime = typeof body.mimeType === 'string' ? body.mimeType : '';
    const normalizedMime = normalizeAudioMimeType(rawMime);
    if (!ALLOWED_AUDIO_MIME_TYPES.includes(normalizedMime as AllowedAudioMimeType)) {
      throw new Error(
        'Unsupported audio format. Please record using your microphone or upload WebM, MP4, MP3, WAV, or OGG audio.'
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
      targetUnit,
    };
  }

  if (!rawTranscript) {
    throw new Error('Please record a spoken measurement or type a phrase to parse.');
  }

  if (rawTranscript.length > MAX_TRANSCRIPT_CHARS) {
    throw new Error(`Spoken measurement phrase must be ${MAX_TRANSCRIPT_CHARS} characters or less.`);
  }

  return {
    mode: 'text',
    audioBase64: '',
    mimeType: null,
    transcriptText: rawTranscript,
    languageHint,
    targetUnit,
  };
}

const VALID_UNITS: LengthUnit[] = ['mm', 'cm', 'm', 'in', 'ft'];
const VALID_DETECTED_LANGS = ['en', 'si', 'ta', 'mixed'] as const;

function toPositiveNumber(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num) || num <= 0 || num > 1_000_000) return null;
  return cleanFloat(num);
}

function toPositiveInt(val: unknown, fallback = 1): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num) || num < 1) return fallback;
  return Math.min(Math.round(num), 1000);
}

export function convertVoiceEntryUnit(
  entry: VoiceMeasurementEntry,
  targetUnit: LengthUnit
): VoiceMeasurementEntry {
  if (entry.unit === targetUnit) return entry;
  const convert = (val: number | null): number | null => {
    if (val === null) return null;
    return fromMm(toMm(val, entry.unit), targetUnit);
  };

  return {
    ...entry,
    unit: targetUnit,
    length: fromMm(toMm(entry.length, entry.unit), targetUnit),
    width: convert(entry.width),
    height: convert(entry.height),
    thickness: convert(entry.thickness),
  };
}

export function normalizeVoiceMeasurementResponse(
  rawJsonOrObj: unknown,
  fallbackTranscript = '',
  targetUnit: LengthUnit | 'auto' = 'auto'
): VoiceMeasurementResult {
  let parsed: unknown = rawJsonOrObj;
  if (typeof rawJsonOrObj === 'string') {
    const trimmed = rawJsonOrObj
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '');
    if (!trimmed) {
      throw new Error('No structured measurements were returned. Try speaking clearly with numbers and units.');
    }
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('Could not parse structured measurement entries from speech.');
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid structured measurement format.');
  }

  const obj = parsed as Record<string, unknown>;
  const transcript =
    typeof obj.transcript === 'string' && obj.transcript.trim()
      ? obj.transcript.trim().slice(0, MAX_TRANSCRIPT_CHARS)
      : fallbackTranscript.trim();

  const rawDetected =
    typeof obj.detectedLanguage === 'string' ? obj.detectedLanguage.trim().toLowerCase() : 'en';
  const detectedLanguage = (VALID_DETECTED_LANGS as readonly string[]).includes(rawDetected)
    ? (rawDetected as VoiceMeasurementResult['detectedLanguage'])
    : 'en';

  const rawEntries = Array.isArray(obj.entries) ? obj.entries : [];
  const normalizedEntries: VoiceMeasurementEntry[] = rawEntries
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const unitRaw = typeof item.unit === 'string' ? item.unit.trim().toLowerCase() : 'mm';
      const unit: LengthUnit = VALID_UNITS.includes(unitRaw as LengthUnit)
        ? (unitRaw as LengthUnit)
        : 'mm';

      const length = toPositiveNumber(item.length);
      if (length === null) return null;

      const entryLangRaw =
        typeof item.detectedLanguage === 'string'
          ? item.detectedLanguage.trim().toLowerCase()
          : detectedLanguage;
      const entryLang = (VALID_DETECTED_LANGS as readonly string[]).includes(entryLangRaw)
        ? (entryLangRaw as VoiceMeasurementEntry['detectedLanguage'])
        : detectedLanguage;

      const entry: VoiceMeasurementEntry = {
        id: `voice-${idx + 1}`,
        label:
          typeof item.label === 'string' && item.label.trim()
            ? item.label.trim().slice(0, 100)
            : `Measurement ${idx + 1}`,
        unit,
        length,
        width: toPositiveNumber(item.width),
        height: toPositiveNumber(item.height),
        thickness: toPositiveNumber(item.thickness),
        quantity: toPositiveInt(item.quantity, 1),
        detectedLanguage: entryLang,
        notes: typeof item.notes === 'string' ? item.notes.trim().slice(0, 200) : '',
      };

      return targetUnit !== 'auto' ? convertVoiceEntryUnit(entry, targetUnit) : entry;
    })
    .filter((entry): entry is VoiceMeasurementEntry => entry !== null);

  if (normalizedEntries.length === 0) {
    throw new Error(
      'No valid numeric measurements were detected. Include dimensions and units such as mm, cm, m, inches, or feet.'
    );
  }

  return {
    transcript,
    detectedLanguage,
    entries: normalizedEntries,
  };
}

export function voiceEntriesToCutParts(
  entries: VoiceMeasurementEntry[],
  presets: MaterialPreset[],
  generateId: (prefix: string) => string
): CutPart[] {
  const defaultPresetId = presets[0]?.id ?? '';
  return entries
    .filter((entry) => entry.length > 0 && (entry.width ?? 0) > 0)
    .map((entry) => ({
      id: generateId('part'),
      name: entry.label,
      length: entry.length,
      width: entry.width as number,
      thickness:
        entry.thickness ??
        (entry.unit === 'mm'
          ? 18
          : fromMm(18, entry.unit)),
      unit: entry.unit,
      quantity: entry.quantity,
      materialPresetId: defaultPresetId,
      grainLock: 'none',
      notes: entry.notes || undefined,
    }));
}
