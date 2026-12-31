import React from 'react';

interface KidneyEmblemProps {
  className?: string;
  size?: number;
  withBackground?: boolean;
}

/**
 * Bespoke minimalist SVG emblem for قسم الكلى مستشفى المحلة العام:
 * Two symmetrical stylized kidney silhouettes with a filtration droplet and smooth renal arc.
 * Strictly free of any cross, crescent, or Star of Life shapes.
 */
export const KidneyEmblem: React.FC<KidneyEmblemProps> = ({
  className = '',
  size = 40,
  withBackground = true
}) => {
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      fill="none"
      className={className}
      aria-label="شعار قسم الكلى مستشفى المحلة العام"
      role="img"
    >
      <defs>
        <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F766E" />
          <stop offset="100%" stopColor="#0891B2" />
        </linearGradient>
        <linearGradient id={`kid-${uid}`} x1="120" y1="110" x2="392" y2="410" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={withBackground ? '#FFFFFF' : '#0F766E'} />
          <stop offset="100%" stopColor={withBackground ? '#CCFBF1' : '#0891B2'} />
        </linearGradient>
        <linearGradient id={`drp-${uid}`} x1="256" y1="220" x2="256" y2="365" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={withBackground ? '#99F6E4' : '#06B6D4'} />
          <stop offset="100%" stopColor={withBackground ? '#38BDF8' : '#0891B2'} />
        </linearGradient>
      </defs>
      {withBackground && (
        <>
          <rect width="512" height="512" rx="116" fill={`url(#bg-${uid})`} />
          <rect
            x="20"
            y="20"
            width="472"
            height="472"
            rx="98"
            stroke="#FFFFFF"
            strokeOpacity="0.18"
            strokeWidth="5"
          />
        </>
      )}
      <path
        d="M196 130C140 130 100 184 102 252C104 326 146 382 198 380C224 379 238 358 232 332C227 312 206 302 204 272C202 246 218 234 226 212C236 184 226 130 196 130Z"
        fill={`url(#kid-${uid})`}
      />
      <path
        d="M316 130C372 130 412 184 410 252C408 326 366 382 314 380C288 379 274 358 280 332C285 312 306 302 308 272C310 246 294 234 286 212C276 184 286 130 316 130Z"
        fill={`url(#kid-${uid})`}
      />
      <path
        d="M256 226C256 226 232 262 232 282C232 295.255 242.745 306 256 306C269.255 306 280 295.255 280 282C280 262 256 226 256 226Z"
        fill={`url(#drp-${uid})`}
      />
      <path
        d="M214 344C226 366 240 378 256 378C272 378 286 366 298 344"
        stroke={withBackground ? '#99F6E4' : '#0891B2'}
        strokeWidth="14"
        strokeLinecap="round"
      />
    </svg>
  );
};
