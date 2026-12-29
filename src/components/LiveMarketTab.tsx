import React, {useState} from 'react';
import {ExternalLink, Globe, Loader2, Search} from 'lucide-react';
import type {MarketIntelResponse} from '../types';
import {MarkdownText} from './MarkdownText';

const QUICK_MARKETS = [
  {label: 'XAUUSD (Gold)', query: 'XAUUSD gold live price today analysis news support resistance'},
  {label: 'BTC/USDT', query: 'Bitcoin BTC USDT live price today market analysis news support resistance'},
  {label: 'ETH/USDT', query: 'Ethereum ETH USDT live price today analysis news'},
  {label: 'EUR/USD', query: 'EURUSD live price today forex analysis news DXY'},
  {label: 'GBP/USD', query: 'GBPUSD live price today forex analysis'},
  {label: 'USD/JPY', query: 'USDJPY live price today BOJ Fed news analysis'},
  {label: 'NAS100', query: 'Nasdaq 100 NAS100 US tech market news today'},
  {label: 'DXY (Dollar)', query: 'US Dollar Index DXY today analysis Fed news'},
  {label: 'আজকের হাই-ইমপ্যাক্ট নিউজ', query: 'today major forex crypto economic calendar news CPI FOMC NFP'},
];

export const LiveMarketTab: React.FC = () => {
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<MarketIntelResponse | null>(null);

  const fetchIntel = async (targetQuery: string) => {
    const clean = targetQuery.trim();
    if (!clean || isLoading) return;
    setQuery(clean);
    setIsLoading(true);
    setError(null);

    try {
      const resp = await fetch('/api/market-intel', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({query: clean}),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.answer) {
        throw new Error(data?.error || 'লাইভ তথ্য পাওয়া যায়নি।');
      }
      setReport(data as MarketIntelResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'মার্কেট তথ্য লোড করতে সমস্যা হয়েছে।');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchIntel(query);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#F0F3F6] sm:text-[28px]">
          লাইভ মার্কেট ও নিউজ অ্যানালাইসিস
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#94A3B8]">
          গুগল সার্চ থেকে সরাসরি আজকের প্রাইস, ম্যাক্রো নিউজ, ফান্ডামেন্টাল কারণ ও সাপোর্ট-রেজিস্ট্যান্স লেভেল জানুন।
        </p>
      </div>

      {/* Search Bar */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="যেমন: XAUUSD আজকের নিউজ, BTC/USDT সাপোর্ট লেভেল..."
            className="h-12 w-full rounded-xl border border-[#26303D] bg-[#14191F] pl-10 pr-4 text-[#F0F3F6] placeholder-[#5B6778] focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={!query.trim() || isLoading}
          className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 text-sm font-semibold text-[#062117] transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-[#1F2933] disabled:text-[#64748B]"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>খোঁজা হচ্ছে...</span>
            </>
          ) : (
            <>
              <Globe className="h-4 w-4" aria-hidden="true" />
              <span>লাইভ চেক করুন</span>
            </>
          )}
        </button>
      </form>

      {/* Quick Market Buttons */}
      <div className="flex flex-wrap gap-2">
        {QUICK_MARKETS.map((item) => (
          <button
            key={item.label}
            type="button"
            disabled={isLoading}
            onClick={() => void fetchIntel(item.query)}
            className="min-h-[40px] rounded-xl border border-[#26303D] bg-[#14191F] px-3.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-emerald-500/50 hover:text-emerald-300 disabled:opacity-50 whitespace-nowrap"
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/[0.08] p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {isLoading && (
        <div className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-[#222933] bg-[#14191F] p-8 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-400" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-[#F0F3F6]">সর্বশেষ লাইভ মার্কেট ডেটা ও নিউজ সংগ্রহ হচ্ছে...</p>
        </div>
      )}

      {!isLoading && report && (
        <article className="rounded-2xl border border-[#222933] bg-[#14191F] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#222933] pb-3">
            <h2 className="text-base font-semibold text-[#F0F3F6] truncate max-w-full">
              {report.query}
            </h2>
            <span className="font-mono text-xs text-[#8B95A5] tabular-nums">
              {new Date(report.timestamp).toLocaleTimeString('bn-BD', {hour: '2-digit', minute: '2-digit'})}
            </span>
          </div>

          <div className="mt-4">
            <MarkdownText text={report.answer} />
          </div>

          {report.sources.length > 0 && (
            <div className="mt-6 border-t border-[#222933] pt-4">
              <p className="mb-2.5 text-xs font-semibold text-[#8B95A5]">যাচাইকৃত ওয়েব সূত্র</p>
              <div className="flex flex-wrap gap-2">
                {report.sources.map((src) => {
                  let host = src.url;
                  try {
                    host = new URL(src.url).hostname.replace(/^www\./, '');
                  } catch {
                    // keep raw url
                  }
                  return (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] max-w-full items-center gap-1.5 rounded-lg border border-[#26303D] bg-[#0D1116] px-3 text-xs text-sky-300 transition-colors hover:border-sky-400/50 hover:text-sky-200"
                    >
                      <span className="truncate max-w-[200px]">{src.title || host}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </article>
      )}

      {!isLoading && !report && !error && (
        <div className="rounded-2xl border border-[#222933] bg-[#14191F] p-6 text-center sm:p-10">
          <p className="text-sm font-medium text-[#CBD5E1]">
            উপরের যেকোনো মার্কেট বাটনে ট্যাপ করুন অথবা নিজের পছন্দের কয়েন, ফরেক্স পেয়ার বা ইকোনমিক ইভেন্ট লিখে সার্চ করুন।
          </p>
        </div>
      )}
    </div>
  );
};
