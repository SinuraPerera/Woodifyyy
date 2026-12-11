import React from 'react';

interface NumericUnitInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  unitLabel: string;
  placeholder?: string;
  error?: string;
  min?: string;
  step?: string;
}

export const NumericUnitInput: React.FC<NumericUnitInputProps> = ({
  id,
  label,
  value,
  onChange,
  unitLabel,
  placeholder = '0',
  error,
  step = 'any',
}) => {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-[#231F1D]">
        {label}
      </label>
      <div
        className={`flex items-stretch rounded-xl border bg-white transition-colors focus-within:ring-2 focus-within:ring-[#D97706]/30 ${
          error
            ? 'border-red-600 focus-within:border-red-600'
            : 'border-[#D0C3B4] focus-within:border-[#D97706]'
        }`}
      >
        <input
          id={id}
          type="number"
          inputMode="decimal"
          step={step}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className="font-mono-num min-h-[48px] w-full min-w-0 bg-transparent px-3.5 py-2.5 text-lg font-medium text-[#231F1D] placeholder:text-[#A3988C] focus:outline-none"
        />
        <span className="flex shrink-0 items-center border-l border-[#E5DDD2] bg-[#F3ECE2] px-3.5 text-sm font-semibold text-[#4A2E17] rounded-r-[11px]">
          {unitLabel}
        </span>
      </div>
      {error && (
        <p id={`${id}-error`} className="text-xs font-medium text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};
