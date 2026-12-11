import React, { useEffect, useRef, useState } from 'react';
import {
  Calculator,
  ClipboardList,
  Loader2,
  Mic,
  Send,
  Sparkles,
  Square,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { formatMeasure, fromMm } from '../../calculations/units';
import { useOnlineStatus } from '../../hooks/usePWAInstall';
import { useI18n } from '../../i18n/I18nContext';
import type {
  CutList,
  LengthUnit,
  MaterialPreset,
  SinhalaVoiceAssistantResult,
  VoiceLanguageHint,
} from '../../types/karumate';
import { tryLocalSinhalaMathParse } from '../../utils/sinhalaVoiceAssistant';
import { normalizeAudioMimeType } from '../../utils/voiceMeasurement';

interface SinhalaVoiceAssistantPanelProps {
  defaultUnit: LengthUnit;
  defaultWastage: number;
  presets: MaterialPreset[];
  onCreateCutList: (cutList: CutList) => Promise<void>;
  createId: (prefix: string) => string;
}

const SAMPLE_QUESTIONS: Array<{ label: string; text: string; lang: VoiceLanguageHint }> = [
  {
    label: 'සිංහල — ලෑල්ලක වර්ගඵලය (6×3 අඩි)',
    text: 'අඩි 6ක් දිග, අඩි 3ක් පළල ලෑල්ලක වර්ගඵලය කීයද?',
    lang: 'si',
  },
  {
    label: 'සිංහල — ප්ලයිවුඩ් කෑලි 4ක්',
    text: 'අඩි 8ක් දිග අඩි 4ක් පළල ප්ලයිවුඩ් කෑලි 4ක මුළු වර්ගඵලය කීයද?',
    lang: 'si',
  },
  {
    label: 'தமிழ் — பலகை பரப்பளவு',
    text: '6 அடி நீளம், 3 அடி அகலம் கொண்ட பலகையின் பரப்பளவு என்ன?',
    lang: 'ta',
  },
  {
    label: 'English — Plank Volume & Area',
    text: 'What is the area and volume of a 6 ft long, 3 ft wide, 1 inch thick plank?',
    lang: 'en',
  },
];

export const SinhalaVoiceAssistantPanel: React.FC<SinhalaVoiceAssistantPanelProps> = ({
  defaultUnit,
  defaultWastage,
  presets,
  onCreateCutList,
  createId,
}) => {
  const { t } = useI18n();
  const isOnline = useOnlineStatus();

  const [languageHint, setLanguageHint] = useState<VoiceLanguageHint>('si');
  const [queryText, setQueryText] = useState(
    'අඩි 6ක් දිග, අඩි 3ක් පළල ලෑල්ලක වර්ගඵලය කීයද?'
  );
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<SinhalaVoiceAssistantResult | null>(() =>
    tryLocalSinhalaMathParse('අඩි 6ක් දිග, අඩි 3ක් පළල ලෑල්ලක වර්ගඵලය කීයද?')
  );

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const submitVoiceApi = async (payload: {
    audioBase64?: string;
    mimeType?: string;
    transcriptText?: string;
  }) => {
    setErrorMsg('');
    if (!isOnline) {
      setErrorMsg(t('voiceCalc.offlineError'));
      return;
    }

    setIsProcessing(true);
    try {
      const response = await fetch('/api/sinhala-voice-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          languageHint,
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | (SinhalaVoiceAssistantResult & { error?: string })
        | { error?: string }
        | null;

      if (!response.ok || !data || !('computed' in data)) {
        const msg =
          data && 'error' in data && typeof data.error === 'string'
            ? data.error
            : t('voiceCalc.errorFailed');
        setErrorMsg(msg);
        return;
      }

      setResult(data);
      if (data.transcript) {
        setQueryText(data.transcript);
      }
    } catch {
      setErrorMsg(t('assistant.errorNetwork'));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleLocalCalculate = () => {
    setErrorMsg('');
    const parsed = tryLocalSinhalaMathParse(queryText);
    if (!parsed) {
      setErrorMsg(t('voiceCalc.offlineParseError'));
      return;
    }
    setResult(parsed);
  };

  const handleStartRecording = async () => {
    setErrorMsg('');
    if (!isOnline) {
      setErrorMsg(t('voiceCalc.offlineError'));
      return;
    }
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg(t('voice.micUnsupported'));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const candidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const chosenMime = candidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setIsRecording(false);

        const mime = normalizeAudioMimeType(recorder.mimeType || chosenMime || 'audio/webm');
        const blob = new Blob(chunksRef.current, { type: mime });
        if (blob.size < 200) {
          setErrorMsg(t('voice.errorEmptyAudio'));
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          const base64 = typeof reader.result === 'string' ? reader.result : '';
          if (base64) {
            void submitVoiceApi({ audioBase64: base64, mimeType: mime });
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      setRecordingSeconds(0);
      setIsRecording(true);
      recorder.start();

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
      setErrorMsg(t('voice.micDenied'));
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleSpeakResult = () => {
    if (!result?.spokenAnswer || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(result.spokenAnswer);
      utter.lang =
        result.detectedLanguage === 'si'
          ? 'si-LK'
          : result.detectedLanguage === 'ta'
            ? 'ta-LK'
            : 'en-US';
      window.speechSynthesis.speak(utter);
    } catch {
      // Speech synthesis not supported on platform voice engine
    }
  };

  const handleSendToCutList = async () => {
    if (!result || result.length === null || result.width === null) return;
    const thicknessInUnit =
      result.thickness ?? (result.unit === 'mm' ? 18 : fromMm(18, result.unit));
    const now = new Date().toISOString();
    await onCreateCutList({
      id: createId('cut'),
      projectId: null,
      title: `${result.subject} (${result.length} × ${result.width} ${result.unit})`,
      wastagePercent: defaultWastage,
      parts: [
        {
          id: createId('part'),
          name: result.subject,
          length: result.length,
          width: result.width,
          thickness: thicknessInUnit,
          unit: result.unit,
          quantity: result.quantity,
          materialPresetId: presets[0]?.id ?? '',
          grainLock: 'length',
          notes: result.formulaUsed,
        },
      ],
      createdAt: now,
      updatedAt: now,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
              {t('voiceCalc.badge')}
            </p>
            <h3 className="font-display text-xl font-bold text-[#231F1D]">
              {t('voiceCalc.title')}
            </h3>
            <p className="mt-1 text-sm text-[#5C524A]">{t('voiceCalc.subtitle')}</p>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] p-1 shrink-0 self-start">
            {(['si', 'ta', 'en', 'auto'] as VoiceLanguageHint[]).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguageHint(lang)}
                className={`min-h-[34px] rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                  languageHint === lang
                    ? 'bg-[#231F1D] text-white'
                    : 'text-[#5C524A] hover:text-[#231F1D]'
                }`}
              >
                {lang === 'si'
                  ? 'සිංහල'
                  : lang === 'ta'
                    ? 'தமிழ்'
                    : lang === 'en'
                      ? 'EN'
                      : 'Auto'}
              </button>
            ))}
          </div>
        </div>

        {!isOnline && (
          <div className="flex items-center gap-2 rounded-xl border border-[#D0C3B4] bg-[#F3ECE2] px-3.5 py-2.5 text-xs text-[#4A2E17]">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>{t('voiceCalc.offlineHint')}</span>
          </div>
        )}

        {/* Voice Mic + Text Query Grid */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Mic Column */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E5DDD2] bg-[#FAF7F2] p-5 text-center lg:col-span-4 space-y-3">
            {!isRecording ? (
              <button
                type="button"
                onClick={() => void handleStartRecording()}
                disabled={isProcessing}
                className="flex h-20 w-20 items-center justify-center rounded-full bg-[#D97706] text-white shadow-md transition-transform hover:scale-105 hover:bg-[#B45309] disabled:opacity-50"
                aria-label={t('voiceCalc.startMic')}
              >
                <Mic className="h-8 w-8" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopRecording}
                className="flex h-20 w-20 items-center justify-center rounded-full bg-red-600 text-white shadow-md animate-pulse"
                aria-label={t('voiceCalc.stopMic')}
              >
                <Square className="h-7 w-7" />
              </button>
            )}

            <div>
              <p className="font-display text-sm font-bold text-[#231F1D]">
                {isRecording
                  ? `${t('voiceCalc.listening')} (${recordingSeconds}s)`
                  : t('voiceCalc.tapToSpeak')}
              </p>
              <p className="mt-1 text-xs text-[#5C524A]">{t('voiceCalc.micExample')}</p>
            </div>
          </div>

          {/* Query Box Column */}
          <div className="space-y-3 lg:col-span-8">
            <label htmlFor="sinhala-voice-input" className="block text-sm font-semibold text-[#231F1D]">
              {t('voiceCalc.inputLabel')}
            </label>
            <textarea
              id="sinhala-voice-input"
              rows={3}
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder='e.g. "අඩි 6ක් දිග, අඩි 3ක් පළල ලෑල්ලක වර්ගඵලය කීයද?"'
              className="w-full rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2.5 text-sm text-[#231F1D] placeholder:text-[#9A8F84]"
            />

            {/* Quick Sample Chips */}
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_QUESTIONS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setLanguageHint(sample.lang);
                    setQueryText(sample.text);
                    const local = tryLocalSinhalaMathParse(sample.text);
                    if (local) setResult(local);
                  }}
                  className="rounded-lg border border-[#E5DDD2] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-medium text-[#4A2E17] hover:border-[#D97706] hover:bg-[#FEF3C7]/40"
                >
                  {sample.label}
                </button>
              ))}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
              >
                {errorMsg}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleLocalCalculate}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D0C3B4] bg-white px-4 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
              >
                <Calculator className="h-4 w-4 text-[#6B4423]" />
                <span>{t('voiceCalc.quickLocalBtn')}</span>
              </button>
              <button
                type="button"
                onClick={() => void submitVoiceApi({ transcriptText: queryText.trim() })}
                disabled={isProcessing || !queryText.trim() || !isOnline}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#D97706] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B45309] disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{t('voiceCalc.calculating')}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>{t('voiceCalc.askAiBtn')}</span>
                    <Send className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Calculation Answer Card */}
      {result && (
        <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-5">
          <div className="flex flex-col gap-3 border-b border-[#EFE8DE] pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#92400E]">
                  {result.source === 'offline_calc'
                    ? t('voiceCalc.sourceOffline')
                    : t('voiceCalc.sourceAi')}
                </span>
                <span className="text-xs font-medium text-[#5C524A]">
                  {result.subject} · {result.formulaUsed}
                </span>
              </div>
              <p className="font-display text-lg font-bold text-[#231F1D] leading-snug">
                {result.spokenAnswer}
              </p>
              {result.notes && (
                <p className="text-xs text-[#6B4423]">{result.notes}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleSpeakResult}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
              >
                <Volume2 className="h-4 w-4 text-[#B45309]" />
                <span>{t('voiceCalc.readAloud')}</span>
              </button>
              {result.length !== null && result.width !== null && (
                <button
                  type="button"
                  onClick={() => void handleSendToCutList()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#231F1D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#3A332E]"
                >
                  <ClipboardList className="h-4 w-4" />
                  <span>{t('assistant.sendToCutList')}</span>
                </button>
              )}
            </div>
          </div>

          {/* Numeric Results Grid */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-4">
              <p className="text-xs font-medium text-[#5C524A]">{t('voiceCalc.areaSqFt')}</p>
              <p className="font-mono-num mt-1 text-2xl font-bold text-[#231F1D]">
                {result.computed.areaSqFt !== null ? `${formatMeasure(result.computed.areaSqFt, 3)} ft²` : '—'}
              </p>
              {result.computed.areaSqM !== null && (
                <p className="font-mono-num mt-0.5 text-xs text-[#6B4423]">
                  {formatMeasure(result.computed.areaSqM, 3)} m² ·{' '}
                  {formatMeasure(result.computed.areaSqIn ?? 0, 1)} in²
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-4">
              <p className="text-xs font-medium text-[#5C524A]">{t('voiceCalc.perimeter')}</p>
              <p className="font-mono-num mt-1 text-2xl font-bold text-[#231F1D]">
                {result.computed.perimeterFt !== null
                  ? `${formatMeasure(result.computed.perimeterFt, 2)} ft`
                  : '—'}
              </p>
              {result.computed.perimeterM !== null && (
                <p className="font-mono-num mt-0.5 text-xs text-[#6B4423]">
                  {formatMeasure(result.computed.perimeterM, 3)} m
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-4">
              <p className="text-xs font-medium text-[#5C524A]">{t('voiceCalc.volume')}</p>
              <p className="font-mono-num mt-1 text-2xl font-bold text-[#231F1D]">
                {result.computed.volumeCuFt !== null
                  ? `${formatMeasure(result.computed.volumeCuFt, 3)} ft³`
                  : '—'}
              </p>
              {result.computed.boardFeet !== null ? (
                <p className="font-mono-num mt-0.5 text-xs text-[#6B4423]">
                  {formatMeasure(result.computed.boardFeet, 2)} board ft ·{' '}
                  {formatMeasure(result.computed.volumeCuM ?? 0, 4)} m³
                </p>
              ) : (
                <p className="mt-0.5 text-xs text-[#8A7D70]">{t('voiceCalc.addThicknessHint')}</p>
              )}
            </div>

            <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-4">
              <p className="text-xs font-medium text-[#5C524A]">{t('voiceCalc.sheetsNeeded')}</p>
              <p className="font-mono-num mt-1 text-2xl font-bold text-[#231F1D]">
                {result.computed.estimatedSheets8x4 !== null
                  ? `${result.computed.estimatedSheets8x4} sheet(s)`
                  : '—'}
              </p>
              <p className="font-mono-num mt-0.5 text-xs text-[#6B4423]">
                8×4 ft (2440×1220 mm) · Qty: {result.quantity} ({defaultUnit})
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
