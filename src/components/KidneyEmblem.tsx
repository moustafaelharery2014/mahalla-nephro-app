import React from 'react';

interface KidneyEmblemProps {
  className?: string;
  size?: number;
}

/**
 * Official department emblem for قسم الكلى مستشفى المحلة العام (/dept-logo.png)
 * rendered inside a crisp circular white seal frame that looks clean in both Light and Dark modes.
 */
export const KidneyEmblem: React.FC<KidneyEmblemProps> = ({
  className = 'w-10 h-10',
  size
}) => {
  return (
    <span
      style={size ? { width: size, height: size } : undefined}
      className={`inline-flex items-center justify-center rounded-full bg-white p-0.5 overflow-hidden shadow-sm ring-1 ring-slate-200/90 dark:ring-white/20 shrink-0 ${className}`}
    >
      <img
        src="/dept-logo.png"
        alt="شعار قسم الكلى مستشفى المحلة العام"
        className="w-full h-full rounded-full object-contain select-none"
        draggable={false}
      />
    </span>
  );
};
