import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Copy, Info, Mail, ShieldAlert, TriangleAlert, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function ToastContainer() {
  const { toasts, dismissToast, pushToast } = useStore();

  const handleCopyOtp = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    pushToast({ title: 'Code copied', description: `${code} ready to paste.`, variant: 'info' });
  };

  return (
    <div
      className="fixed bottom-5 right-5 z-[100] flex flex-col gap-3 w-[min(360px,calc(100vw-2.5rem))] pointer-events-none"
      aria-live="polite"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const isOtp = toast.variant === 'otp';
          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className={`pointer-events-auto rounded-xl border p-4 backdrop-blur-xl shadow-2xl ${
                isOtp
                  ? 'bg-[#0C1220]/95 border-[#00F0FF]/45 text-slate-100'
                  : 'bg-[var(--bg-surface)]/95 border-[var(--border-strong)] text-[var(--text-primary)]'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 shrink-0">
                  {toast.variant === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                  {toast.variant === 'info' && <Info className="w-4 h-4 text-[#00F0FF]" />}
                  {toast.variant === 'warning' && <TriangleAlert className="w-4 h-4 text-amber-500" />}
                  {toast.variant === 'error' && <ShieldAlert className="w-4 h-4 text-rose-500" />}
                  {isOtp && <Mail className="w-4 h-4 text-[#00F0FF]" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold leading-snug">{toast.title}</p>
                  {toast.description && (
                    <p className={`text-xs mt-0.5 leading-relaxed ${isOtp ? 'text-slate-300' : 'text-[var(--text-secondary)]'}`}>
                      {toast.description}
                    </p>
                  )}
                  {isOtp && toast.otpCode && (
                    <div className="mt-2.5 flex items-center justify-between gap-3 rounded-lg bg-white/5 border border-white/10 px-3 py-2">
                      <span className="font-mono-num text-lg font-semibold tracking-[0.26em] text-[#00F0FF]">
                        {toast.otpCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyOtp(toast.otpCode!)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-white/10 hover:bg-white/15 px-2.5 py-1 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </button>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="text-slate-400 hover:text-white transition-colors p-0.5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
