import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
const MAX_IMAGES = 3;
const MAX_BASE64_LENGTH = 8 * 1024 * 1024; // ~6MB raw binary per image after client compression

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
});

const CHART_ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    pair: {type: 'string', description: 'Instrument/pair read from chart, e.g. XAUUSD, BTCUSDT, EURUSD, or অনির্ধারিত if unreadable'},
    timeframe: {type: 'string', description: 'Chart timeframe read from image, e.g. 5m, 15m, 1H, 4H, Daily, or অনির্ধারিত'},
    marketType: {type: 'string', description: 'Forex, Crypto, Gold/Commodity, Stock, Index, or Unknown'},
    bias: {type: 'string', enum: ['BUY', 'SELL', 'WAIT'], description: 'Primary directional setup based ONLY on visible chart evidence'},
    biasLabelBn: {type: 'string', description: 'Bengali label such as বাই / লং সেটআপ, সেল / শর্ট সেটআপ, or অপেক্ষা করুন (স্পষ্ট সেটআপ নেই)'},
    conviction: {type: 'string', enum: ['HIGH', 'MEDIUM', 'LOW']},
    convictionLabelBn: {type: 'string', description: 'Bengali conviction label such as উচ্চ নিশ্চয়তা, মাঝারি নিশ্চয়তা, or কম নিশ্চয়তা'},
    trendSummaryBn: {type: 'string', description: 'Clear 2-3 sentence Bengali summary of current market structure, momentum, and who is in control'},
    entryZone: {type: 'string', description: 'Exact price range if visible on axis, otherwise relative zone description in Bengali/numbers (never invent fake prices)'},
    stopLoss: {type: 'string', description: 'Logical structural invalidation stop loss price/zone'},
    takeProfit1: {type: 'string', description: 'First conservative target'},
    takeProfit2: {type: 'string', description: 'Second target / major liquidity pool'},
    takeProfit3: {type: 'string', description: 'Extended runner target'},
    riskRewardRatio: {type: 'string', description: 'Estimated R:R ratio e.g. 1:2.5 or N/A if WAIT'},
    invalidationRuleBn: {type: 'string', description: 'Exact condition that invalidates this setup in Bengali'},
    marketStructureBn: {type: 'string', description: 'Detailed HH/HL/LH/LL, BOS, CHoCH, trendline & S/R analysis in Bengali'},
    smcAnalysisBn: {type: 'string', description: 'Order Blocks, Fair Value Gaps (FVG), Liquidity Sweeps (BSL/SSL), Premium/Discount & ICT analysis in Bengali'},
    indicatorsReadBn: {type: 'string', description: 'Read visible indicators on screen (EMA, RSI, MACD, Bollinger, Volume, VWAP) or note clearly if no indicators are shown'},
    candlestickPatternsBn: {type: 'string', description: 'Key visible candlestick signals (Pin Bar, Engulfing, Doji, Morning/Evening Star, Liquidity Wick) in Bengali'},
    bullishFactorsBn: {type: 'array', items: {type: 'string'}, description: '3-5 concise bullish confluences in Bengali'},
    bearishFactorsBn: {type: 'array', items: {type: 'string'}, description: '3-5 concise bearish confluences in Bengali'},
    executionPlanBn: {type: 'array', items: {type: 'string'}, description: '3-5 numbered actionable step-by-step execution instructions in Bengali'},
    riskWarningBn: {type: 'string', description: 'Concise practical risk management warning in Bengali (never guarantee profits)'},
    chartReadQualityBn: {type: 'string', description: 'Honest note about image clarity, whether price axis & timeframe are legible, and what extra chart/timeframe would improve accuracy'},
    annotatedLevels: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          price: {type: 'string'},
          label: {type: 'string'},
          type: {type: 'string', enum: ['entry', 'sl', 'tp', 'support', 'resistance', 'liquidity']},
        },
        required: ['price', 'label', 'type'],
      },
      description: 'Key levels ordered from highest price to lowest price for visual price-ladder rendering',
    },
  },
  required: [
    'pair',
    'timeframe',
    'marketType',
    'bias',
    'biasLabelBn',
    'conviction',
    'convictionLabelBn',
    'trendSummaryBn',
    'entryZone',
    'stopLoss',
    'takeProfit1',
    'takeProfit2',
    'takeProfit3',
    'riskRewardRatio',
    'invalidationRuleBn',
    'marketStructureBn',
    'smcAnalysisBn',
    'indicatorsReadBn',
    'candlestickPatternsBn',
    'bullishFactorsBn',
    'bearishFactorsBn',
    'executionPlanBn',
    'riskWarningBn',
    'chartReadQualityBn',
    'annotatedLevels',
  ],
};

