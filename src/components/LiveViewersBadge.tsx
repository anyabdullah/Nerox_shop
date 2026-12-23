import { useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { Users } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { db } from '../firebase';

const HEARTBEAT_MS = 12_000;
const ACTIVE_WINDOW_MS = 30_000;
const SWEEP_MS = 4_000;

function getOrCreateSessionId(): string {
  try {
    const key = 'nerox_presence_sid';
    const existing = window.sessionStorage.getItem(key);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const fresh = `sid-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(key, fresh);
    return fresh;
  } catch {
    return `sid-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function LiveViewersBadge() {
  const [onlineCount, setOnlineCount] = useState<number>(0);
  const [connected, setConnected] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const latestDocsRef = useRef<Array<{ id: string; updatedAt: number }>>([]);
  const wrapRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  // Publish this visitor's heartbeat and clean up immediately on exit
  useEffect(() => {
    const sessionId = getOrCreateSessionId();
    const sessionRef = doc(db, 'presence', sessionId);
    const pageLabel = (location.pathname || '/').slice(0, 64);

    const writeHeartbeat = () => {
      if (document.hidden) return;
      void setDoc(sessionRef, {
        sessionId,
        page: pageLabel,
        updatedAt: Date.now(),
      }).catch(() => {
        // Non-blocking when offline
      });
    };

    writeHeartbeat();
    const interval = window.setInterval(writeHeartbeat, HEARTBEAT_MS);

    const onVisibility = () => {
      if (document.hidden) {
        void deleteDoc(sessionRef).catch(() => {});
      } else {
        writeHeartbeat();
      }
    };
    const onExit = () => {
      void deleteDoc(sessionRef).catch(() => {});
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onExit);
    window.addEventListener('beforeunload', onExit);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onExit);
      window.removeEventListener('beforeunload', onExit);
      void deleteDoc(sessionRef).catch(() => {});
    };
  }, [location.pathname]);

  // Subscribe to real-time Firestore presence documents and re-sweep rapidly
  useEffect(() => {
    const recompute = () => {
      const now = Date.now();
      let active = 0;
      for (const entry of latestDocsRef.current) {
        if (now - entry.updatedAt <= ACTIVE_WINDOW_MS) {
          active += 1;
        }
      }
      setOnlineCount(active);
    };

    const q = query(
      collection(db, 'presence'),
      where('updatedAt', '>=', Date.now() - ACTIVE_WINDOW_MS * 2),
      limit(150)
    );

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const docs: Array<{ id: string; updatedAt: number }> = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as { updatedAt?: number };
          if (typeof data.updatedAt === 'number') {
            docs.push({ id: docSnap.id, updatedAt: data.updatedAt });
          }
        });
        latestDocsRef.current = docs;
        setConnected(true);
        recompute();
      },
      () => {
        setConnected(false);
        setOnlineCount(0);
      }
    );

    const sweepTimer = window.setInterval(recompute, SWEEP_MS);

    return () => {
      window.clearInterval(sweepTimer);
      unsub();
    };
  }, []);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!popoverOpen) return;
    const onPointer = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopoverOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [popoverOpen]);

  if (!connected) {
    return null;
  }

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setPopoverOpen((v) => !v)}
        aria-expanded={popoverOpen}
        aria-label={`${onlineCount} live shoppers online right now`}
        title="Click to see live active shoppers details"
        className="inline-flex items-center gap-1.5 h-8 px-2 sm:px-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/15 text-[11px] font-medium text-emerald-400 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
      >
        <span className="relative flex h-2 w-2 shrink-0">
          {onlineCount > 0 && (
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          )}
          <span
            className={`relative inline-flex rounded-full h-2 w-2 ${
              onlineCount > 0 ? 'bg-emerald-400' : 'bg-slate-500'
            }`}
          />
        </span>
        <Users className="w-3 h-3 shrink-0 hidden min-[420px]:inline" />
        <span className="font-mono-num font-bold">{onlineCount}</span>
        <span className="hidden sm:inline text-emerald-200/90">online now</span>
      </button>

      {popoverOpen && (
        <div
          role="dialog"
          aria-label="Real-time active shoppers"
          className="absolute right-0 sm:left-0 mt-2 w-64 rounded-xl border border-emerald-500/30 bg-[#0A0D16]/95 backdrop-blur-xl p-3.5 shadow-2xl z-[70]"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            Real-Time Active Shoppers
          </div>
          <p className="mt-1.5 text-[11px] text-slate-300 leading-relaxed">
            <span className="font-mono-num font-bold text-white">{onlineCount}</span>{' '}
            {onlineCount === 1 ? 'person is' : 'people are'} browsing Nerox_shop right now.
            This counter updates live from our database with zero fake views.
          </p>
        </div>
      )}
    </div>
  );
}
