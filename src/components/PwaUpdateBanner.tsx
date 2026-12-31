import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RefreshCw, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export const PwaUpdateBanner: React.FC = () => {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker
  } = useRegisterSW({
    onRegistered(registration) {
      if (registration) {
        // Periodically check for updates every 30 minutes
        window.setInterval(() => {
          registration.update().catch(() => {});
        }, 30 * 60 * 1000);
      }
    }
  });

  return (
    <AnimatePresence>
      {needRefresh && (
        <motion.div
          initial={{ opacity: 0, y: -24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -24 }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          className="no-print fixed top-3 inset-x-3 z-50 flex justify-center pointer-events-none safe-top"
        >
          <div className="pointer-events-auto max-w-lg w-full rounded-2xl bg-brand-800 text-white shadow-xl border border-teal-500/30 px-4 py-3 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => updateServiceWorker(true)}
              className="flex items-center gap-2.5 text-right flex-1 hover:opacity-95 transition"
            >
              <span className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <RefreshCw className="w-4 h-4" />
              </span>
              <span className="text-sm font-semibold leading-snug">
                يوجد تحديث جديد للتطبيق — اضغط للتحديث
              </span>
            </button>
            <button
              type="button"
              onClick={() => setNeedRefresh(false)}
              aria-label="إغلاق تنبيه التحديث"
              className="p-1.5 rounded-lg hover:bg-white/15 transition shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
