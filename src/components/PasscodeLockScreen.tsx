import { useCallback, useEffect, useRef, useState } from 'react';
import { Delete, Lock, Moon, Sun } from 'lucide-react';
import { DEFAULT_PASSCODE, hashPasscode } from '../utils/fileUtils';

interface PasscodeLockScreenProps {
  expectedHash: string;
  passcodeLength?: number;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onUnlock: () => void;
}

export function PasscodeLockScreen({
  expectedHash,
  passcodeLength = 4,
  darkMode,
  onToggleDarkMode,
  onUnlock,
}: PasscodeLockScreenProps) {
  const [digits, setDigits] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);
  const [checking, setChecking] = useState(false);
  const digitsRef = useRef('');
  digitsRef.current = digits;

  const attemptVerify = useCallback(
    async (candidate: string) => {
      if (!candidate || checking) return;
      setChecking(true);
      try {
        const targetHash = expectedHash || (await hashPasscode(DEFAULT_PASSCODE));
        const candidateHash = await hashPasscode(candidate);
        if (candidateHash === targetHash) {
          setErrorMsg(null);
          onUnlock();
          return;
        }
        setErrorMsg('Incorrect passcode. Try again.');
        setShaking(true);
        setDigits('');
        window.setTimeout(() => setShaking(false), 320);
      } finally {
        setChecking(false);
      }
    },
    [checking, expectedHash, onUnlock]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (checking) return;
      setErrorMsg(null);
      setDigits((prev) => {
        if (prev.length >= 8) return prev;
        const next = prev + digit;
        if (next.length === passcodeLength) {
          void attemptVerify(next);
        }
        return next;
      });
    },
    [attemptVerify, checking, passcodeLength]
  );

  const handleBackspace = useCallback(() => {
    setErrorMsg(null);
    setDigits((prev) => prev.slice(0, -1));
  }, []);

  const handleClear = useCallback(() => {
    setErrorMsg(null);
    setDigits('');
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleClear();
      } else if (e.key === 'Enter' && digitsRef.current.length >= 4) {
        e.preventDefault();
        void attemptVerify(digitsRef.current);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [attemptVerify, handleBackspace, handleClear, handleDigit]);

  const slotCount = Math.max(passcodeLength, digits.length, 4);

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-8 dark:bg-slate-950">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <button
          type="button"
          onClick={onToggleDarkMode}
          aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      <section
        aria-label="RonzFile Passcode Lock"
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-col items-center text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            RonzFile
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Enter your passcode to unlock your files
          </p>
        </div>

        <div
          className={`mt-6 flex items-center justify-center gap-3 ${shaking ? 'animate-pin-shake' : ''}`}
          aria-live="polite"
          aria-label={`Entered ${digits.length} of ${passcodeLength} passcode digits`}
        >
          {Array.from({ length: slotCount }).map((_, idx) => {
            const filled = idx < digits.length;
            return (
              <div
                key={idx}
                className={`flex h-12 w-11 items-center justify-center rounded-xl border text-lg font-semibold transition-colors font-mono-tabular ${
                  errorMsg
                    ? 'border-red-400 bg-red-50 text-red-600 dark:border-red-700 dark:bg-red-950/40 dark:text-red-400'
                    : filled
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                      : 'border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-500'
                }`}
              >
                {filled ? '•' : ''}
              </div>
            );
          })}
        </div>

        <div className="mt-3 min-h-[20px] text-center" role="alert">
          {errorMsg ? (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">{errorMsg}</p>
          ) : (
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Type on keyboard or tap keypad
            </p>
          )}
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => handleDigit(n)}
              aria-label={`Digit ${n}`}
              className="flex h-14 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-lg font-semibold text-slate-900 transition-colors hover:bg-slate-100 active:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 font-mono-tabular dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear passcode"
            className="flex h-14 items-center justify-center rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            aria-label="Digit 0"
            className="flex h-14 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-lg font-semibold text-slate-900 transition-colors hover:bg-slate-100 active:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 font-mono-tabular dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Delete last digit"
            className="flex h-14 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>

        {digits.length > 0 && digits.length !== passcodeLength ? (
          <button
            type="button"
            onClick={() => void attemptVerify(digits)}
            disabled={checking || digits.length < 4}
            className="mt-3 w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
          >
            Unlock Vault
          </button>
        ) : null}
      </section>
    </main>
  );
}
