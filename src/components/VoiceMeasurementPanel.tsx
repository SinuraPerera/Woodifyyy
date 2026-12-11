import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkCheck,
  Calculator,
  ClipboardList,
  Loader2,
  Mic,
  Square,
  Trash2,
  WifiOff,
} from 'lucide-react';
import type {
  CutList,
  LengthUnit,
  MaterialPreset,
  MeasurementRecord,
  Project,
  VoiceLanguageHint,
  VoiceMeasurementEntry,
  VoiceMeasurementResult,
} from '../types/karumate';
import { useI18n } from '../i18n/I18nContext';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { createId } from '../hooks/useWorkshopStore';
import { calculateGeometry } from '../calculations/geometry';
import {
  LENGTH_UNITS,
  formatMeasure,
  parseStrictPositiveNumber,
} from '../calculations/units';
import {
  convertVoiceEntryUnit,
  voiceEntriesToCutParts,
} from '../utils/voiceMeasurement';

interface VoiceMeasurementPanelProps {
  defaultUnit: LengthUnit;
  defaultWastage: number;
  projects: Project[];
  presets: MaterialPreset[];
  onApplyToCalculator: (entry: VoiceMeasurementEntry) => void;
  onSaveMeasurement: (record: MeasurementRecord) => Promise<void>;
  onSendToCutList?: (cutList: CutList) => Promise<void>;
}

const SAMPLE_PHRASES: Record<'si' | 'ta' | 'en', string> = {
  si: 'අල්මාරි පැති ලෑල්ල දිග අඩි 7යි, පළල අඟල් 22යි, ඝනකම මිලිමීටර් 18යි, කෑලි 2යි. රාක්ක 4ක් දිග 572 මිලිමීටර්, පළල 520 මිලිමීටර්.',
  ta: 'மேசை மேல் பலகை நீளம் 5 அடி, அகலம் 3 அடி, தடிமன் 25 மில்லிமீட்டர். கால் நீளம் 730 மில்லிமீட்டர், எண்ணிக்கை 4.',
  en: 'Wardrobe door height 2050 mm, width 595 mm, thickness 18 mm, quantity 2. Internal shelf 572 by 520 mm, quantity 4.',
};

function pickSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

