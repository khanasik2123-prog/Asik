import React, {useEffect, useMemo, useState} from 'react';
import {Download, ExternalLink, Trash2} from 'lucide-react';
import type {AnalysisBias, RiskCalcPrefill, SavedAnalysis} from '../types';
import {extractFirstNumeric, loadCalcPrefs, saveCalcPrefs} from '../utils/storage';

interface RiskToolsTabProps {
  savedAnalyses: SavedAnalysis[];
  onOpenAnalysis: (entry: SavedAnalysis) => void;
  onDeleteAnalysis: (id: string) => void;
  onUpdateOutcome: (id: string, outcome: SavedAnalysis['outcome']) => void;
  calcPrefill: RiskCalcPrefill | null;
  onConsumePrefill: () => void;
}

type MarketType = 'forex' | 'gold' | 'crypto' | 'index';

const MARKET_OPTIONS: Array<{id: MarketType; label: string; unitHint: string}> = [
  {id: 'gold', label: 'গোল্ড (XAUUSD)', unitHint: '1.00 lot = 100 oz'},
  {id: 'forex', label: 'ফরেক্স (Standard)', unitHint: '1.00 lot = $10/pip (approx)'},
  {id: 'crypto', label: 'ক্রিপ্টো (Spot/Perp)', unitHint: 'Qty = Coins/Units'},
  {id: 'index', label: 'ইন্ডেক্স (NAS100/US30)', unitHint: '1.00 unit = $1/pt'},
];

const OUTCOME_LABELS: Record<NonNullable<SavedAnalysis['outcome']>, string> = {
  OPEN: 'চলমান',
  WIN: 'লাভ (WIN)',
  LOSS: 'লস (LOSS)',
  BE: 'ব্রেকইভেন',
};

