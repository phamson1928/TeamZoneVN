import { Layers } from 'lucide-react';

interface PlaceholderPageProps {
  title: string;
  description: string;
}

export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <div className="rounded-2xl border border-tz-border bg-[#0F1629]/70 p-8 md:p-12 text-center max-w-2xl mx-auto mt-6">
      <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/25 flex items-center justify-center mx-auto mb-4">
        <Layers className="w-6 h-6 text-blue-400" />
      </div>
      <h1 className="font-heading text-xl text-white mb-2">{title}</h1>
      <p className="text-sm text-slate-400 leading-relaxed">{description}</p>
    </div>
  );
}
