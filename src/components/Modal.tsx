import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

// Module-level modal stack so nested modals close one-by-one on hardware/browser Back
let modalSeq = 0;
const activeModalStack: string[] = [];

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-xl'
}) => {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const modalId = `modal_${++modalSeq}`;
    activeModalStack.push(modalId);
    let closedByPopstate = false;

    // Push a lightweight history entry preserving React Router's existing state (idx, key, usr)
    const existingState =
      window.history.state && typeof window.history.state === 'object'
        ? (window.history.state as Record<string, unknown>)
        : {};
    window.history.pushState({ ...existingState, __modalId: modalId }, '', window.location.href);

    const onPopState = () => {
      const topId = activeModalStack[activeModalStack.length - 1];
      const currentState = window.history.state as Record<string, unknown> | null;
      if (topId === modalId && currentState?.__modalId !== modalId) {
        closedByPopstate = true;
        const idx = activeModalStack.lastIndexOf(modalId);
        if (idx !== -1) activeModalStack.splice(idx, 1);
        onCloseRef.current();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const topId = activeModalStack[activeModalStack.length - 1];
        if (topId === modalId) {
          onCloseRef.current();
        }
      }
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('keydown', onKeyDown);

      const idx = activeModalStack.lastIndexOf(modalId);
      if (idx !== -1) activeModalStack.splice(idx, 1);

      // If closed via UI (X / Cancel / Save / Escape) and our modal state is still top of history,
      // pop it cleanly so hardware Back won't require a double press later.
      const currentState = window.history.state as Record<string, unknown> | null;
      if (!closedByPopstate && currentState?.__modalId === modalId) {
        window.history.back();
      }
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <div className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className={`relative z-10 w-full ${maxWidthClass} max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden`}
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  {title}
                </h3>
                {subtitle && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-4 safe-bottom">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
