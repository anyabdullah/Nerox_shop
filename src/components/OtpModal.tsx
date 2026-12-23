import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Loader2, Mail, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function OtpModal() {
  const { otpRequest, verifyOtp, resendOtp, cancelOtp } = useStore();
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(15);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!otpRequest?.isOpen) return;
    setDigits(['', '', '', '', '', '']);
    setError('');
    setSecondsLeft(15);
    submittingRef.current = false;
    const t = window.setTimeout(() => {
      inputRefs.current[0]?.focus();
    }, 80);
    return () => window.clearTimeout(t);
  }, [otpRequest?.isOpen, otpRequest?.title, otpRequest?.destination]);

  useEffect(() => {
    if (!otpRequest?.isOpen || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpRequest?.isOpen, secondsLeft]);

  const submitCode = useCallback(
    async (code: string) => {
      if (submittingRef.current || !otpRequest?.emailSent) return;
      if (code.length < 6) {
        setError('Enter all 6 verification digits.');
        return;
      }
      submittingRef.current = true;
      setError('');
      const result = await verifyOtp(code);
      submittingRef.current = false;
      if (!result.ok) {
        setError(result.error || 'Invalid verification code. Please check and try again.');
      }
    },
    [otpRequest?.emailSent, verifyOtp]
  );

  const handleDigitChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      setDigits((prev) => prev.map((d, i) => (i === index ? '' : d)));
      return;
    }
    if (clean.length > 1) {
      const next = [...digits];
      for (let i = 0; i < 6; i++) {
        if (index + i < 6 && clean[i] !== undefined) {
          next[index + i] = clean[i];
        }
      }
      setDigits(next);
      setError('');
      const focusIdx = Math.min(5, index + clean.length);
      inputRefs.current[focusIdx]?.focus();
      const joined = next.join('');
      if (joined.length === 6) {
        void submitCode(joined);
      }
      return;
    }
    const next = digits.map((d, i) => (i === index ? clean : d));
    setDigits(next);
    setError('');
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    } else if (next.join('').length === 6) {
      void submitCode(next.join(''));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setDigits(next);
    setError('');
    inputRefs.current[Math.min(5, pasted.length - 1)]?.focus();
    if (pasted.length === 6) {
      void submitCode(pasted);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitCode(digits.join(''));
  };

  const handleResend = async () => {
    if (otpRequest?.isSending) return;
    if (otpRequest?.emailSent && secondsLeft > 0) return;
    setSecondsLeft(15);
    setDigits(['', '', '', '', '', '']);
    setError('');
    await resendOtp();
    inputRefs.current[0]?.focus();
  };

  const deliveryFailed = Boolean(otpRequest && !otpRequest.isSending && !otpRequest.emailSent);

  return (
    <AnimatePresence>
      {otpRequest?.isOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="otp-modal-title"
            className="w-full max-w-md rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-7 shadow-2xl relative"
          >
            <button
              type="button"
              onClick={cancelOtp}
              aria-label="Close verification modal"
              className="absolute right-4 top-4 p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-11 h-11 rounded-xl bg-[#00F0FF]/10 border border-[#00F0FF]/30 flex items-center justify-center text-[#00F0FF] mb-5">
              <ShieldCheck className="w-5 h-5" />
            </div>

            <h2 id="otp-modal-title" className="text-xl font-bold text-[var(--text-primary)]">
              {otpRequest.title}
            </h2>
            <p className="text-sm text-[var(--text-secondary)] mt-1.5 leading-relaxed">
              {otpRequest.isSending ? (
                <>
                  Sending a 6-digit verification code to{' '}
                  <span className="font-medium text-[var(--text-primary)]">{otpRequest.destination}</span>...
                </>
              ) : otpRequest.emailSent ? (
                <>
                  Enter the 6-digit code sent to{' '}
                  <span className="font-medium text-[var(--text-primary)]">{otpRequest.destination}</span>.
                  It usually arrives within seconds (check Spam/Promotions if not in Inbox).
                </>
              ) : (
                <>
                  We couldn&apos;t deliver the code to{' '}
                  <span className="font-medium text-[var(--text-primary)]">{otpRequest.destination}</span> right now.
                </>
              )}
            </p>

            <div className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <Mail className="w-3.5 h-3.5 text-[#00F0FF]" />
              <span>Sent from {otpRequest.senderDomain}</span>
            </div>

            {deliveryFailed && otpRequest.notice && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300 leading-relaxed" role="alert">
                <AlertCircle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
                <span>{otpRequest.notice}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-5">
              <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
                {digits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      inputRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    maxLength={6}
                    value={digit}
                    disabled={otpRequest.isSending || otpRequest.isVerifying || deliveryFailed}
                    aria-label={`Verification digit ${index + 1}`}
                    onChange={(e) => handleDigitChange(index, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(index, e)}
                    onPaste={handlePaste}
                    className="h-12 sm:h-13 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-center font-mono-num text-lg sm:text-xl font-semibold text-[var(--text-primary)] focus:outline-none focus:border-[#00F0FF] focus:ring-2 focus:ring-[#00F0FF]/25 transition-colors disabled:opacity-45"
                  />
                ))}
              </div>

              {error && (
                <p className="mt-3 text-xs text-rose-500 font-medium" role="alert">
                  {error}
                </p>
              )}

              {deliveryFailed ? (
                <div className="mt-6 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => void handleResend()}
                    className="btn-nerox-gradient w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 px-4 text-sm font-semibold text-white cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Retry Sending Code</span>
                  </button>
                  <button
                    type="button"
                    onClick={cancelOtp}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] py-2.5 px-4 text-xs font-semibold text-[var(--text-primary)] hover:border-[#00F0FF]/60 transition-colors cursor-pointer"
                  >
                    <span>Close &amp; Use Password or Google</span>
                  </button>
                </div>
              ) : (
                <button
                  type="submit"
                  disabled={otpRequest.isSending || otpRequest.isVerifying}
                  className="btn-nerox-gradient mt-6 w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 px-4 text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  {(otpRequest.isSending || otpRequest.isVerifying) && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  <span>
                    {otpRequest.isSending
                      ? 'Sending Code...'
                      : otpRequest.isVerifying
                      ? 'Verifying...'
                      : 'Verify & Continue'}
                  </span>
                </button>
              )}
            </form>

            <div className="mt-5 flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Didn&apos;t receive the code?</span>
              <button
                type="button"
                onClick={() => void handleResend()}
                disabled={otpRequest.isSending || (otpRequest.emailSent && secondsLeft > 0)}
                className={`inline-flex items-center gap-1.5 font-medium transition-colors ${
                  otpRequest.isSending || (otpRequest.emailSent && secondsLeft > 0)
                    ? 'text-[var(--text-muted)] cursor-not-allowed'
                    : 'text-[#00F0FF] hover:underline cursor-pointer'
                }`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${otpRequest.isSending ? 'animate-spin' : ''}`} />
                {otpRequest.emailSent && secondsLeft > 0 ? `Resend in ${secondsLeft}s` : 'Resend Code'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