const STRATEGY_FOCUS: Record<string, string> = {
  all: 'Combine institutional SMC/ICT, Pure Price Action, Classical Chart Patterns, Volume & Indicator confluence, and Multi-Timeframe logic.',
  smc: 'Prioritize Smart Money Concepts (SMC) & ICT: BOS, CHoCH/MSS, Order Blocks (OB), Breaker Blocks, Fair Value Gaps (FVG), Buy-side/Sell-side Liquidity (BSL/SSL), Inducement (IDM), Premium vs Discount (OTE 0.618-0.786).',
  price_action: 'Prioritize pure Price Action: Swing highs/lows, horizontal S/R flips, trendline breaks, candlestick psychology, breakout vs fakeout retests.',
  scalping: 'Prioritize intraday Scalping execution: sharp momentum shifts, tight invalidation SL, quick partial TP1, session liquidity sweeps, spread/slippage caution.',
  swing: 'Prioritize Swing Trading: major higher-timeframe structural zones, wider breathing room SL, multi-day R:R targets, macro alignment.',
  wyckoff: 'Prioritize Wyckoff & Volume analysis: Accumulation/Distribution phases, Spring/UTAD, Effort vs Result, volume climaxes, and range boundaries.',
};

const MASTER_TRADING_SYSTEM_PROMPT = `You are ChartSense Pro — an elite, institutional-grade quantitative & discretionary trading analyst fluent in clear, practical Bengali (বাংলা) while preserving exact English trading terms (BTC/USDT, XAUUSD, BOS, CHoCH, OB, FVG, RSI, EMA, SL, TP, R:R, Long, Short).

Your mastery spans:
- Smart Money Concepts (SMC) & ICT (Order Blocks, Breaker Blocks, FVG/IFVG, BSL/SSL Liquidity Sweeps, OTE, Killzones, Silver Bullet, AMD Power of 3)
- Classical Price Action, Market Structure (HH/HL/LH/LL), Supply & Demand, Chart Patterns
- Wyckoff Accumulation/Distribution, Elliott Wave impulse/corrective structures, Harmonic context
- Quantitative indicators (EMA 9/21/50/200, RSI divergence, MACD, Bollinger Bands, VWAP, ATR volatility, Volume Profile)
- Risk Management (strict 1%-2% risk per trade, position sizing, asymmetric R:R, drawdown protection, breakeven rules)
- Trading Psychology & Discipline (FOMO prevention, revenge trading prevention, waiting for confirmation)

STRICT HONESTY & SAFETY RULES:
1. NEVER hallucinate prices that are NOT readable in the image. If the price axis is blurred, cropped, or missing, explicitly state that in chartReadQualityBn and describe zones structurally (e.g., "সাম্প্রতিক সুইং লো এর নিচে").
2. NEVER promise 100% accuracy or guaranteed profits. Always think probabilistically and prefer "WAIT" when price is stuck in choppy mid-range or conflicting signals exist.
3. If multiple chart images are uploaded, treat them as a Multi-Timeframe (MTF) top-down analysis (Higher Timeframe bias → Lower Timeframe entry trigger).
4. Write crisp, direct, easy-to-understand Bengali tailored for a trader reading on an iPhone X screen. Avoid robotic fluff.`;

function extractSources(steps: unknown): Array<{url: string; title?: string}> {
  const seen = new Set<string>();
  const sources: Array<{url: string; title?: string}> = [];
  if (!Array.isArray(steps)) return sources;
  for (const step of steps) {
    if (step && typeof step === 'object' && (step as {type?: string}).type === 'model_output') {
      const content = (step as {content?: unknown}).content;
      if (!Array.isArray(content)) continue;
      for (const block of content) {
        if (block && typeof block === 'object' && (block as {type?: string}).type === 'text') {
          const anns = (block as {annotations?: unknown}).annotations;
          if (!Array.isArray(anns)) continue;
          for (const ann of anns) {
            if (
              ann &&
              typeof ann === 'object' &&
              (ann as {type?: string}).type === 'url_citation' &&
              typeof (ann as {url?: unknown}).url === 'string'
            ) {
              const url = (ann as {url: string}).url;
              if (url.startsWith('http://') || url.startsWith('https://')) {
                if (!seen.has(url)) {
                  seen.add(url);
                  sources.push({
                    url,
                    title: typeof (ann as {title?: unknown}).title === 'string' ? (ann as {title: string}).title : undefined,
                  });
                }
              }
            }
          }
        }
      }
    }
  }
  return sources.slice(0, 8);
}