export const VoiceMeasurementPanel: React.FC<VoiceMeasurementPanelProps> = ({
  defaultUnit,
  defaultWastage,
  projects,
  presets,
  onApplyToCalculator,
  onSaveMeasurement,
  onSendToCutList,
}) => {
  const { t } = useI18n();
  const isOnline = useOnlineStatus();

  const [languageHint, setLanguageHint] = useState<VoiceLanguageHint>('auto');
  const [targetUnit, setTargetUnit] = useState<LengthUnit | 'auto'>('auto');
  const [phraseInput, setPhraseInput] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusFeedback, setStatusFeedback] = useState('');

  const [result, setResult] = useState<VoiceMeasurementResult | null>(null);
  const [entries, setEntries] = useState<VoiceMeasurementEntry[]>([]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const cleanupRecordingResources = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanupRecordingResources();
    };
  }, []);

  const submitVoicePayload = async (payload: {
    audioBase64?: string;
    mimeType?: string;
    transcriptText?: string;
  }) => {
    setErrorMsg('');
    setStatusFeedback('');

    if (!isOnline) {
      setErrorMsg(t('voice.offlineNotice'));
      return;
    }

    setIsProcessing(true);
    try {
      const response = await fetch('/api/voice-measurement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          languageHint,
          targetUnit,
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | (VoiceMeasurementResult & { error?: string })
        | { error?: string }
        | null;

      if (!response.ok || !data || !('entries' in data)) {
        const msg =
          data && 'error' in data && typeof data.error === 'string'
            ? data.error
            : t('voice.errorParse');
        setErrorMsg(msg);
        return;
      }

      setResult(data);
      setEntries(data.entries);
      if (data.transcript && !payload.transcriptText) {
        setPhraseInput(data.transcript);
      }
    } catch {
      setErrorMsg(t('voice.errorNetwork'));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStartRecording = async () => {
    setErrorMsg('');
    setStatusFeedback('');

    if (!isOnline) {
      setErrorMsg(t('voice.offlineNotice'));
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg(t('voice.micUnsupported'));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = pickSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        cleanupRecordingResources();
        setIsRecording(false);

        if (blob.size === 0) {
          setErrorMsg(t('voice.errorEmptyAudio'));
          return;
        }

        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (!dataUrl) {
            setErrorMsg(t('voice.errorEmptyAudio'));
            return;
          }
          void submitVoicePayload({
            audioBase64: dataUrl,
            mimeType: finalMime,
          });
        };
        reader.onerror = () => {
          setErrorMsg(t('voice.errorEmptyAudio'));
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => {
          if (prev >= 59) {
            recorder.stop();
            return 60;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      cleanupRecordingResources();
      setIsRecording(false);
      setErrorMsg(t('voice.micDenied'));
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      cleanupRecordingResources();
      setIsRecording(false);
    }
  };

  const handleParseText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phraseInput.trim()) {
      setErrorMsg(t('voice.errorEmptyText'));
      return;
    }
    void submitVoicePayload({ transcriptText: phraseInput.trim() });
  };

  const handleUpdateEntry = (id: string, patch: Partial<VoiceMeasurementEntry>) => {
    setEntries((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleChangeEntryUnit = (id: string, newUnit: LengthUnit) => {
    setEntries((prev) =>
      prev.map((item) => (item.id === id ? convertVoiceEntryUnit(item, newUnit) : item))
    );
  };

  const buildMeasurementRecord = (entry: VoiceMeasurementEntry): MeasurementRecord | null => {
    if (entry.width !== null && entry.width > 0) {
      const geom = calculateGeometry({
        lengthRaw: entry.length,
        widthRaw: entry.width,
        heightRaw: entry.height,
        unit: entry.unit,
      });
      if (!geom.valid) return null;
      return {
        id: createId('meas'),
        projectId: selectedProjectId || null,
        label: entry.label,
        mode: 'dimensions',
        inputUnit: entry.unit,
        lengthInput: entry.length,
        widthInput: entry.width,
        heightInput: entry.height,
        areaSqMm: geom.areaSqMm,
        perimeterMm: geom.perimeterMm,
        volumeCuMm: geom.volumeCuMm,
        diagonal2dMm: geom.diagonal2dMm,
        diagonal3dMm: geom.diagonal3dMm,
        createdAt: new Date().toISOString(),
      };
    }

    return {
      id: createId('meas'),
      projectId: selectedProjectId || null,
      label: entry.label,
      mode: 'converter',
      inputUnit: entry.unit,
      lengthInput: entry.length,
      widthInput: null,
      heightInput: entry.height,
      areaSqMm: null,
      perimeterMm: null,
      volumeCuMm: null,
      diagonal2dMm: null,
      diagonal3dMm: null,
      createdAt: new Date().toISOString(),
    };
  };

  const handleSaveEntry = async (entry: VoiceMeasurementEntry) => {
    const rec = buildMeasurementRecord(entry);
    if (!rec) return;
    await onSaveMeasurement(rec);
    setStatusFeedback(`${t('common.saved')}: ${entry.label}`);
    setTimeout(() => setStatusFeedback(''), 2500);
  };

  const handleSaveAllEntries = async () => {
    let savedCount = 0;
    for (const entry of entries) {
      const rec = buildMeasurementRecord(entry);
      if (rec) {
        await onSaveMeasurement(rec);
        savedCount += 1;
      }
    }
    if (savedCount > 0) {
      setStatusFeedback(`${t('common.saved')} (${savedCount})`);
      setTimeout(() => setStatusFeedback(''), 2500);
    }
  };

  const handleSendAllToCutList = async () => {
    if (!onSendToCutList) return;
    const parts = voiceEntriesToCutParts(entries, presets, createId);
    if (parts.length === 0) {
      setErrorMsg(t('voice.needLengthWidthForCutList'));
      return;
    }
    const now = new Date().toISOString();
    await onSendToCutList({
      id: createId('cut'),
      projectId: selectedProjectId || null,
      title: `Voice Cut List (${entries[0]?.label ?? defaultUnit})`,
      wastagePercent: defaultWastage,
      parts,
      createdAt: now,
      updatedAt: now,
    });
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const langBadgeLabel = (code: 'en' | 'si' | 'ta' | 'mixed') => {
    if (code === 'si') return 'සිංහල';
    if (code === 'ta') return 'தமிழ்';
    if (code === 'mixed') return 'SI / TA / EN';
    return 'English';
  };

  return (
    <div className="space-y-6">
      {!isOnline && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#D0C3B4] bg-[#F3ECE2] px-4 py-3 text-sm text-[#4A2E17]">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>{t('voice.offlineNotice')}</span>
        </div>
      )}

      {/* Voice Controls & Spoken Phrase Card */}
      <section className="grid grid-cols-1 gap-6 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:grid-cols-12">
        {/* Left: Microphone Recorder & Language / Unit Preferences */}
        <div className="space-y-4 lg:col-span-5">
          <div>
            <h3 className="font-display text-lg font-bold text-[#231F1D]">
              {t('voice.heading')}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#5C524A]">
              {t('voice.subheading')}
            </p>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#5C524A] mb-1.5">
              {t('voice.spokenLanguage')}
            </span>
            <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-[#E5DDD2] bg-[#F3ECE2] p-1">
              {(
                [
                  { id: 'auto', label: t('voice.lang.auto') },
                  { id: 'si', label: 'සිංහල' },
                  { id: 'ta', label: 'தமிழ்' },
                  { id: 'en', label: 'EN' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLanguageHint(opt.id)}
                  className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold transition-colors ${
                    languageHint === opt.id
                      ? 'bg-[#231F1D] text-white'
                      : 'text-[#4A2E17] hover:text-[#231F1D]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="voice-target-unit" className="block text-xs font-semibold text-[#5C524A] mb-1">
                {t('voice.outputUnit')}
              </label>
              <select
                id="voice-target-unit"
                value={targetUnit}
                onChange={(e) => setTargetUnit(e.target.value as LengthUnit | 'auto')}
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm text-[#231F1D]"
              >
                <option value="auto">{t('voice.unitAuto')}</option>
                {LENGTH_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="voice-project" className="block text-xs font-semibold text-[#5C524A] mb-1">
                {t('measure.projectLink')}
              </label>
              <select
                id="voice-project"
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm text-[#231F1D]"
              >
                <option value="">{t('measure.noProject')}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Microphone Trigger */}
          <div className="rounded-2xl border border-[#E5DDD2] bg-[#FAF7F2] p-4 space-y-3">
            {!isRecording ? (
              <button
                type="button"
                disabled={isProcessing || !isOnline}
                onClick={() => void handleStartRecording()}
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#D97706] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#B45309] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>{t('voice.processing')}</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-5 w-5" />
                    <span>{t('voice.startRecording')}</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopRecording}
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#231F1D] px-5 py-3 text-sm font-bold text-[#F59E0B] transition-colors hover:bg-[#3A332E]"
              >
                <Square className="h-4 w-4 fill-current" />
                <span>
                  {t('voice.stopRecording')} ({formatTimer(recordingSeconds)})
                </span>
              </button>
            )}
            <p className="text-[11px] leading-snug text-[#5C524A] text-center">
              {t('voice.micHint')}
            </p>
          </div>
        </div>

        {/* Right: Dictation / Spoken Phrase Box & Quick Language Samples */}
        <form onSubmit={handleParseText} className="flex flex-col justify-between space-y-4 lg:col-span-7">
          <div className="space-y-3">
            <label htmlFor="voice-phrase-input" className="block text-sm font-semibold text-[#231F1D]">
              {t('voice.phraseLabel')}
            </label>
            <textarea
              id="voice-phrase-input"
              rows={4}
              maxLength={1500}
              value={phraseInput}
              onChange={(e) => setPhraseInput(e.target.value)}
              placeholder={t('voice.phrasePlaceholder')}
              className="w-full rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-3 text-sm text-[#231F1D] placeholder:text-[#9A8F84]"
            />

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#5C524A]">{t('voice.tryExample')}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLanguageHint('si');
                    setPhraseInput(SAMPLE_PHRASES.si);
                  }}
                  className="min-h-[36px] rounded-lg border border-[#D0C3B4] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#4A2E17] hover:bg-[#F3ECE2]"
                >
                  සිංහල Sample
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLanguageHint('ta');
                    setPhraseInput(SAMPLE_PHRASES.ta);
                  }}
                  className="min-h-[36px] rounded-lg border border-[#D0C3B4] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#4A2E17] hover:bg-[#F3ECE2]"
                >
                  தமிழ் Sample
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLanguageHint('en');
                    setPhraseInput(SAMPLE_PHRASES.en);
                  }}
                  className="min-h-[36px] rounded-lg border border-[#D0C3B4] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#4A2E17] hover:bg-[#F3ECE2]"
                >
                  English Sample
                </button>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
            >
              {errorMsg}
            </div>
          )}

          {statusFeedback && (
            <p role="status" className="text-xs font-semibold text-emerald-700">
              {statusFeedback}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFE8DE] pt-3">
            <span className="text-xs text-[#5C524A]">
              {t('voice.supportedUnitsHint')}
            </span>
            <button
              type="submit"
              disabled={isProcessing || isRecording || !phraseInput.trim() || !isOnline}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#231F1D] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#3A332E] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t('voice.processing')}</span>
                </>
              ) : (
                <span>{t('voice.convertBtn')}</span>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Structured Entries Output */}
      {result && (
        <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-5">
          <div className="flex flex-col gap-3 border-b border-[#EFE8DE] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-lg font-bold text-[#231F1D]">
                  {t('voice.structuredHeading')} ({entries.length})
                </h3>
                <span className="rounded-lg border border-[#D0C3B4] bg-[#F3ECE2] px-2.5 py-0.5 text-xs font-semibold text-[#4A2E17]">
                  {langBadgeLabel(result.detectedLanguage)}
                </span>
              </div>
              {result.transcript && (
                <p className="text-xs text-[#5C524A]">
                  “{result.transcript}”
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSaveAllEntries()}
                disabled={entries.length === 0}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3.5 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2] disabled:opacity-50"
              >
                <BookmarkCheck className="h-4 w-4" />
                <span>{t('voice.saveAll')}</span>
              </button>
              {onSendToCutList && (
                <button
                  type="button"
                  onClick={() => void handleSendAllToCutList()}
                  disabled={entries.filter((e) => e.width !== null && e.width > 0).length === 0}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309] disabled:opacity-50"
                >
                  <ClipboardList className="h-4 w-4" />
                  <span>{t('voice.sendToCutList')}</span>
                </button>
              )}
            </div>
          </div>

          {entries.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#5C524A]">
              No entries left. Record or enter a new measurement phrase above.
            </p>
          ) : (
            <div className="space-y-4">
              {entries.map((entry) => {
                const geom =
                  entry.width !== null && entry.width > 0
                    ? calculateGeometry({
                        lengthRaw: entry.length,
                        widthRaw: entry.width,
                        heightRaw: entry.height,
                        unit: entry.unit,
                      })
                    : null;

                return (
                  <div
                    key={entry.id}
                    className="rounded-2xl border border-[#E5DDD2] bg-[#FAF7F2] p-4 space-y-3"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <input
                        type="text"
                        aria-label="Measurement entry label"
                        value={entry.label}
                        onChange={(e) => handleUpdateEntry(entry.id, { label: e.target.value })}
                        className="min-h-[40px] flex-1 rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm font-bold text-[#231F1D]"
                      />
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onApplyToCalculator(entry)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#231F1D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3A332E]"
                        >
                          <Calculator className="h-3.5 w-3.5" />
                          <span>{t('voice.applyEntry')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveEntry(entry)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D0C3B4] bg-white px-3 py-1.5 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
                        >
                          <BookmarkCheck className="h-3.5 w-3.5" />
                          <span>{t('voice.saveEntry')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEntries((prev) => prev.filter((item) => item.id !== entry.id))
                          }
                          aria-label={`${t('common.delete')} ${entry.label}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5DDD2] bg-white text-[#5C524A] hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#5C524A] mb-1">
                          {t('measure.length')} ({entry.unit})
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={entry.length}
                          onChange={(e) => {
                            const val = parseStrictPositiveNumber(e.target.value);
                            if (val !== null) handleUpdateEntry(entry.id, { length: val });
                          }}
                          className="font-mono-num min-h-[40px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2.5 text-sm font-semibold text-[#231F1D]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#5C524A] mb-1">
                          {t('measure.width')} ({entry.unit})
                        </label>
                        <input
                          type="number"
                          step="any"
                          placeholder="—"
                          value={entry.width ?? ''}
                          onChange={(e) => {
                            if (!e.target.value.trim()) {
                              handleUpdateEntry(entry.id, { width: null });
                              return;
                            }
                            const val = parseStrictPositiveNumber(e.target.value);
                            if (val !== null) handleUpdateEntry(entry.id, { width: val });
                          }}
                          className="font-mono-num min-h-[40px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2.5 text-sm font-semibold text-[#231F1D]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#5C524A] mb-1">
                          {t('measure.height').replace(/\s*\([^)]*\)/, '')} ({entry.unit})
                        </label>
                        <input
                          type="number"
                          step="any"
                          placeholder="—"
                          value={entry.height ?? ''}
                          onChange={(e) => {
                            if (!e.target.value.trim()) {
                              handleUpdateEntry(entry.id, { height: null });
                              return;
                            }
                            const val = parseStrictPositiveNumber(e.target.value);
                            if (val !== null) handleUpdateEntry(entry.id, { height: val });
                          }}
                          className="font-mono-num min-h-[40px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2.5 text-sm font-semibold text-[#231F1D]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#5C524A] mb-1">
                          {t('cutlist.thickness')} ({entry.unit})
                        </label>
                        <input
                          type="number"
                          step="any"
                          placeholder="—"
                          value={entry.thickness ?? ''}
                          onChange={(e) => {
                            if (!e.target.value.trim()) {
                              handleUpdateEntry(entry.id, { thickness: null });
                              return;
                            }
                            const val = parseStrictPositiveNumber(e.target.value);
                            if (val !== null) handleUpdateEntry(entry.id, { thickness: val });
                          }}
                          className="font-mono-num min-h-[40px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2.5 text-sm font-semibold text-[#231F1D]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#5C524A] mb-1">
                          {t('measure.unit')}
                        </label>
                        <select
                          aria-label={`${entry.label} unit`}
                          value={entry.unit}
                          onChange={(e) =>
                            handleChangeEntryUnit(entry.id, e.target.value as LengthUnit)
                          }
                          className="min-h-[40px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2.5 text-sm font-semibold text-[#231F1D]"
                        >
                          {LENGTH_UNITS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#5C524A] mb-1">
                          {t('materials.quantity')}
                        </label>
                        <input
                          type="number"
                          min={1}
                          step={1}
                          value={entry.quantity}
                          onChange={(e) => {
                            const q = parseStrictPositiveNumber(e.target.value);
                            if (q !== null && Number.isInteger(q)) {
                              handleUpdateEntry(entry.id, { quantity: q });
                            }
                          }}
                          className="font-mono-num min-h-[40px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2.5 text-sm font-bold text-[#231F1D]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C524A]">
                      <span>{entry.notes || `${entry.length} ${entry.unit}`}</span>
                      {geom && geom.valid && (
                        <span className="font-mono-num font-semibold text-[#4A2E17]">
                          {t('measure.area')}: {formatMeasure(geom.areaSqM, 3)} m² ({formatMeasure(geom.areaSqFt, 2)} ft²) · Diag:{' '}
                          {formatMeasure(geom.diagonal2dUnit, 2)} {entry.unit}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
