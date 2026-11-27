import { useEffect, useState } from 'react';
import { Cloud, KeyRound, X } from 'lucide-react';
import { hashPasscode, verifyPasscodeFormat } from '../utils/fileUtils';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  expectedPasscodeHash: string;
  onUpdatePasscode: (newPasscode: string) => Promise<void>;
}

export function SettingsModal({
  open,
  onClose,
  expectedPasscodeHash,
  onUpdatePasscode,
}: SettingsModalProps) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinSuccess, setPinSuccess] = useState<string | null>(null);
  const [savingPin, setSavingPin] = useState(false);

  useEffect(() => {
    if (open) {
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setPinError(null);
      setPinSuccess(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    setPinSuccess(null);

    const currentHash = await hashPasscode(currentPin.trim());
    if (currentHash !== expectedPasscodeHash) {
      setPinError('Current passcode is incorrect.');
      return;
    }
    if (!verifyPasscodeFormat(newPin.trim())) {
      setPinError('New passcode must be 4 to 8 digits.');
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setPinError('New passcodes do not match.');
      return;
    }

    setSavingPin(true);
    try {
      await onUpdatePasscode(newPin.trim());
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setPinSuccess('Passcode updated across all devices.');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Unable to update passcode.');
    } finally {
      setSavingPin(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Vault settings"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Vault Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <section className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <Cloud className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>Private Live Cloud Vault</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Your files sync live in real time inside RonzFile&apos;s private database and are accessible from any device with your passcode. Data is never shared with Google Drive or external services.
          </p>
        </section>

        <form onSubmit={(e) => void handlePasscodeSubmit(e)} className="mt-6 space-y-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <KeyRound className="h-4 w-4 text-slate-500" />
            <span>Change Passcode</span>
          </div>

          <div>
            <label
              htmlFor="current-passcode"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Current passcode
            </label>
            <input
              id="current-passcode"
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ''))}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-mono-tabular text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="new-passcode"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                New (4–8 digits)
              </label>
              <input
                id="new-passcode"
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-mono-tabular text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="confirm-passcode"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Confirm new
              </label>
              <input
                id="confirm-passcode"
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-mono-tabular text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          {pinError ? (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">{pinError}</p>
          ) : null}
          {pinSuccess ? (
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{pinSuccess}</p>
          ) : null}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={savingPin}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              {savingPin ? 'Saving...' : 'Update Passcode'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
