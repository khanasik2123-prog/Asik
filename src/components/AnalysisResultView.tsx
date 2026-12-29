import React, {useState} from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Calculator,
  Check,
  Copy,
  MessageSquare,
  Minus,
  ShieldAlert,
} from 'lucide-react';
import type {AnnotatedLevel, ChartAnalysisResult, RiskCalcPrefill} from '../types';

interface AnalysisResultViewProps {
  result: ChartAnalysisResult;
  thumbnailUrl?: string;
  onSendToChat: (result: ChartAnalysisResult) => void;
  onSendToCalculator: (prefill: RiskCalcPrefill) => void;
}

const LEVEL_STYLES: Record<AnnotatedLevel['type'], {text: string; bar: string; labelBn: string}> = {
  tp: {text: 'text-emerald-400', bar: 'bg-emerald-500', labelBn: 'TP'},
  resistance: {text: 'text-amber-300', bar: 'bg-amber-400', labelBn: 'RES'},
  entry: {text: 'text-sky-300', bar: 'bg-sky-400', labelBn: 'ENTRY'},
  liquidity: {text: 'text-slate-300', bar: 'bg-slate-400', labelBn: 'LIQ'},
  support: {text: 'text-amber-300', bar: 'bg-amber-400', labelBn: 'SUP'},
  sl: {text: 'text-rose-400', bar: 'bg-rose-500', labelBn: 'SL'},
};

