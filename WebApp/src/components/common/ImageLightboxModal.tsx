import { useEffect } from 'react';
import { X, ExternalLink } from 'lucide-react';
import { useUiStore } from '@/store/useUiStore';

export function ImageLightboxModal() {
  const lightboxImage = useUiStore((s) => s.lightboxImage);
  const closeLightbox = useUiStore((s) => s.closeLightbox);

  useEffect(() => {
    if (!lightboxImage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLightbox();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxImage, closeLightbox]);

  if (!lightboxImage) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={closeLightbox}
    >
      <div
        className="relative max-w-4xl w-full bg-tz-card border border-tz-border-strong rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-tz-border bg-tz-elevated">
          <span className="text-sm font-medium text-white truncate">
            {lightboxImage.title || 'Ảnh chứng minh Rank'}
          </span>
          <div className="flex items-center gap-2">
            <a
              href={lightboxImage.url}
              target="_blank"
              rel="noreferrer"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700/60 transition-colors"
              title="Mở ảnh tab mới"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
            <button
              type="button"
              onClick={closeLightbox}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700/60 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="p-4 flex items-center justify-center bg-tz-app/80 max-h-[80vh]">
          <img
            src={lightboxImage.url}
            alt={lightboxImage.title || 'Proof'}
            className="max-h-[72vh] w-auto object-contain rounded-lg"
          />
        </div>
      </div>
    </div>
  );
}