export const RiskToolsTab: React.FC<RiskToolsTabProps> = ({
  savedAnalyses,
  onOpenAnalysis,
  onDeleteAnalysis,
  onUpdateOutcome,
  calcPrefill,
  onConsumePrefill,
}) => {
  const initialPrefs = useMemo(() => loadCalcPrefs(), []);
  const [market, setMarket] = useState<MarketType>(initialPrefs.market);
  const [balance, setBalance] = useState(initialPrefs.balance);
  const [riskPct, setRiskPct] = useState(initialPrefs.riskPct);
  const [entryPrice, setEntryPrice] = useState('');
  const [stopPrice, setStopPrice] = useState('');
  const [tpPrice, setTpPrice] = useState('');
  const [filterBias, setFilterBias] = useState<'ALL' | AnalysisBias>('ALL');

  useEffect(() => {
    saveCalcPrefs({market, balance, riskPct});
  }, [market, balance, riskPct]);

  useEffect(() => {
    if (!calcPrefill) return;
    const pairUpper = (calcPrefill.pair || '').toUpperCase();
    if (pairUpper.includes('XAU') || pairUpper.includes('GOLD')) {
      setMarket('gold');
    } else if (pairUpper.includes('BTC') || pairUpper.includes('ETH') || pairUpper.includes('SOL') || pairUpper.includes('USDT')) {
      setMarket('crypto');
    } else if (pairUpper.includes('NAS') || pairUpper.includes('SPX') || pairUpper.includes('US30')) {
      setMarket('index');
    } else if (pairUpper.includes('USD') || pairUpper.includes('EUR') || pairUpper.includes('GBP') || pairUpper.includes('JPY')) {
      setMarket('forex');
    }

    const e = extractFirstNumeric(calcPrefill.entry);
    const s = extractFirstNumeric(calcPrefill.stopLoss);
    const t = extractFirstNumeric(calcPrefill.takeProfit);
    if (e) setEntryPrice(e);
    if (s) setStopPrice(s);
    if (t) setTpPrice(t);
    onConsumePrefill();
  }, [calcPrefill, onConsumePrefill]);

  const calc = useMemo(() => {
    const bal = parseFloat(balance) || 0;
    const risk = parseFloat(riskPct) || 0;
    const entry = parseFloat(entryPrice) || 0;
    const sl = parseFloat(stopPrice) || 0;
    const tp = parseFloat(tpPrice) || 0;

    const riskAmount = bal * (risk / 100);
    const distance = entry > 0 && sl > 0 ? Math.abs(entry - sl) : 0;
    const rewardDist = entry > 0 && tp > 0 ? Math.abs(tp - entry) : 0;
    const rr = distance > 0 && rewardDist > 0 ? rewardDist / distance : 0;
    const potentialProfit = rr > 0 ? riskAmount * rr : 0;
    const breakevenWinRate = rr > 0 ? (1 / (1 + rr)) * 100 : 0;

    let sizeLabel = '—';
    let distLabel = '—';
    if (distance > 0 && riskAmount > 0) {
      if (market === 'gold') {
        const lots = riskAmount / (distance * 100);
        sizeLabel = `${lots.toFixed(2)} lots`;
        distLabel = `$${distance.toFixed(2)}`;
      } else if (market === 'forex') {
        const isJpy = entry > 20;
        const pipSize = isJpy ? 0.01 : 0.0001;
        const pips = distance / pipSize;
        const pipValuePerLot = isJpy ? 1000 / entry : 10;
        const lots = riskAmount / (pips * pipValuePerLot);
        sizeLabel = `${lots.toFixed(2)} lots`;
        distLabel = `${pips.toFixed(1)} pips`;
      } else if (market === 'crypto') {
        const qty = riskAmount / distance;
        const notional = qty * entry;
        sizeLabel = `${qty.toFixed(qty < 1 ? 4 : 2)} qty ($${notional.toFixed(0)})`;
        distLabel = `${((distance / entry) * 100).toFixed(2)}%`;
      } else {
        const units = riskAmount / distance;
        sizeLabel = `${units.toFixed(2)} units`;
        distLabel = `${distance.toFixed(1)} pts`;
      }
    }

    return {
      riskAmount,
      sizeLabel,
      distLabel,
      rr,
      potentialProfit,
      breakevenWinRate,
    };
  }, [balance, entryPrice, market, riskPct, stopPrice, tpPrice]);

  const filteredAnalyses = useMemo(() => {
    if (filterBias === 'ALL') return savedAnalyses;
    return savedAnalyses.filter((item) => item.result.bias === filterBias);
  }, [filterBias, savedAnalyses]);

  const stats = useMemo(() => {
    const wins = savedAnalyses.filter((a) => a.outcome === 'WIN').length;
    const losses = savedAnalyses.filter((a) => a.outcome === 'LOSS').length;
    const closed = wins + losses;
    const winRate = closed > 0 ? Math.round((wins / closed) * 100) : null;
    return {total: savedAnalyses.length, wins, losses, winRate};
  }, [savedAnalyses]);

  const exportCsv = () => {
    const headers = ['Date', 'Pair', 'Timeframe', 'Bias', 'Entry', 'StopLoss', 'TP1', 'RR', 'Outcome'];
    const rows = savedAnalyses.map((item) =>
      [
        item.createdAt.slice(0, 10),
        item.result.pair,
        item.result.timeframe,
        item.result.bias,
        item.result.entryZone,
        item.result.stopLoss,
        item.result.takeProfit1,
        item.result.riskRewardRatio,
        item.outcome || 'OPEN',
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chartsense-journal-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {/* Position Size Calculator */}
      <section className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F0F3F6] sm:text-[28px]">
            রিস্ক ও পজিশন সাইজ ক্যালকুলেটর
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            সম্পূর্ণ অফলাইনে কাজ করে। ট্রেডে নামার আগে সঠিক লট সাইজ ও ঝুঁকি হিসাব করে নিন।
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#222933] bg-[#14191F] p-5 space-y-4 lg:col-span-7">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {MARKET_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMarket(m.id)}
                  className={`min-h-[42px] rounded-xl border px-2 text-xs font-semibold transition-colors ${
                    market === m.id
                      ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                      : 'border-[#26303D] bg-[#0D1116] text-[#94A3B8] hover:text-[#E2E8F0]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs text-[#94A3B8]">অ্যাকাউন্ট ব্যালেন্স ($)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#26303D] bg-[#0D1116] px-3 font-mono text-[#F0F3F6] tabular-nums focus:border-emerald-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#94A3B8]">রিস্ক শতাংশ (%)</span>
                  <div className="flex gap-1">
                    {['0.5', '1', '2', '3'].map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setRiskPct(p)}
                        className={`rounded px-1.5 py-0.5 font-mono text-[11px] ${
                          riskPct === p ? 'bg-emerald-500/20 text-emerald-300' : 'text-[#64748B] hover:text-[#CBD5E1]'
                        }`}
                      >
                        {p}%
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={riskPct}
                  onChange={(e) => setRiskPct(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#26303D] bg-[#0D1116] px-3 font-mono text-[#F0F3F6] tabular-nums focus:border-emerald-500 focus:outline-none"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block space-y-1.5">
                <span className="text-xs text-[#94A3B8]">এন্ট্রি প্রাইস</span>
                <input
                  type="number"
                  inputMode="decimal"
                  value={entryPrice}
                  onChange={(e) => setEntryPrice(e.target.value)}
                  placeholder="যেমন 2650.5"
                  className="h-11 w-full rounded-xl border border-[#26303D] bg-[#0D1116] px-3 font-mono text-[#F0F3F6] placeholder-[#475569] tabular-nums focus:border-emerald-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs text-[#94A3B8]">স্টপ লস প্রাইস</span>
                <input
                  type="number"
                  inputMode="decimal"
                  value={stopPrice}
                  onChange={(e) => setStopPrice(e.target.value)}
                  placeholder="যেমন 2642.0"
                  className="h-11 w-full rounded-xl border border-[#26303D] bg-[#0D1116] px-3 font-mono text-[#F0F3F6] placeholder-[#475569] tabular-nums focus:border-emerald-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs text-[#94A3B8]">টেক প্রফিট (ঐচ্ছিক)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  value={tpPrice}
                  onChange={(e) => setTpPrice(e.target.value)}
                  placeholder="যেমন 2672.0"
                  className="h-11 w-full rounded-xl border border-[#26303D] bg-[#0D1116] px-3 font-mono text-[#F0F3F6] placeholder-[#475569] tabular-nums focus:border-emerald-500 focus:outline-none"
                />
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-[#222933] bg-[#14191F] p-5 flex flex-col justify-between gap-4 lg:col-span-5">
            <div className="space-y-4">
              <div>
                <p className="text-xs text-[#8B95A5]">অনুমোদিত লট / পজিশন সাইজ</p>
                <p className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                  {calc.sizeLabel}
                </p>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  {MARKET_OPTIONS.find((m) => m.id === market)?.unitHint}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 border-t border-[#222933] pt-4">
                <div>
                  <p className="text-xs text-[#8B95A5]">সর্বোচ্চ ঝুঁকি</p>
                  <p className="mt-0.5 font-mono text-base font-semibold text-rose-400 tabular-nums">
                    ${calc.riskAmount.toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#8B95A5]">স্টপ দূরত্ব</p>
                  <p className="mt-0.5 font-mono text-base font-semibold text-[#F0F3F6] tabular-nums">
                    {calc.distLabel}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#8B95A5]">সম্ভাব্য লাভ (TP)</p>
                  <p className="mt-0.5 font-mono text-base font-semibold text-emerald-300 tabular-nums">
                    {calc.potentialProfit > 0 ? `$${calc.potentialProfit.toFixed(2)}` : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#8B95A5]">R:R / ব্রেকইভেন</p>
                  <p className="mt-0.5 font-mono text-base font-semibold text-[#F0F3F6] tabular-nums">
                    {calc.rr > 0 ? `1:${calc.rr.toFixed(2)} (${calc.breakevenWinRate.toFixed(0)}%)` : '—'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Saved Chart Analysis Journal */}
      <section className="space-y-4 border-t border-[#222933] pt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#F0F3F6]">
              সংরক্ষিত বিশ্লেষণ ও জার্নাল
            </h2>
            <p className="mt-1 text-xs text-[#8B95A5] tabular-nums">
              মোট {stats.total} · লাভ {stats.wins} · লস {stats.losses}
              {stats.winRate !== null ? ` · উইন রেট ${stats.winRate}%` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 rounded-lg bg-[#10141A] p-1 border border-[#222933]">
              {(['ALL', 'BUY', 'SELL', 'WAIT'] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setFilterBias(b)}
                  className={`min-h-[34px] rounded-md px-2.5 text-xs font-medium ${
                    filterBias === b ? 'bg-[#202936] text-[#F0F3F6]' : 'text-[#8B95A5]'
                  }`}
                >
                  {b === 'ALL' ? 'সব' : b}
                </button>
              ))}
            </div>

            {savedAnalyses.length > 0 && (
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#26303D] bg-[#14191F] px-3 text-xs font-medium text-[#CBD5E1] hover:text-[#F0F3F6]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>CSV</span>
              </button>
            )}
          </div>
        </div>

        {filteredAnalyses.length === 0 ? (
          <div className="rounded-2xl border border-[#222933] bg-[#14191F] p-8 text-center text-sm text-[#8B95A5]">
            এখনো কোনো বিশ্লেষণ সংরক্ষিত নেই। চার্ট স্ক্যান করলে এখানে স্বয়ংক্রিয়ভাবে সেভ হবে।
          </div>
        ) : (
          <div className="divide-y divide-[#222933] overflow-hidden rounded-2xl border border-[#222933] bg-[#14191F]">
            {filteredAnalyses.map((entry) => {
              const biasColor =
                entry.result.bias === 'BUY'
                  ? 'text-emerald-400'
                  : entry.result.bias === 'SELL'
                    ? 'text-rose-400'
                    : 'text-amber-300';
              return (
                <div
                  key={entry.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <button
                    type="button"
                    onClick={() => onOpenAnalysis(entry)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    {entry.thumbnailDataUrl && (
                      <img
                        src={entry.thumbnailDataUrl}
                        alt={entry.result.pair}
                        referrerPolicy="no-referrer"
                        className="h-12 w-16 shrink-0 rounded-lg border border-[#26303D] object-cover"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-mono font-semibold text-[#F0F3F6]">
                          {entry.result.pair}
                        </span>
                        <span className="font-mono text-xs text-[#64748B]">
                          {entry.result.timeframe}
                        </span>
                        <span aria-hidden="true" className="text-[#475569]">·</span>
                        <span className={`font-semibold text-xs ${biasColor}`}>
                          {entry.result.bias}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[#8B95A5]">
                        Entry: {entry.result.entryZone} · R:R {entry.result.riskRewardRatio} ·{' '}
                        {new Date(entry.createdAt).toLocaleDateString('bn-BD')}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      aria-label="ট্রেড ফলাফল"
                      value={entry.outcome || 'OPEN'}
                      onChange={(e) =>
                        onUpdateOutcome(entry.id, e.target.value as SavedAnalysis['outcome'])
                      }
                      className="h-9 rounded-lg border border-[#26303D] bg-[#0D1116] px-2 text-xs text-[#CBD5E1] focus:border-emerald-500 focus:outline-none"
                    >
                      {Object.entries(OUTCOME_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => onOpenAnalysis(entry)}
                      aria-label="বিস্তারিত দেখুন"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#26303D] text-[#CBD5E1] hover:text-emerald-300"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteAnalysis(entry.id)}
                      aria-label="মুছে ফেলুন"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#26303D] text-[#94A3B8] hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
