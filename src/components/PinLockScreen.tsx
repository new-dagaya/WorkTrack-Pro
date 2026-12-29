import React, { useState } from 'react';
import { Delete, ShieldCheck } from 'lucide-react';

interface PinLockScreenProps {
  expectedPin: string;
  onUnlock: () => void;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({ expectedPin, onUnlock }) => {
  const [entered, setEntered] = useState('');
  const [error, setError] = useState(false);

  const handleDigit = (digit: string) => {
    if (entered.length >= 4) return;
    const next = entered + digit;
    setEntered(next);
    setError(false);

    if (next.length === 4) {
      if (next === expectedPin) {
        onUnlock();
      } else {
        setError(true);
        setTimeout(() => {
          setEntered('');
        }, 420);
      }
    }
  };

  const handleBackspace = () => {
    setError(false);
    setEntered((prev) => prev.slice(0, -1));
  };

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="fixed inset-0 z-[100] bg-[#f4f9f6] dark:bg-[#050807] flex flex-col items-center justify-center px-6 safe-top safe-bottom">
      <div className="w-full max-w-xs flex flex-col items-center">
        <div className="w-14 h-14 rounded-2xl glass-card flex items-center justify-center mb-5 text-[#00b862] dark:text-[#00ff88]">
          <ShieldCheck className="w-7 h-7" />
        </div>

        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          <span className="text-slate-900 dark:text-white">Work</span>
          <span className="text-[#00b862] dark:text-[#00ff88]">Track</span> Locked
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {error ? 'Incorrect PIN. Please try again.' : 'Enter your 4-digit security PIN'}
        </p>

        {/* 4 PIN Indicators */}
        <div className="flex items-center gap-4 my-7">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < entered.length;
            return (
              <div
                key={idx}
                className={`w-4 h-4 rounded-full transition-all duration-150 ${
                  error
                    ? 'bg-red-500 scale-110'
                    : filled
                    ? 'bg-[#00b862] dark:bg-[#00ff88] scale-110 shadow-[0_0_12px_rgba(0,255,136,0.55)]'
                    : 'border-2 border-slate-300 dark:border-[#00ff88]/35 bg-transparent'
                }`}
              />
            );
          })}
        </div>

        {/* Keypad */}
        <div className="grid grid-cols-3 gap-3.5 w-full">
          {digits.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="h-16 rounded-2xl glass-card text-xl font-bold font-mono-tabular text-slate-900 dark:text-white hover:border-[#00b862]/60 dark:hover:border-[#00ff88]/60 active:scale-95 transition-all"
            >
              {d}
            </button>
          ))}
          <div />
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-16 rounded-2xl glass-card text-xl font-bold font-mono-tabular text-slate-900 dark:text-white hover:border-[#00b862]/60 dark:hover:border-[#00ff88]/60 active:scale-95 transition-all"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Delete digit"
            className="h-16 rounded-2xl glass-card flex items-center justify-center text-slate-700 dark:text-slate-300 hover:text-red-500 active:scale-95 transition-all"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
