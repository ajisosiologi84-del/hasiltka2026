import type { CSSProperties } from 'react';

interface Top10ConfettiProps {
  burstKey: number;
  count?: number;
}

const COLORS = ['#F59E0B', '#FCD34D', '#FFFFFF', '#93C5FD', '#34D399', '#CBD5E1'];

/** Deterministic particle layout so renders are pure and zero-dependency. */
export function Top10Confetti({ burstKey, count = 28 }: Top10ConfettiProps) {
  const pieces = Array.from({ length: count }, (_, i) => {
    const left = ((i * 37) % 94) + 3;
    const drift = ((i % 2 === 0 ? 1 : -1) * (14 + (i * 11) % 38));
    const delay = ((i * 73) % 900) / 1000;
    const duration = 2.2 + ((i * 19) % 14) / 10;
    const sizeW = i % 3 === 0 ? 9 : 6;
    const sizeH = i % 3 === 0 ? 5 : 8;
    const color = COLORS[i % COLORS.length];
    return { i, left, drift, delay, duration, sizeW, sizeH, color };
  });

  return (
    <div
      key={burstKey}
      aria-hidden="true"
      className="no-print pointer-events-none absolute inset-0 overflow-hidden"
    >
      {pieces.map((p) => {
        const style: CSSProperties = {
          left: `${p.left}%`,
          width: `${p.sizeW}px`,
          height: `${p.sizeH}px`,
          backgroundColor: p.color,
          borderRadius: p.i % 4 === 0 ? '9999px' : '2px',
          ['--drift-x' as string]: `${p.drift}px`,
          ['--fall-delay' as string]: `${p.delay}s`,
          ['--fall-duration' as string]: `${p.duration}s`,
        };
        return <span key={p.i} className="confetti-piece" style={style} />;
      })}
    </div>
  );
}
