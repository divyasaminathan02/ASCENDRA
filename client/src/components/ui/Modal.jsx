import { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/utils/cn';

export function Modal({ open, onClose, title, description, children, footer, size = 'md' }) {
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

  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#171613]/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'w-full rounded-2xl bg-[#FAF6EE] dark:bg-[#211D19] border border-[#82715D]/30 dark:border-[#D5C4A1]/20 shadow-2xl overflow-hidden',
          sizes[size] || sizes.md
        )}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#82715D]/20 dark:border-[#D5C4A1]/15">
          <div>
            <h2 className="font-editorial text-lg font-semibold text-[#171613] dark:text-[#E9E1D3]">
              {title}
            </h2>
            {description && (
              <p className="text-sm text-[#5A4D3E] dark:text-[#A99B87] mt-0.5">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-xl p-1.5 text-[#82715D] hover:bg-[#EAE1D0] dark:hover:bg-[#302B25] hover:text-[#171613] dark:hover:text-[#E9E1D3]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-6 max-h-[75vh] overflow-y-auto">{children}</div>
        {footer && (
          <div className="px-6 py-4 bg-[#F1E9D8]/60 dark:bg-[#171613]/60 border-t border-[#82715D]/20 dark:border-[#D5C4A1]/15 flex items-center justify-end gap-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