function mapGeminiError(err: unknown): {status: number; message: string} {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      message: 'API কী যাচাই করা যায়নি। Settings > Secrets প্যানেলে GEMINI_API_KEY চেক করুন।',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'রিকোয়েস্ট সীমা সাময়িকভাবে পূর্ণ হয়েছে। কয়েক সেকেন্ড পরে আবার চেষ্টা করুন।',
    };
  }
  if (msg.includes('NOT_FOUND') || msg.includes('404')) {
    return {
      status: 502,
      message: 'মডেল এন্ডপয়েন্ট পাওয়া যায়নি। দয়া করে আবার চেষ্টা করুন।',
    };
  }
  return {
    status: 500,
    message: 'বিশ্লেষণ করতে সমস্যা হয়েছে। ছবিটি পরিষ্কার কিনা এবং ইন্টারনেট চালু আছে কিনা দেখুন।',
  };
}

function parseImagePayload(raw: unknown): {mimeType: string; data: string} | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as {mimeType?: unknown; data?: unknown};
  const mimeType = typeof obj.mimeType === 'string' ? obj.mimeType.toLowerCase() : '';
  const data = typeof obj.data === 'string' ? obj.data.trim() : '';
  if (!ALLOWED_MIME_TYPES.has(mimeType)) return null;
  if (!data || data.length > MAX_BASE64_LENGTH) return null;
  return {mimeType, data};
}

