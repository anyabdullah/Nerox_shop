import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}

const QUICK_PROMPTS = [
  'Recommend a laptop under $1,600',
  'Shipping & 30-day returns',
  'Available promo codes',
  'Reset my password',
];

export function SupportChatWidget() {
  const { products } = useStore();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hi! I’m the 24/7 Nerox_shop support desk. Ask me about our ${products.length} hardware products, pricing, promo codes, shipping, warranty, or your account.`,
    },
  ]);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, sending]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    try {
      const resp = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory
            .filter((m) => !m.isError)
            .slice(-8)
            .map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        reply?: string;
        error?: string;
      };

      if (!resp.ok || !data.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text:
              data.error ||
              'Support is temporarily unavailable right now. Please reach out to support@neroxshop.com.',
            isError: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: data.reply!,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Could not reach support server. Check your connection and try again.',
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* Floating Support Launcher */}
      <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[65] flex flex-col items-end">
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              role="dialog"
              aria-label="24/7 Nerox_shop Support Chat"
              className="mb-3 w-[calc(100vw-2rem)] sm:w-[372px] h-[480px] max-h-[75vh] flex flex-col rounded-2xl border border-[var(--border-strong)] bg-[#0A0C12] text-slate-100 shadow-[0_24px_70px_-16px_rgba(0,0,0,0.85)] overflow-hidden"
            >
              {/* Header */}
              <div className="px-4 py-3.5 border-b border-white/10 bg-[#0E111A] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#7000FF] to-[#00F0FF] flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 text-white" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white leading-none truncate">
                      Nerox 24/7 Support
                    </p>
                    <p className="mt-1 text-[11px] text-emerald-400 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      Live Help Desk
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close support chat"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Conversation Body */}
              <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto px-4 py-4 space-y-3 text-xs leading-relaxed"
              >
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 whitespace-pre-wrap ${
                        msg.role === 'user'
                          ? 'bg-gradient-to-r from-[#7000FF] to-[#2563EB] text-white rounded-br-sm'
                          : msg.isError
                          ? 'bg-rose-500/12 border border-rose-500/30 text-rose-200 rounded-bl-sm'
                          : 'bg-[#131724] border border-white/8 text-slate-200 rounded-bl-sm'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                ))}

                {sending && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl rounded-bl-sm bg-[#131724] border border-white/8 px-3.5 py-2.5 inline-flex items-center gap-2 text-slate-300">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00F0FF]" />
                      <span>Replying...</span>
                    </div>
                  </div>
                )}

                {messages.length === 1 && !sending && (
                  <div className="pt-2 flex flex-wrap gap-1.5">
                    {QUICK_PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void sendMessage(q)}
                        className="px-2.5 py-1.5 rounded-lg border border-white/12 bg-white/[0.04] hover:border-[#00F0FF]/55 hover:text-[#00F0FF] text-[11px] text-slate-300 transition-colors cursor-pointer text-left"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Input Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage(input);
                }}
                className="p-3 border-t border-white/10 bg-[#0E111A] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  maxLength={500}
                  placeholder="Ask about products, orders, warranty..."
                  aria-label="Ask 24/7 support"
                  className="flex-1 h-10 px-3.5 rounded-xl border border-white/12 bg-[#080A10] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00F0FF]"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  aria-label="Send message"
                  className="h-10 w-10 rounded-xl btn-nerox-gradient flex items-center justify-center text-white shrink-0 cursor-pointer disabled:opacity-40"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label={open ? 'Close 24/7 support chat' : 'Open 24/7 support chat'}
          className="btn-nerox-gradient h-10 sm:h-12 px-3.5 sm:px-4 rounded-full inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-white shadow-[0_12px_36px_-8px_rgba(112,0,255,0.65)] cursor-pointer"
        >
          {open ? <X className="w-4 h-4" /> : <MessageCircle className="w-4 h-4" />}
          <span>{open ? 'Close' : '24/7 Support'}</span>
        </button>
      </div>
    </>
  );
}