export const AnalysisResultView: React.FC<AnalysisResultViewProps> = ({
  result,
  thumbnailUrl,
  onSendToChat,
  onSendToCalculator,
}) => {
  const [copied, setCopied] = useState(false);

  const isBuy = result.bias === 'BUY';
  const isSell = result.bias === 'SELL';

  const verdictSurface = isBuy
    ? 'border-emerald-500/35 bg-emerald-500/[0.08]'
    : isSell
      ? 'border-rose-500/35 bg-rose-500/[0.08]'
      : 'border-amber-500/35 bg-amber-500/[0.08]';

  const verdictText = isBuy
    ? 'text-emerald-300'
    : isSell
      ? 'text-rose-300'
      : 'text-amber-300';

  const VerdictIcon = isBuy ? ArrowUpRight : isSell ? ArrowDownRight : Minus;

  const handleCopy = async () => {
    const lines = [
      `ChartSense Pro — ${result.pair} (${result.timeframe})`,
      `সিদ্ধান্ত: ${result.bias} — ${result.biasLabelBn} (${result.convictionLabelBn})`,
      `Entry: ${result.entryZone}`,
      `Stop Loss: ${result.stopLoss}`,
      `TP1: ${result.takeProfit1} | TP2: ${result.takeProfit2} | TP3: ${result.takeProfit3}`,
      `R:R: ${result.riskRewardRatio}`,
      `সারাংশ: ${result.trendSummaryBn}`,
      `সতর্কতা: ${result.riskWarningBn}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked in iframe
    }
  };

  return (
    <div className="space-y-5">
      {/* Primary Verdict Header */}
      <section className={`rounded-2xl border p-5 ${verdictSurface}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
              <span className="font-mono font-semibold text-[#F0F3F6]">{result.pair}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{result.timeframe}</span>
              <span aria-hidden="true">·</span>
              <span>{result.marketType}</span>
            </div>
            <div className={`flex items-center gap-2 ${verdictText}`}>
              <VerdictIcon className="h-6 w-6 shrink-0" aria-hidden="true" />
              <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                {result.biasLabelBn}
              </h2>
            </div>
            <p className="text-xs font-medium text-[#CBD5E1]">
              নিশ্চয়তা: {result.convictionLabelBn} · ঝুঁকি-লাভ অনুপাত (R:R):{' '}
              <span className="font-mono font-semibold text-[#F0F3F6] tabular-nums">
                {result.riskRewardRatio}
              </span>
            </p>
          </div>

          {thumbnailUrl && (
            <img
              src={thumbnailUrl}
              alt={`${result.pair} চার্ট থাম্বনেইল`}
              referrerPolicy="no-referrer"
              className="h-16 w-24 shrink-0 rounded-lg border border-[#2A3340] object-cover"
            />
          )}
        </div>

        <p className="mt-4 text-[15px] leading-relaxed text-[#E2E8F0]">
          {result.trendSummaryBn}
        </p>

        {/* Action Strip */}
        <div className="mt-5 flex flex-wrap gap-2.5 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() =>
              onSendToCalculator({
                pair: result.pair,
                entry: result.entryZone,
                stopLoss: result.stopLoss,
                takeProfit: result.takeProfit2 || result.takeProfit1,
              })
            }
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-[#062117] transition-colors hover:bg-emerald-400 whitespace-nowrap shrink-0"
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
            <span>ক্যালকুলেটরে বসান</span>
          </button>

          <button
            type="button"
            onClick={() => onSendToChat(result)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#2E3846] bg-[#14191F] px-4 text-sm font-medium text-[#F0F3F6] transition-colors hover:bg-[#1C232C] whitespace-nowrap shrink-0"
          >
            <MessageSquare className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <span>বটকে প্রশ্ন করুন</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#2E3846] bg-[#14191F] px-3.5 text-sm font-medium text-[#CBD5E1] transition-colors hover:bg-[#1C232C] whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>কপি হয়েছে</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>কপি</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Execution Levels Grid */}
      <section className="rounded-2xl border border-[#222933] bg-[#14191F] p-5">
        <h3 className="text-base font-semibold text-[#F0F3F6]">এক্সিকিউশন লেভেল</h3>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="border-b border-[#222933] pb-3 sm:border-b-0 sm:pb-0">
            <p className="text-xs text-[#8B95A5]">এন্ট্রি জোন (Entry)</p>
            <p className="mt-1 font-mono text-[15px] font-semibold text-sky-300 tabular-nums break-words">
              {result.entryZone}
            </p>
          </div>
          <div className="border-b border-[#222933] pb-3 sm:border-b-0 sm:pb-0">
            <p className="text-xs text-[#8B95A5]">স্টপ লস (Stop Loss)</p>
            <p className="mt-1 font-mono text-[15px] font-semibold text-rose-400 tabular-nums break-words">
              {result.stopLoss}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#8B95A5]">টার্গেট ১ (TP1)</p>
            <p className="mt-1 font-mono text-[15px] font-semibold text-emerald-400 tabular-nums break-words">
              {result.takeProfit1}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#8B95A5]">টার্গেট ২ (TP2)</p>
            <p className="mt-1 font-mono text-[15px] font-semibold text-emerald-300 tabular-nums break-words">
              {result.takeProfit2}
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 border-t border-[#222933] pt-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-[#8B95A5]">বর্ধিত টার্গেট (TP3)</p>
            <p className="mt-0.5 font-mono text-sm font-medium text-emerald-200 tabular-nums">
              {result.takeProfit3}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#8B95A5]">সেটআপ বাতিল হওয়ার শর্ত (Invalidation)</p>
            <p className="mt-0.5 text-sm leading-relaxed text-[#CBD5E1]">
              {result.invalidationRuleBn}
            </p>
          </div>
        </div>
      </section>

      {/* Visual Price Ladder Map */}
      {result.annotatedLevels && result.annotatedLevels.length > 0 && (
        <section className="rounded-2xl border border-[#222933] bg-[#14191F] p-5">
          <h3 className="text-base font-semibold text-[#F0F3F6]">মূল প্রাইস ল্যাডার ম্যাপ</h3>
          <div className="mt-4 divide-y divide-[#1E252E]">
            {result.annotatedLevels.map((lvl, idx) => {
              const style = LEVEL_STYLES[lvl.type] || LEVEL_STYLES.liquidity;
              return (
                <div key={`${lvl.label}-${idx}`} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${style.bar}`} aria-hidden="true" />
                    <span className="truncate text-sm text-[#CBD5E1]">{lvl.label}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5 font-mono text-xs tabular-nums">
                    <span className="text-[#64748B]">{style.labelBn}</span>
                    <span className={`font-semibold ${style.text}`}>{lvl.price}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Technical Deep Breakdown */}
      <section className="divide-y divide-[#222933] rounded-2xl border border-[#222933] bg-[#14191F]">
        <div className="p-5">
          <h3 className="text-base font-semibold text-[#F0F3F6]">মার্কেট স্ট্রাকচার ও ট্রেন্ড</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-[#CBD5E1]">{result.marketStructureBn}</p>
        </div>
        <div className="p-5">
          <h3 className="text-base font-semibold text-[#F0F3F6]">SMC ও ICT বিশ্লেষণ</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-[#CBD5E1]">{result.smcAnalysisBn}</p>
        </div>
        <div className="grid divide-y divide-[#222933] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="p-5">
            <h3 className="text-base font-semibold text-[#F0F3F6]">ইন্ডিকেটর ও ভলিউম রিড</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-[#CBD5E1]">{result.indicatorsReadBn}</p>
          </div>
          <div className="p-5">
            <h3 className="text-base font-semibold text-[#F0F3F6]">ক্যান্ডেলস্টিক প্যাটার্ন</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-[#CBD5E1]">{result.candlestickPatternsBn}</p>
          </div>
        </div>
      </section>

      {/* Bullish vs Bearish Confluence */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#222933] bg-[#14191F] p-5">
          <h3 className="text-sm font-semibold text-emerald-400">বুলিশ (বাই) পক্ষে যুক্তি</h3>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[#CBD5E1] list-disc pl-4 marker:text-emerald-500">
            {result.bullishFactorsBn.map((item, i) => (
              <li key={`bull-${i}`}>{item}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-[#222933] bg-[#14191F] p-5">
          <h3 className="text-sm font-semibold text-rose-400">বিয়ারিশ (সেল) পক্ষে যুক্তি</h3>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[#CBD5E1] list-disc pl-4 marker:text-rose-500">
            {result.bearishFactorsBn.map((item, i) => (
              <li key={`bear-${i}`}>{item}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Execution Plan */}
      <section className="rounded-2xl border border-[#222933] bg-[#14191F] p-5">
        <h3 className="text-base font-semibold text-[#F0F3F6]">ধাপে ধাপে এক্সিকিউশন প্ল্যান</h3>
        <ol className="mt-3 space-y-2.5">
          {result.executionPlanBn.map((step, idx) => (
            <li key={`step-${idx}`} className="flex items-start gap-3 text-[15px] leading-relaxed text-[#CBD5E1]">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#1D2530] font-mono text-xs font-semibold text-emerald-400 tabular-nums">
                {idx + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* Image Quality & Risk Disclaimer */}
      <section className="rounded-2xl border border-[#26303D] bg-[#10141A] p-4 text-xs leading-relaxed text-[#94A3B8] space-y-2">
        <div className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          <p>
            <strong className="text-[#E2E8F0]">রিস্ক সতর্কতা:</strong> {result.riskWarningBn}
          </p>
        </div>
        <p className="pl-6">
          <strong className="text-[#CBD5E1]">ছবি পড়ার মান:</strong> {result.chartReadQualityBn}
        </p>
      </section>
    </div>
  );
};