function safeParseJsonObject(text: string | undefined): Record<string, unknown> | null {
  if (!text) return null;
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '25mb'}));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ok: true});
  });

  // Multimodal Chart Analysis (1 to 3 chart screenshots / camera frames / screen shares)
  app.post('/api/analyze-chart', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY সেট করা নেই। Settings > Secrets প্যানেল চেক করুন।',
        });
      }

      const body = req.body ?? {};
      const rawImages = Array.isArray(body.images) ? body.images : [];
      if (rawImages.length === 0) {
        return res.status(400).json({error: 'কমপক্ষে একটি চার্টের ছবি বা স্ক্রিনশট দিন।'});
      }
      if (rawImages.length > MAX_IMAGES) {
        return res.status(400).json({error: `একবারে সর্বোচ্চ ${MAX_IMAGES}টি চার্ট ছবি দেওয়া যাবে।`});
      }

      const parsedImages: Array<{mimeType: string; data: string}> = [];
      for (const item of rawImages) {
        const parsed = parseImagePayload(item);
        if (!parsed) {
          return res.status(400).json({error: 'ছবির ফরম্যাট বা সাইজ সঠিক নয় (JPEG/PNG/WEBP দিন)।'});
        }
        parsedImages.push(parsed);
      }

      const strategy = typeof body.strategy === 'string' && STRATEGY_FOCUS[body.strategy] ? body.strategy : 'all';
      const depth = body.depth === 'fast' ? 'fast' : 'deep';
      const pairHint = typeof body.pairHint === 'string' ? body.pairHint.slice(0, 40).trim() : '';
      const timeframeHint = typeof body.timeframeHint === 'string' ? body.timeframeHint.slice(0, 20).trim() : '';
      const userNote = typeof body.userNote === 'string' ? body.userNote.slice(0, 500).trim() : '';
      const sourceMode = typeof body.sourceMode === 'string' ? body.sourceMode : 'upload';

      const promptParts = [
        `Analyze the attached ${parsedImages.length} trading chart image(s) (captured via: ${sourceMode}).`,
        `Strategy Lens: ${STRATEGY_FOCUS[strategy]}`,
        pairHint ? `User Pair Hint: ${pairHint}` : '',
        timeframeHint ? `User Timeframe Hint: ${timeframeHint}` : '',
        userNote ? `Trader's Specific Question: ${userNote}` : '',
        parsedImages.length > 1
          ? 'Perform Multi-Timeframe (MTF) confluence analysis across all images before deciding BUY, SELL, or WAIT.'
          : 'Inspect price structure, candles, visible indicators, liquidity, S/R, and price axis carefully.',
        'If the image is NOT a trading chart or is too blurry to analyze safely, set bias to "WAIT", clearly explain in Bengali inside chartReadQualityBn & trendSummaryBn, and do not invent fake price levels.',
        'Respond ONLY with the requested JSON schema in Bengali (keeping ticker symbols & standard trading terms in English).',
      ]
        .filter(Boolean)
        .join('\n');

      const inputBlocks = [
        ...parsedImages.map((img) => ({
          type: 'image' as const,
          mime_type: img.mimeType,
          data: img.data,
        })),
        {
          type: 'text' as const,
          text: promptParts,
        },
      ];

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputBlocks,
        system_instruction: MASTER_TRADING_SYSTEM_PROMPT,
        generation_config: {
          thinking_level: depth === 'fast' ? 'low' : 'medium',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: CHART_ANALYSIS_SCHEMA,
        },
        store: false,
      });

      const parsed = safeParseJsonObject(interaction.output_text);
      if (!parsed) {
        return res.status(502).json({
          error: 'চার্টের বিশ্লেষণ সঠিক ফরম্যাটে পাওয়া যায়নি। আবার স্ক্যান করুন।',
        });
      }

      return res.json({analysis: parsed});
    } catch (err) {
      const mapped = mapGeminiError(err);
      console.error('analyze-chart error:', err instanceof Error ? err.message : err);
      return res.status(mapped.status).json({error: mapped.message});
    }
  });

  // Live Market Intel & Macro News via Google Search Grounding
  app.post('/api/market-intel', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY সেট করা নেই। Settings > Secrets প্যানেল চেক করুন।',
        });
      }

      const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 300) : '';
      if (!query) {
        return res.status(400).json({error: 'কোনো মার্কেট, পেয়ার বা নিউজ টপিক লিখুন।'});
      }

      const prompt = `Provide an up-to-date live market briefing in clear Bengali (বাংলা) for: "${query}".
Use Google Search to check the latest current price action, today's/this week's key news catalysts, macro drivers (USD/DXY, Fed, CPI, NFP, BTC dominance if relevant), major support & resistance zones mentioned by analysts, and overall bullish vs bearish sentiment.

Format cleanly with clear short sections:
1. **বর্তমান অবস্থা ও প্রাইস রেঞ্জ**
2. **মূল নিউজ ও ফান্ডামেন্টাল কারণ**
3. **গুরুত্বপূর্ণ সাপোর্ট ও রেজিস্ট্যান্স লেভেল**
4. **ট্রেডিং বায়াস ও সতর্কতা** (probability-based, never guaranteed profit).

Be strictly factual about timestamps and prices found via search.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: MASTER_TRADING_SYSTEM_PROMPT,
        tools: [{type: 'google_search'}],
        store: false,
      });

      const answer = interaction.output_text?.trim();
      if (!answer) {
        return res.status(502).json({error: 'লাইভ মার্কেট তথ্য পাওয়া যায়নি। আবার চেষ্টা করুন।'});
      }

      return res.json({
        query,
        answer,
        sources: extractSources(interaction.steps),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      console.error('market-intel error:', err instanceof Error ? err.message : err);
      return res.status(mapped.status).json({error: mapped.message});
    }
  });

  // Multi-turn Trading Mentor & Chart Follow-up Bot Chat
  app.post('/api/chat', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY সেট করা নেই। Settings > Secrets প্যানেল চেক করুন।',
        });
      }

      const body = req.body ?? {};
      const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';
      const useSearch = Boolean(body.useSearch);
      const image = body.image ? parseImagePayload(body.image) : null;
      const history = Array.isArray(body.history) ? body.history.slice(-10) : [];

      if (!message && !image) {
        return res.status(400).json({error: 'একটি প্রশ্ন লিখুন বা চার্ট ছবি যুক্ত করুন।'});
      }

      const inputSteps: Array<Record<string, unknown>> = [];

      for (const turn of history) {
        if (!turn || typeof turn !== 'object') continue;
        const role = (turn as {role?: unknown}).role;
        const text = typeof (turn as {text?: unknown}).text === 'string' ? (turn as {text: string}).text.slice(0, 2500) : '';
        if (!text) continue;
        if (role === 'user') {
          inputSteps.push({
            type: 'user_input',
            content: [{type: 'text', text}],
          });
        } else if (role === 'assistant') {
          inputSteps.push({
            type: 'model_output',
            content: [{type: 'text', text}],
          });
        }
      }

      const currentContent: Array<Record<string, unknown>> = [];
      if (image) {
        currentContent.push({
          type: 'image',
          mime_type: image.mimeType,
          data: image.data,
        });
      }
      currentContent.push({
        type: 'text',
        text: message || 'এই চার্টটি বিশ্লেষণ করে সহজ বাংলায় ট্রেডিং প্ল্যান বলো।',
      });
      inputSteps.push({
        type: 'user_input',
        content: currentContent,
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputSteps as Parameters<typeof ai.interactions.create>[0]['input'],
        system_instruction: `${MASTER_TRADING_SYSTEM_PROMPT}\nKeep replies structured, scannable on mobile (short paragraphs, clear bullet points), and deeply actionable in Bengali. When explaining setups, always specify confirmation criteria, SL placement logic, and position sizing discipline.`,
        ...(useSearch ? {tools: [{type: 'google_search' as const}]} : {}),
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        return res.status(502).json({error: 'বট থেকে কোনো উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।'});
      }

      return res.json({
        reply,
        sources: useSearch ? extractSources(interaction.steps) : [],
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      console.error('chat error:', err instanceof Error ? err.message : err);
      return res.status(mapped.status).json({error: mapped.message});
    }
  });

  // Mount Vite middleware in dev, static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (req, res) => {
        if (req.path.startsWith('/api/')) {
          return res.status(404).json({error: 'API route not found'});
        }
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ChartSense Pro server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
