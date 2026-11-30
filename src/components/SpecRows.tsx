import type { SpecRow } from '../content/types';

interface Props { rows: SpecRow[]; className?: string; variant?: 'light' | 'dark' }

const VARIANT = {
  light: { box: 'border-ink/15 text-muted', value: 'text-ink' },
  dark: { box: 'border-white/20 text-[#A39A86]', value: 'text-paper' },
};

export default function SpecRows({ rows, className = '', variant = 'light' }: Props) {
  const v = VARIANT[variant];
  return (
    <div className={`border-t pt-4 font-mono text-[11px] leading-8 tracking-[.04em] ${v.box} ${className}`}>
      {rows.map((r, i) => (
        <div key={`${r.label}-${i}`} className="flex justify-between gap-4">
          <span>{r.label}</span>
          <span className={`${v.value} text-right`}>{r.value}</span>
        </div>
      ))}
    </div>
  );
}
