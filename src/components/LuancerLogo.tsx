import { useState } from 'react';

interface LuancerLogoProps {
  variant?: 'crest' | 'wordmark';
  className?: string;
}

const REAL_LOGO_SRC = '/assets/aistudio/IMG_2059_c14d7c47.jpeg';

export function LuancerLogo({ variant = 'wordmark', className = '' }: LuancerLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (variant === 'crest') {
    return (
      <div className={`mx-auto flex justify-center ${className}`}>
        {!imgFailed ? (
          <img
            src={REAL_LOGO_SRC}
            alt="Luancer and Co. — Quality You Can Trust"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-56 sm:w-64 h-auto block mx-auto rounded-md border border-[var(--border)] bg-[#e1efe5]"
          />
        ) : (
          <div className="flex flex-col items-center justify-center bg-[var(--mint)] border border-[var(--border)] rounded-md px-8 py-6 select-none">
            <span className="font-display text-sm font-semibold tracking-[0.18em] text-[var(--foreground)] uppercase whitespace-nowrap">
              Luancer and Co.
            </span>
            <span className="font-display text-[10px] tracking-[0.22em] text-[var(--muted-foreground)] uppercase mt-0.5 whitespace-nowrap">
              Quality you can trust
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <span
      className={`inline-flex items-center font-display text-base font-semibold tracking-[0.14em] text-[var(--foreground)] uppercase whitespace-nowrap shrink-0 ${className}`}
    >
      Luancer &amp; Co.
    </span>
  );
}
