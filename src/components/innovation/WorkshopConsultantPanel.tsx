import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Database,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  Trash2,
  User,
  WifiOff,
} from 'lucide-react';
import { useOnlineStatus } from '../../hooks/usePWAInstall';
import { useI18n } from '../../i18n/I18nContext';
import type {
  AppTab,
  CostEstimate,
  CutList,
  InventoryItem,
  LanguageCode,
  Project,
  WorkshopConsultMessage,
  WorkshopConsultResponse,
} from '../../types/karumate';
import { buildWorkshopContextSummary } from '../../utils/workshopConsultant';

interface WorkshopConsultantPanelProps {
  language: LanguageCode;
  projects: Project[];
  cutLists: CutList[];
  inventory: InventoryItem[];
  costEstimates: CostEstimate[];
  onOpenTool: (tab: AppTab) => void;
  createId: (prefix: string) => string;
}

const STARTER_QUESTIONS: Array<{ label: string; question: string }> = [
  {
    label: 'Sheet & Banding Material Advice',
    question:
      'For a 200cm × 120cm 18mm plywood wardrobe, should I use rabbeted 6mm back ply or nail-on back, and how much 0.8mm PVC edge banding do I need?',
  },
  {
    label: 'Strongest Dining Table Joinery',
    question:
      'What is the most durable joinery method for a solid teak dining table apron-to-leg joint in humid Sri Lankan weather?',
  },
  {
    label: 'Workshop Inventory & Project Review',
    question:
      'Based on my active workshop projects, cut lists, and low-stock inventory, what material purchases and production stages should I prioritize next?',
  },
  {
    label: 'සිංහල — ලී සහ වැඩමුළු උපදෙස්',
    question:
      'අඩි 6×4 අල්මාරියක් සෑදීමට 18mm තේක්ක ප්ලයිවුඩ් කොපමණ අවශ්‍යද, හොඳම හිංජස් සහ සවිකිරීම් මොනවාද?',
  },
];

