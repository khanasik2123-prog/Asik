import React from 'react';
import {WifiOff} from 'lucide-react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed left-4 right-4 bottom-20 z-50 mx-auto flex max-w-md items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-[#1F1A11] px-4 py-2.5 text-xs font-medium text-amber-200 sm:bottom-5"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
      <span>অফলাইন মোড — সংরক্ষিত হিস্ট্রি ও রিস্ক ক্যালকুলেটর চালু আছে।</span>
    </div>
  );
};
