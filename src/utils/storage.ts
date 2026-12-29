import type {ChatMessage, SavedAnalysis} from '../types';

const HISTORY_KEY = 'chartsense_saved_analyses_v1';
const CHAT_KEY = 'chartsense_chat_history_v1';
const CALC_KEY = 'chartsense_calc_prefs_v1';
const MAX_SAVED_ANALYSES = 25;
const MAX_CHAT_MESSAGES = 40;

export function loadSavedAnalyses(): SavedAnalysis[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAnalyses(items: SavedAnalysis[]): void {
  try {
    const trimmed = items.slice(0, MAX_SAVED_ANALYSES);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
  } catch {
    // If quota is exceeded due to thumbnails, drop older thumbnails and retry
    try {
      const lighter = items.slice(0, 15).map((item, idx) =>
        idx > 4 ? {...item, thumbnailDataUrl: undefined} : item
      );
      localStorage.setItem(HISTORY_KEY, JSON.stringify(lighter));
    } catch {
      // Ignore storage error gracefully
    }
  }
}

export function loadChatMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveChatMessages(messages: ChatMessage[]): void {
  try {
    const trimmed = messages.slice(-MAX_CHAT_MESSAGES).map((m, idx, arr) =>
      // Keep attached preview images only on the last 4 messages to stay well within iOS Safari storage limit
      idx < arr.length - 4 ? {...m, imageDataUrl: undefined} : m
    );
    localStorage.setItem(CHAT_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage error gracefully
  }
}

export interface CalcPrefs {
  market: 'forex' | 'gold' | 'crypto' | 'index';
  balance: string;
  riskPct: string;
}

export function loadCalcPrefs(): CalcPrefs {
  try {
    const raw = localStorage.getItem(CALC_KEY);
    if (!raw) return {market: 'gold', balance: '500', riskPct: '1'};
    const parsed = JSON.parse(raw);
    return {
      market: ['forex', 'gold', 'crypto', 'index'].includes(parsed?.market) ? parsed.market : 'gold',
      balance: typeof parsed?.balance === 'string' ? parsed.balance : '500',
      riskPct: typeof parsed?.riskPct === 'string' ? parsed.riskPct : '1',
    };
  } catch {
    return {market: 'gold', balance: '500', riskPct: '1'};
  }
}

export function saveCalcPrefs(prefs: CalcPrefs): void {
  try {
    localStorage.setItem(CALC_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage error gracefully
  }
}

export function extractFirstNumeric(raw: string | undefined): string {
  if (!raw) return '';
  const cleaned = raw.replace(/,/g, '');
  const match = cleaned.match(/\d+(?:\.\d+)?/);
  return match ? match[0] : '';
}
