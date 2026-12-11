import React, { useRef, useState } from 'react';
import { Download, Save, Upload } from 'lucide-react';
import type {
  LanguageCode,
  LengthUnit,
  PricingMode,
  WorkshopBackupPayload,
  WorkshopSettings,
} from '../types/karumate';
import { useI18n } from '../i18n/I18nContext';
import { LENGTH_UNITS, parseNonNegativeNumber } from '../calculations/units';
import { NumericUnitInput } from '../components/NumericUnitInput';

interface SettingsPageProps {
  settings: WorkshopSettings;
  onUpdateSettings: (patch: Partial<WorkshopSettings>) => Promise<void>;
  onExportBackup: () => WorkshopBackupPayload;
  onImportBackup: (payload: WorkshopBackupPayload) => Promise<void>;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  onUpdateSettings,
  onExportBackup,
  onImportBackup,
}) => {
  const { t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [language, setLanguage] = useState<LanguageCode>(settings.language);
  const [defaultUnit, setDefaultUnit] = useState<LengthUnit>(settings.defaultLengthUnit);
  const [wastageRaw, setWastageRaw] = useState<string>(String(settings.defaultWastagePercent));
  const [pricingMode, setPricingMode] = useState<PricingMode>(settings.pricingMode);
  const [workshopName, setWorkshopName] = useState(settings.workshopName);
  const [workshopPhone, setWorkshopPhone] = useState(settings.workshopPhone);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const handleLanguageImmediate = async (lang: LanguageCode) => {
    setLanguage(lang);
    await onUpdateSettings({ language: lang });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    const wastage = parseNonNegativeNumber(wastageRaw);
    if (wastage === null || wastage > 100) {
      setErrorMessage(t('validation.wastageRange'));
      return;
    }

    await onUpdateSettings({
      language,
      defaultLengthUnit: defaultUnit,
      defaultWastagePercent: wastage,
      pricingMode,
      workshopName: workshopName.trim(),
      workshopPhone: workshopPhone.trim(),
    });
    setStatusMessage(t('common.saved'));
    setTimeout(() => setStatusMessage(''), 2500);
  };

  const handleDownloadBackup = () => {
    const payload = onExportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `woodify-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as WorkshopBackupPayload;
      if (!parsed || typeof parsed !== 'object' || !parsed.settings) {
        throw new Error('Invalid backup structure');
      }
      await onImportBackup(parsed);
      setStatusMessage('Backup restored successfully.');
    } catch {
      setErrorMessage('Invalid backup file. Please select a valid Woodify JSON export.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#231F1D]">{t('settings.title')}</h2>
        <p className="mt-1 text-sm text-[#5C524A]">{t('settings.subtitle')}</p>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-6 rounded-2xl border border-[#E5DDD2] bg-white p-6"
      >
        {/* Language Selector */}
        <div>
          <span className="block text-sm font-semibold text-[#231F1D] mb-2">
            {t('settings.language')}
          </span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { code: 'en', label: 'English' },
                { code: 'si', label: 'සිංහල' },
                { code: 'ta', label: 'தமிழ்' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => void handleLanguageImmediate(opt.code)}
                className={`min-h-[46px] rounded-xl border text-sm font-semibold transition-colors ${
                  language === opt.code
                    ? 'border-[#D97706] bg-[#D97706] text-white'
                    : 'border-[#D0C3B4] bg-[#FAF7F2] text-[#231F1D] hover:bg-[#F3ECE2]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Default Unit */}
        <div>
          <span className="block text-sm font-semibold text-[#231F1D] mb-2">
            {t('settings.defaultUnit')}
          </span>
          <div className="grid grid-cols-5 gap-2">
            {LENGTH_UNITS.map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setDefaultUnit(u)}
                className={`min-h-[44px] rounded-xl border text-sm font-bold ${
                  defaultUnit === u
                    ? 'border-[#231F1D] bg-[#231F1D] text-white'
                    : 'border-[#D0C3B4] bg-[#FAF7F2] text-[#231F1D]'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <NumericUnitInput
            id="set-wastage"
            label={t('settings.defaultWastage')}
            value={wastageRaw}
            onChange={setWastageRaw}
            unitLabel="%"
          />

          <div>
            <label htmlFor="set-pricing-mode" className="block text-sm font-medium text-[#231F1D] mb-1.5">
              {t('settings.pricingMode')}
            </label>
            <select
              id="set-pricing-mode"
              value={pricingMode}
              onChange={(e) => setPricingMode(e.target.value as PricingMode)}
              className="min-h-[48px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3.5 text-sm text-[#231F1D]"
            >
              <option value="markup">{t('costing.mode.markup')}</option>
              <option value="margin">{t('costing.mode.margin')}</option>
            </select>
          </div>
        </div>

        {/* Workshop Profile */}
        <div className="border-t border-[#EFE8DE] pt-4 space-y-4">
          <h3 className="font-display text-base font-bold text-[#231F1D]">
            {t('settings.workshopProfile')}
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-wname" className="block text-sm font-medium text-[#231F1D] mb-1">
                {t('settings.workshopName')}
              </label>
              <input
                id="set-wname"
                type="text"
                value={workshopName}
                onChange={(e) => setWorkshopName(e.target.value)}
                placeholder="e.g. Jayawardena Woodworks"
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-wphone" className="block text-sm font-medium text-[#231F1D] mb-1">
                {t('settings.workshopPhone')}
              </label>
              <input
                id="set-wphone"
                type="tel"
                value={workshopPhone}
                onChange={(e) => setWorkshopPhone(e.target.value)}
                placeholder="07X XXX XXXX"
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3.5 text-sm"
              />
            </div>
          </div>
        </div>

        {errorMessage && (
          <p className="text-xs font-medium text-red-700" role="alert">
            {errorMessage}
          </p>
        )}
        {statusMessage && (
          <p className="text-xs font-semibold text-emerald-700" role="status">
            {statusMessage}
          </p>
        )}

        <button
          type="submit"
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#D97706] px-6 text-sm font-semibold text-white hover:bg-[#B45309]"
        >
          <Save className="h-4 w-4" />
          <span>{t('settings.save')}</span>
        </button>
      </form>

      {/* Offline Data Backup */}
      <section className="rounded-2xl border border-[#E5DDD2] bg-white p-6 space-y-3">
        <h3 className="font-display text-base font-bold text-[#231F1D]">{t('settings.backup')}</h3>
        <p className="text-xs text-[#5C524A]">
          All measurements, cut lists, projects, inventory, and LKR quotations are saved offline in your
          browser&apos;s IndexedDB storage. Export a JSON file regularly to back up or transfer to another phone.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-4 text-sm font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
          >
            <Download className="h-4 w-4" />
            <span>{t('settings.exportJson')}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={(e) => void handleFileImport(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D0C3B4] bg-white px-4 text-sm font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
          >
            <Upload className="h-4 w-4" />
            <span>{t('settings.importJson')}</span>
          </button>
        </div>
      </section>
    </div>
  );
};