export const WorkshopConsultantPanel: React.FC<WorkshopConsultantPanelProps> = ({
  language,
  projects,
  cutLists,
  inventory,
  costEstimates,
  onOpenTool,
  createId,
}) => {
  const { t } = useI18n();
  const isOnline = useOnlineStatus();

  const [answerLang, setAnswerLang] = useState<LanguageCode | 'auto'>(language);
  const [includeContext, setIncludeContext] = useState(true);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<WorkshopConsultMessage[]>([]);
  const [isAsking, setIsAsking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const workshopSummary = useMemo(
    () =>
      buildWorkshopContextSummary({
        projects,
        cutLists,
        inventory,
        costEstimates,
      }),
    [projects, cutLists, inventory, costEstimates]
  );

  const sendQuestion = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (trimmed.length < 2) return;
    setErrorMsg('');

    if (!isOnline) {
      setErrorMsg(t('consultant.offlineError'));
      return;
    }

    const userMsg: WorkshopConsultMessage = {
      id: createId('msg-u'),
      role: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setQuestion('');
    setIsAsking(true);

    try {
      const response = await fetch('/api/workshop-consultant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          language: answerLang,
          history: messages.map((m) => ({ role: m.role, text: m.text })),
          workshopContextSummary: includeContext ? workshopSummary : '',
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | (WorkshopConsultResponse & { error?: string })
        | { error?: string }
        | null;

      if (!response.ok || !data || !('answer' in data)) {
        const msg =
          data && 'error' in data && typeof data.error === 'string'
            ? data.error
            : t('consultant.errorFailed');
        setErrorMsg(msg);
        return;
      }

      const botMsg: WorkshopConsultMessage = {
        id: createId('msg-a'),
        role: 'assistant',
        text: data.answer,
        keyPoints: data.keyPoints,
        practicalNextSteps: data.practicalNextSteps,
        suggestedTool: data.suggestedTool,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch {
      setErrorMsg(t('assistant.errorNetwork'));
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
              {t('consultant.badge')}
            </p>
            <h3 className="font-display text-xl font-bold text-[#231F1D]">
              {t('consultant.title')}
            </h3>
            <p className="mt-1 text-sm text-[#5C524A]">{t('consultant.subtitle')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-xs font-semibold text-[#231F1D]">
              <input
                type="checkbox"
                checked={includeContext}
                onChange={(e) => setIncludeContext(e.target.checked)}
                className="accent-[#D97706]"
              />
              <Database className="h-3.5 w-3.5 text-[#6B4423]" />
              <span>{t('consultant.attachContext')}</span>
            </label>

            <select
              aria-label={t('consultant.answerLang')}
              value={answerLang}
              onChange={(e) => setAnswerLang(e.target.value as LanguageCode | 'auto')}
              className="min-h-[38px] rounded-xl border border-[#D0C3B4] bg-white px-2.5 text-xs font-semibold text-[#231F1D]"
            >
              <option value="auto">Auto</option>
              <option value="en">English</option>
              <option value="si">සිංහල</option>
              <option value="ta">தமிழ்</option>
            </select>
          </div>
        </div>

        {includeContext && (
          <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] px-3.5 py-2.5 text-xs text-[#4A2E17] space-y-1">
            <p className="font-semibold text-[#231F1D]">{t('consultant.contextPreview')}:</p>
            <pre className="whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-[#5C524A]">
              {workshopSummary}
            </pre>
          </div>
        )}

        {!isOnline && (
          <div className="flex items-center gap-2 rounded-xl border border-[#D0C3B4] bg-[#F3ECE2] px-3.5 py-2.5 text-xs text-[#4A2E17]">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>{t('consultant.offlineError')}</span>
          </div>
        )}

        {/* Quick Carpenter Starter Questions */}
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#5C524A]">{t('consultant.starterLabel')}</p>
          <div className="flex flex-wrap gap-2">
            {STARTER_QUESTIONS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => setQuestion(item.question)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#4A2E17] hover:border-[#D97706] hover:bg-[#FEF3C7]/40"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#D97706]" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Conversation Thread */}
        <div className="min-h-[220px] max-h-[420px] overflow-y-auto rounded-2xl border border-[#E5DDD2] bg-[#FAF7F2] p-4 space-y-3">
          {messages.length === 0 ? (
            <div className="flex h-full min-h-[180px] flex-col items-center justify-center text-center text-sm text-[#5C524A] space-y-2">
              <MessageSquare className="h-7 w-7 text-[#8A7D70]" />
              <p className="max-w-md text-xs leading-relaxed">{t('consultant.emptyState')}</p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#231F1D] text-[#F59E0B]">
                    <Bot className="h-4 w-4" />
                  </span>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm space-y-2.5 ${
                    msg.role === 'user'
                      ? 'bg-[#D97706] text-white'
                      : 'border border-[#E5DDD2] bg-white text-[#231F1D]'
                  }`}
                >
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>

                  {msg.keyPoints && msg.keyPoints.length > 0 && (
                    <div className="rounded-xl bg-[#FAF7F2] p-3 text-xs space-y-1">
                      <p className="font-bold text-[#4A2E17]">{t('consultant.keyPoints')}:</p>
                      <ul className="list-disc pl-4 space-y-0.5 text-[#231F1D]">
                        {msg.keyPoints.map((kp, idx) => (
                          <li key={idx}>{kp}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {msg.practicalNextSteps && msg.practicalNextSteps.length > 0 && (
                    <div className="text-xs text-[#4A2E17] space-y-1">
                      <p className="font-bold">{t('consultant.nextSteps')}:</p>
                      <ol className="list-decimal pl-4 space-y-0.5">
                        {msg.practicalNextSteps.map((step, idx) => (
                          <li key={idx}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {msg.suggestedTool && (
                    <button
                      type="button"
                      onClick={() => onOpenTool(msg.suggestedTool!)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#231F1D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3A332E]"
                    >
                      <span>{t(`nav.${msg.suggestedTool}`)}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {msg.role === 'user' && (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EFE8DE] text-[#4A2E17]">
                    <User className="h-4 w-4" />
                  </span>
                )}
              </div>
            ))
          )}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
          >
            {errorMsg}
          </div>
        )}

        {/* Composer Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(question);
          }}
          className="flex flex-col gap-2.5 sm:flex-row sm:items-end"
        >
          <div className="flex-1">
            <label htmlFor="consultant-question" className="sr-only">
              {t('consultant.inputPlaceholder')}
            </label>
            <textarea
              id="consultant-question"
              rows={2}
              maxLength={1500}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={t('consultant.inputPlaceholder')}
              className="w-full rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2.5 text-sm text-[#231F1D] placeholder:text-[#9A8F84]"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setErrorMsg('');
                }}
                aria-label={t('consultant.clearChat')}
                title={t('consultant.clearChat')}
                className="inline-flex min-h-[46px] min-w-[46px] items-center justify-center rounded-xl border border-[#D0C3B4] bg-white text-[#5C524A] hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="submit"
              disabled={isAsking || question.trim().length < 2 || !isOnline}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#D97706] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B45309] disabled:opacity-50"
            >
              {isAsking ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t('consultant.thinking')}</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>{t('consultant.askBtn')}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
