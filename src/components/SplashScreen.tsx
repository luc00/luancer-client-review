import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';

interface SplashScreenProps {
  onComplete: () => void;
}

const STAR_COUNT = 5;
const INITIAL_DELAY_MS = 320;
const STEP_MS = 280;
const HOLD_AFTER_LAST_MS = 420;
const FADE_DURATION_MS = 400;

export function SplashScreen({ onComplete }: SplashScreenProps) {
  const [litCount, setLitCount] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const timers: number[] = [];

    for (let i = 1; i <= STAR_COUNT; i += 1) {
      timers.push(
        window.setTimeout(() => {
          setLitCount(i);
        }, INITIAL_DELAY_MS + (i - 1) * STEP_MS),
      );
    }

    const fadeStartMs =
      INITIAL_DELAY_MS + (STAR_COUNT - 1) * STEP_MS + HOLD_AFTER_LAST_MS;

    timers.push(
      window.setTimeout(() => {
        setFadingOut(true);
      }, fadeStartMs),
    );

    timers.push(
      window.setTimeout(() => {
        onComplete();
      }, fadeStartMs + FADE_DURATION_MS),
    );

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [onComplete]);

  return (
    <div
      role="status"
      aria-label="Loading"
      data-testid="splash-screen"
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#e4f1e7] transition-opacity duration-400 ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex items-center gap-3 sm:gap-4" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((star) => {
          const isLit = star <= litCount;
          return (
            <Star
              key={star}
              strokeWidth={1.6}
              className={`w-9 h-9 sm:w-11 sm:h-11 transition-all duration-200 ease-out ${
                isLit
                  ? 'fill-[#111512] text-[#111512] scale-110'
                  : 'fill-transparent text-[#adc3b3] scale-100'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}
