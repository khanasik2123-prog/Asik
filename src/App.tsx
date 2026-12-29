import React, {useCallback, useEffect, useState} from 'react';
import {Calculator, Globe, MessageSquare, ScanLine} from 'lucide-react';
import {ChartScannerTab} from './components/ChartScannerTab';
import {LiveMarketTab} from './components/LiveMarketTab';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PWAInstallButton} from './components/PWAInstallButton';
import {RiskToolsTab} from './components/RiskToolsTab';
import {TradingChatTab} from './components/TradingChatTab';
import type {
  AppTab,
  ChartAnalysisResult,
  ChatMessage,
  RiskCalcPrefill,
  SavedAnalysis,
} from './types';
import {
  loadChatMessages,
  loadSavedAnalyses,
  saveAnalyses,
  saveChatMessages,
} from './utils/storage';

const NAV_ITEMS: Array<{id: AppTab; label: string; icon: React.ComponentType<{className?: string}>}> = [
  {id: 'scan', label: 'চার্ট স্ক্যান', icon: ScanLine},
  {id: 'market', label: 'মার্কেট', icon: Globe},
  {id: 'chat', label: 'বট চ্যাট', icon: MessageSquare},
  {id: 'tools', label: 'রিস্ক টুলস', icon: Calculator},
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('scan');
  const [savedAnalyses, setSavedAnalyses] = useState<SavedAnalysis[]>(() => loadSavedAnalyses());
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => loadChatMessages());
  const [pendingChatPrompt, setPendingChatPrompt] = useState<string | null>(null);
  const [calcPrefill, setCalcPrefill] = useState<RiskCalcPrefill | null>(null);
  const [selectedAnalysis, setSelectedAnalysis] = useState<SavedAnalysis | null>(null);

  useEffect(() => {
    saveAnalyses(savedAnalyses);
  }, [savedAnalyses]);

  useEffect(() => {
    saveChatMessages(chatMessages);
  }, [chatMessages]);

  const handleAnalysisSaved = useCallback((entry: SavedAnalysis) => {
    setSavedAnalyses((prev) => [entry, ...prev].slice(0, 25));
  }, []);

  const handleSendToChat = useCallback((analysis: ChartAnalysisResult) => {
    const prompt = [
      `আমি এইমাত্র ${analysis.pair} (${analysis.timeframe}) চার্টটি স্ক্যান করেছি।`,
      `বটের প্রাথমিক সিদ্ধান্ত ছিল: ${analysis.bias} (${analysis.biasLabelBn}), Entry: ${analysis.entryZone}, SL: ${analysis.stopLoss}, TP1: ${analysis.takeProfit1}, R:R: ${analysis.riskRewardRatio}.`,
      `এই সেটআপটি নেওয়ার আগে কোন কনফার্মেশন ক্যান্ডেল বা লিকুইডিটি সুইপ দেখা উচিত এবং কী ভুল এড়িয়ে চলব?`,
    ].join('\n');
    setPendingChatPrompt(prompt);
    setActiveTab('chat');
  }, []);

  const handleSendToCalculator = useCallback((prefill: RiskCalcPrefill) => {
    setCalcPrefill(prefill);
    setActiveTab('tools');
  }, []);

  const handleOpenSavedAnalysis = useCallback((entry: SavedAnalysis) => {
    setSelectedAnalysis(entry);
    setActiveTab('scan');
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, []);

  const handleDeleteAnalysis = useCallback((id: string) => {
    setSavedAnalyses((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleUpdateOutcome = useCallback((id: string, outcome: SavedAnalysis['outcome']) => {
    setSavedAnalyses((prev) =>
      prev.map((item) => (item.id === id ? {...item, outcome} : item))
    );
  }, []);

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#0B0E11] text-[#F0F3F6] flex flex-col">
      {/* Compact Top Bar — 3-zone contract, safe-area aware for iPhone X notch */}
      <header className="sticky top-0 z-30 border-b border-[#1E252E] bg-[#0B0E11]/95 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('scan');
              window.scrollTo({top: 0, behavior: 'smooth'});
            }}
            className="font-display text-lg font-bold tracking-tight text-[#F0F3F6] whitespace-nowrap shrink-0"
          >
            ChartSense Pro
          </a>

          <nav className="hidden md:flex items-center gap-6" aria-label="প্রধান নেভিগেশন">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive ? 'text-emerald-400' : 'text-[#94A3B8] hover:text-[#F0F3F6]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <PWAInstallButton compact />
          </div>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main id="top" className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 pb-nav-safe sm:px-6 sm:py-7 md:pb-12">
        <div className={activeTab === 'scan' ? 'block' : 'hidden'}>
          <ChartScannerTab
            onAnalysisSaved={handleAnalysisSaved}
            onSendToChat={handleSendToChat}
            onSendToCalculator={handleSendToCalculator}
            selectedAnalysis={selectedAnalysis}
            onClearSelected={() => setSelectedAnalysis(null)}
          />
        </div>

        <div className={activeTab === 'market' ? 'block' : 'hidden'}>
          <LiveMarketTab />
        </div>

        <div className={activeTab === 'chat' ? 'block' : 'hidden'}>
          <TradingChatTab
            messages={chatMessages}
            onMessagesChange={setChatMessages}
            pendingPrompt={pendingChatPrompt}
            onConsumePendingPrompt={() => setPendingChatPrompt(null)}
          />
        </div>

        <div className={activeTab === 'tools' ? 'block' : 'hidden'}>
          <RiskToolsTab
            savedAnalyses={savedAnalyses}
            onOpenAnalysis={handleOpenSavedAnalysis}
            onDeleteAnalysis={handleDeleteAnalysis}
            onUpdateOutcome={handleUpdateOutcome}
            calcPrefill={calcPrefill}
            onConsumePrefill={() => setCalcPrefill(null)}
          />
        </div>
      </main>

      {/* Desktop Quiet Disclaimer Footer */}
      <footer className="hidden border-t border-[#1E252E] py-4 md:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 text-xs text-[#64748B]">
          <span>ChartSense Pro</span>
          <span>ট্রেডিং বিশ্লেষণ শুধুমাত্র শিক্ষামূলক ও সহায়ক তথ্য — ঝুঁকি বিবেচনা করে নিজ দায়িত্বে ট্রেড করুন।</span>
        </div>
      </footer>

      {/* Mobile iPhone X Bottom Tab Bar (safe-area home indicator compliant) */}
      <nav
        aria-label="মোবাইল নেভিগেশন"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#1E252E] bg-[#0D1116]/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid h-[58px] grid-cols-4 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  window.scrollTo({top: 0, behavior: 'smooth'});
                }}
                className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
                  isActive ? 'text-emerald-400' : 'text-[#8B95A5]'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="text-[11px] font-medium whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}
