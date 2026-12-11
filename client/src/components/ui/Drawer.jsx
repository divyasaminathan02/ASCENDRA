import { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/utils/cn';

export function Drawer({ open, onClose, title, side = 'right', children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex bg-[#171613]/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'relative h-full w-full max-w-sm bg-[#FAF6EE] dark:bg-[#211D19] border-[#82715D]/30 dark:border-[#D5C4A1]/20 shadow-2xl flex flex-col',
          side === 'left' ? 'mr-auto border-r' : 'ml-auto border-l'
        )}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#82715D]/20 dark:border-[#D5C4A1]/15">
          <h2 className="font-editorial text-base font-semibold text-[#171613] dark:text-[#E9E1D3]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-xl p-1.5 text-[#82715D] hover:bg-[#EAE1D0] dark:hover:bg-[#302B25]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
