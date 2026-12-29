import React, {useState} from 'react';
import {Download, PlusSquare, Share, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({compact = false}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-[#062117] transition-colors hover:bg-emerald-400 whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>অ্যাপ ইনস্টল</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#2A3340] bg-[#14191F] text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#3A4656] hover:bg-[#1B222B] whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5 py-1.5' : 'px-3 py-1.5'
        }`}
        aria-label="iPhone X হোম স্ক্রিনে ইনস্টল গাইড"
      >
        <Smartphone className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
        <span>{isIOS ? 'হোম স্ক্রিন' : 'iPhone গাইড'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl border border-[#26303D] bg-[#11161C] p-6 pb-8 sm:rounded-2xl sm:pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#2C3746] sm:hidden" aria-hidden="true" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="ios-install-title" className="text-lg font-semibold text-[#F0F3F6]">
                  iPhone X (iOS 16)-এ অ্যাপ হিসেবে যোগ করুন
                </h3>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  Safari দিয়ে ১ মিনিটে আসল অ্যাপের মতো ফুল-স্ক্রিনে ব্যবহার করুন।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#26303D] text-[#94A3B8] hover:text-[#F0F3F6]"
                aria-label="বন্ধ করুন"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol className="mt-5 space-y-4 border-t border-[#202833] pt-5">
              <li className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1A222D] font-mono text-xs font-semibold text-emerald-400">
                  1
                </span>
                <p className="text-sm leading-relaxed text-[#CBD5E1]">
                  এই লিংকটি আপনার iPhone X-এর <strong className="text-[#F0F3F6]">Safari</strong> ব্রাউজারে ওপেন করুন।
                </p>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1A222D] font-mono text-xs font-semibold text-emerald-400">
                  2
                </span>
                <p className="text-sm leading-relaxed text-[#CBD5E1]">
                  নিচের টুলবারে থাকা <strong className="text-[#F0F3F6]">Share</strong>{' '}
                  <Share className="inline h-4 w-4 text-emerald-400 align-text-bottom" aria-hidden="true" /> বাটনে ট্যাপ করুন।
                </p>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1A222D] font-mono text-xs font-semibold text-emerald-400">
                  3
                </span>
                <p className="text-sm leading-relaxed text-[#CBD5E1]">
                  নিচে স্ক্রোল করে <strong className="text-[#F0F3F6]">Add to Home Screen</strong>{' '}
                  <PlusSquare className="inline h-4 w-4 text-emerald-400 align-text-bottom" aria-hidden="true" /> ট্যাপ করে উপরে{' '}
                  <strong className="text-[#F0F3F6]">Add</strong> দিন।
                </p>
              </li>
            </ol>

            <div className="mt-5 rounded-xl border border-[#232D3B] bg-[#0D1116] p-3.5 text-xs leading-relaxed text-[#94A3B8]">
              <strong className="text-[#E2E8F0]">টিপস:</strong> iOS 16-এ অ্যাপল লাইভ স্ক্রিন শেয়ার ব্লক রাখে। তাই ট্রেডিং চার্ট দেখতে{' '}
              <strong className="text-[#E2E8F0]">Side Button + Volume Up</strong> চেপে স্ক্রিনশট নিন বা ক্যামেরা স্ক্যান ব্যবহার করুন।
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 h-11 w-full rounded-xl bg-emerald-500 text-sm font-semibold text-[#062117] transition-colors hover:bg-emerald-400"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
    </>
  );
};
