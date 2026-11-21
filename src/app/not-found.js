'use client';
import Link from 'next/link';
import { Stethoscope, Home, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F3F7FF] dark:bg-[#071629] flex items-center justify-center p-6 text-[#10234F] dark:text-white">
      <div className="max-w-md w-full bg-white dark:bg-[#102746] rounded-2xl border border-[#E2EDF8] dark:border-[#1E3A63] p-7 shadow-xl text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#08C5CF]/15 text-[#08C5CF] flex items-center justify-center mx-auto mb-3 shadow-[0_0_20px_rgba(8,197,207,0.3)]">
          <Stethoscope className="w-7 h-7" />
        </div>
        <h1 className="text-[24px] font-bold text-[#10234F] dark:text-white tracking-tight">404</h1>
        <h2 className="text-sm font-semibold text-[#657A9D] mt-1">Clinical Page Not Found</h2>
        <p className="text-xs text-[#657A9D] mt-2">
          The healthcare resource, route, or medical record you requested could not be located.
        </p>
        <div className="mt-5 flex items-center justify-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#08C5CF] to-[#13C9DC] text-white text-xs font-semibold shadow-md hover:opacity-95 transition-all"
          >
            <Home className="w-4 h-4" />
            Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
