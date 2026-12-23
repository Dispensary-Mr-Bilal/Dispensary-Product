'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export function Modal({ isOpen, onClose, title, children, size = 'md', footer }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isOpen]);

  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    if (isOpen) {
      window.addEventListener('keydown', handler);
      return () => window.removeEventListener('keydown', handler);
    }
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  const sizes = {
    sm:   'max-w-md',
    md:   'max-w-2xl',
    lg:   'max-w-4xl',
    xl:   'max-w-6xl',
    full: 'max-w-[96vw]',
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-5 select-text print-modal-root"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      {/* Full Background Blur & Dimming Overlay covering entire window, Topbar and Sidebar */}
      <div
        className="fixed inset-0 bg-[#071629]/75 backdrop-blur-md transition-all duration-300 no-print"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Centered Modal Card - Sharp, Fully Visible Above Blurred App */}
      <div
        className={`relative w-full ${sizes[size] || sizes.md} bg-white dark:bg-[#102746] rounded-2xl shadow-[0_25px_60px_-15px_rgba(0,0,0,0.5)] border border-[#E2EDF8] dark:border-[#1E3A63] flex flex-col max-h-[92vh] overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200 print-modal-shell`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2EDF8] dark:border-[#1E3A63] shrink-0 bg-white dark:bg-[#102746] no-print">
          <h2 id="modal-title" className="text-base font-bold text-[#102746] dark:text-white tracking-tight">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#657A9D] hover:text-[#102746] dark:hover:text-white hover:bg-[#EAF3FF] dark:hover:bg-navy-800 transition-colors cursor-pointer outline-none focus:ring-2 focus:ring-[#087F8C]/30"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 text-xs text-[#102746] dark:text-slate-100 print-modal-body">
          {children}
        </div>

        {/* Optional Footer */}
        {footer && (
          <div className="px-6 py-3.5 border-t border-[#E2EDF8] dark:border-[#1E3A63] flex items-center justify-end gap-3 shrink-0 bg-[#F8FAFC] dark:bg-navy-950/60">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
