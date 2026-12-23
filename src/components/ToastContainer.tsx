import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, Mail, ShieldAlert, TriangleAlert, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useStore();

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
