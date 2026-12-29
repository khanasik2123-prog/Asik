export type AnalysisBias = 'BUY' | 'SELL' | 'WAIT';
export type ConvictionLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type AnalysisDepth = 'fast' | 'deep';
export type TradingStrategy =
  | 'all'
  | 'smc'
  | 'price_action'
  | 'scalping'
  | 'swing'
  | 'wyckoff';

export interface AnnotatedLevel {
  price: string;
  label: string;
  type: 'entry' | 'sl' | 'tp' | 'support' | 'resistance' | 'liquidity';
}

export interface ChartAnalysisResult {
  pair: string;
  timeframe: string;
  marketType: string;
  bias: AnalysisBias;
  biasLabelBn: string;
  conviction: ConvictionLevel;
  convictionLabelBn: string;
  trendSummaryBn: string;
  entryZone: string;
  stopLoss: string;
  takeProfit1: string;
  takeProfit2: string;
  takeProfit3: string;
  riskRewardRatio: string;
  invalidationRuleBn: string;
  marketStructureBn: string;
  smcAnalysisBn: string;
  indicatorsReadBn: string;
  candlestickPatternsBn: string;
  bullishFactorsBn: string[];
  bearishFactorsBn: string[];
  executionPlanBn: string[];
  riskWarningBn: string;
  chartReadQualityBn: string;
  annotatedLevels: AnnotatedLevel[];
}

export interface SavedAnalysis {
  id: string;
  createdAt: string;
  strategy: TradingStrategy;
  sourceMode: 'upload' | 'camera' | 'screen';
  userNote?: string;
  thumbnailDataUrl?: string;
  result: ChartAnalysisResult;
  outcome?: 'OPEN' | 'WIN' | 'LOSS' | 'BE';
}

export interface WebSource {
  url: string;
  title?: string;
}

export interface MarketIntelResponse {
  query: string;
  answer: string;
  sources: WebSource[];
  timestamp: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageDataUrl?: string;
  sources?: WebSource[];
  createdAt: string;
}

export interface RiskCalcPrefill {
  pair?: string;
  entry?: string;
  stopLoss?: string;
  takeProfit?: string;
}

export type AppTab = 'scan' | 'market' | 'chat' | 'tools';
