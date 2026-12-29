import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  subtitle?: string;
}

interface CustomSelectProps<T extends string = string> {
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  label?: string;
  className?: string;
  leadingIcon?: React.ReactNode;
  disabled?: boolean;
}

export function CustomSelect<T extends string = string>({
  value,
  options,
  onChange,
  placeholder = 'Select option',
  label,
  className = '',
  leadingIcon,
  disabled = false,
}: CustomSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = options.find((opt) => opt.value === value);

  useEffect(() => {
    function handleOutside(e: MouseEvent | TouchEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    if (open) {
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('touchstart', handleOutside);
      document.addEventListener('keydown', handleKey);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
          {label}
        </span>
      )}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-2 text-left transition-all duration-150
          bg-white/80 dark:bg-[#0b1410]/85 border border-emerald-600/25 dark:border-[#00ff88]/25
          hover:border-emerald-600/50 dark:hover:border-[#00ff88]/55
          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00b862] dark:focus-visible:ring-[#00ff88]
          disabled:opacity-50 disabled:cursor-not-allowed`}
      >
        <span className="flex items-center gap-2.5 min-w-0 flex-1">
          {leadingIcon && <span className="shrink-0 text-[#00a859] dark:text-[#00ff88]">{leadingIcon}</span>}
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-slate-900 dark:text-white truncate">
              {selected ? selected.label : placeholder}
            </span>
            {selected?.subtitle && (
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {selected.subtitle}
              </span>
            )}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400 transition-transform duration-150 ${
            open ? 'rotate-180 text-[#00a859] dark:text-[#00ff88]' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 mt-1.5 z-50 rounded-xl glass-elevated shadow-2xl py-1.5 max-h-64 overflow-y-auto"
        >
          {options.length === 0 ? (
            <div className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400">
              No options available
            </div>
          ) : (
            options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-2 text-left transition-colors ${
                    isSelected
                      ? 'bg-[#00b862]/12 dark:bg-[#00ff88]/15 text-[#008f4c] dark:text-[#00ff88]'
                      : 'text-slate-800 dark:text-slate-100 hover:bg-slate-900/5 dark:hover:bg-white/5'
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium truncate">{opt.label}</span>
                    {opt.subtitle && (
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {opt.subtitle}
                      </span>
                    )}
                  </span>
                  {isSelected && <Check className="w-4 h-4 shrink-0 text-[#00a859] dark:text-[#00ff88]" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
