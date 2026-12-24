import { AlertCircle, Award, CheckCircle2, MinusCircle } from 'lucide-react';
import type { Predikat } from '../types/tka';

interface PredikatLabelProps {
  predikat: Predikat;
  compact?: boolean;
}

const PREDIKAT_META: Record<
  Predikat,
  {
    colorClass: string;
    Icon: typeof Award;
  }
> = {
  Istimewa: {
    colorClass: 'text-[#065F46]',
    Icon: Award,
  },
  Baik: {
    colorClass: 'text-[#1E40AF]',
    Icon: CheckCircle2,
  },
  Memadai: {
    colorClass: 'text-[#92400E]',
    Icon: MinusCircle,
  },
  Kurang: {
    colorClass: 'text-[#991B1B]',
    Icon: AlertCircle,
  },
};

export function PredikatLabel({ predikat, compact = false }: PredikatLabelProps) {
  const meta = PREDIKAT_META[predikat] ?? PREDIKAT_META.Memadai;
  const Icon = meta.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap font-medium ${meta.colorClass} ${
        compact ? 'text-[11px]' : 'text-xs'
      }`}
    >
      <Icon className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} aria-hidden="true" />
      <span>{predikat}</span>
    </span>
  );
}
