import { Palette } from 'lucide-react';
import { useThemeStore, type AppTheme } from '@/store/useThemeStore';

const OPTIONS: Array<{ id: AppTheme; label: string; dot: string }> = [
  { id: 'discord', label: 'Discord', dot: 'bg-[#5865F2]' },
  { id: 'midnight', label: 'Midnight', dot: 'bg-[#2563FF]' },
];

export function ThemeSwitcher() {
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);

  return (
    <div
      className="inline-flex items-center rounded-xl bg-tz-input border border-tz-border p-0.5 gap-0.5 shrink-0"
      title="Chuyển bảng màu giao diện để so sánh"
    >
      <span className="hidden sm:inline-flex items-center pl-2 pr-1 text-slate-400">
        <Palette className="w-3.5 h-3.5" />
      </span>
      {OPTIONS.map((opt) => {
        const active = theme === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setTheme(opt.id)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
              active
                ? 'bg-tz-active text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${opt.dot}`} />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
