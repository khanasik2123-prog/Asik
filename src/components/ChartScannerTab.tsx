import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Camera,
  ChevronRight,
  ImagePlus,
  Loader2,
  Monitor,
  ScanLine,
  StopCircle,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import type {
  AnalysisDepth,
  ChartAnalysisResult,
  RiskCalcPrefill,
  SavedAnalysis,
  TradingStrategy,
} from '../types';
import {prepareImageFromFile, prepareImageFromVideo, type PreparedImage} from '../utils/image';
import {AnalysisResultView} from './AnalysisResultView';

interface ChartScannerTabProps {
  onAnalysisSaved: (entry: SavedAnalysis) => void;
  onSendToChat: (result: ChartAnalysisResult) => void;
  onSendToCalculator: (prefill: RiskCalcPrefill) => void;
  selectedAnalysis: SavedAnalysis | null;
  onClearSelected: () => void;
}

type InputMode = 'upload' | 'camera' | 'screen';

const STRATEGIES: Array<{id: TradingStrategy; label: string}> = [
  {id: 'all', label: 'সব মিলিয়ে'},
  {id: 'smc', label: 'SMC ও ICT'},
  {id: 'price_action', label: 'Price Action'},
  {id: 'scalping', label: 'স্ক্যাল্পিং'},
  {id: 'swing', label: 'সুইং'},
  {id: 'wyckoff', label: 'Wyckoff'},
];

export const ChartScannerTab: React.FC<ChartScannerTabProps> = ({
  onAnalysisSaved,
  onSendToChat,
  onSendToCalculator,
  selectedAnalysis,
  onClearSelected,
}) => {
  const {canScreenShare, isIOS} = usePWAInstall();

  const [mode, setMode] = useState<InputMode>('upload');
  const [strategy, setStrategy] = useState<TradingStrategy>('all');
  const [depth, setDepth] = useState<AnalysisDepth>('deep');
  const [pairHint, setPairHint] = useState('');
  const [timeframeHint, setTimeframeHint] = useState('');
  const [userNote, setUserNote] = useState('');

  const [images, setImages] = useState<PreparedImage[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ChartAnalysisResult | null>(null);
  const [resultThumb, setResultThumb] = useState<string | undefined>(undefined);

  // Live camera / screen stream refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const directCameraInputRef = useRef<HTMLInputElement | null>(null);

  const [streamActive, setStreamActive] = useState<'camera' | 'screen' | null>(null);
  const [autoScanSec, setAutoScanSec] = useState<0 | 15 | 30>(0);
  const [countdown, setCountdown] = useState<number>(0);

  // Load saved analysis when opened from Journal tab
  useEffect(() => {
    if (selectedAnalysis) {
      setResult(selectedAnalysis.result);
      setResultThumb(selectedAnalysis.thumbnailDataUrl);
      setError(null);
      onClearSelected();
    }
  }, [selectedAnalysis, onClearSelected]);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStreamActive(null);
    setAutoScanSec(0);
    setCountdown(0);
  }, []);

  useEffect(() => {
    return () => {
      stopStream();
    };
  }, [stopStream]);

  // Attach stream to video element after it mounts
  useEffect(() => {
    if (streamActive && streamRef.current && videoRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {
        // Ignore autoplay restriction; user gesture already triggered
      });
    }
  }, [streamActive]);

  const addFiles = useCallback(async (fileList: FileList | File[]) => {
    setError(null);
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (!files.length) {
      setError('অনুগ্রহ করে JPEG, PNG বা WEBP ফরম্যাটের চার্ট ছবি দিন।');
      return;
    }
    const availableSlots = 3 - images.length;
    if (availableSlots <= 0) {
      setError('একবারে সর্বোচ্চ ৩টি চার্ট (Multi-Timeframe) বিশ্লেষণ করা যাবে।');
      return;
    }
    const toProcess = files.slice(0, availableSlots);
    try {
      const prepared = await Promise.all(toProcess.map((f) => prepareImageFromFile(f)));
      setImages((prev) => [...prev, ...prepared].slice(0, 3));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ছবি প্রস্তুত করতে সমস্যা হয়েছে।');
    }
  }, [images.length]);

  // Support clipboard screenshot paste on desktop/iOS paste button
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) imageFiles.push(f);
        }
      }
      if (imageFiles.length > 0) {
        addFiles(imageFiles);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [addFiles]);

  const runAnalysis = useCallback(
    async (payloadImages: PreparedImage[], sourceMode: InputMode) => {
      if (payloadImages.length === 0 || isAnalyzing) return;
      setIsAnalyzing(true);
      setError(null);

      try {
        const resp = await fetch('/api/analyze-chart', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            images: payloadImages.map((img) => ({
              mimeType: img.mimeType,
              data: img.base64,
            })),
            strategy,
            depth,
            pairHint: pairHint.trim(),
            timeframeHint: timeframeHint.trim(),
            userNote: userNote.trim(),
            sourceMode,
          }),
        });

        const data = await resp.json();
        if (!resp.ok || !data?.analysis) {
          throw new Error(data?.error || 'বিশ্লেষণ পাওয়া যায়নি। আবার চেষ্টা করুন।');
        }

        const analysis = data.analysis as ChartAnalysisResult;
        const thumb = payloadImages[0]?.thumbnailUrl;
        setResult(analysis);
        setResultThumb(thumb);

        onAnalysisSaved({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          createdAt: new Date().toISOString(),
          strategy,
          sourceMode,
          userNote: userNote.trim() || undefined,
          thumbnailDataUrl: thumb,
          result: analysis,
          outcome: 'OPEN',
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'সার্ভারে যোগাযোগ করা যায়নি।');
      } finally {
        setIsAnalyzing(false);
      }
    },
    [depth, isAnalyzing, onAnalysisSaved, pairHint, strategy, timeframeHint, userNote]
  );

  const startCamera = async () => {
    setError(null);
    stopStream();
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      // Fallback straight to native iOS camera file picker
      directCameraInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: {ideal: 'environment'},
          width: {ideal: 1280},
          height: {ideal: 720},
        },
        audio: false,
      });
      streamRef.current = stream;
      setStreamActive('camera');
    } catch {
      setError('লাইভ ক্যামেরা চালু করা যায়নি। নিচে "ফোন ক্যামেরা দিয়ে ছবি তুলুন" বাটনটি ব্যবহার করুন।');
    }
  };

  const startScreenShare = async () => {
    setError(null);
    stopStream();
    if (!canScreenShare) {
      setError('iPhone X (iOS 16) Safari-তে অ্যাপল লাইভ স্ক্রিন শেয়ার সাপোর্ট করে না। স্ক্রিনশট আপলোড বা ক্যামেরা ব্যবহার করুন।');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {frameRate: {ideal: 10, max: 15}},
        audio: false,
      });
      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack) {
        videoTrack.addEventListener('ended', () => {
          stopStream();
        });
      }
      streamRef.current = stream;
      setStreamActive('screen');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        setError('স্ক্রিন শেয়ার বাতিল করা হয়েছে।');
      } else {
        setError('এই ব্রাউজারে স্ক্রিন শেয়ার চালু করা যায়নি। চার্টের স্ক্রিনশট আপলোড করুন।');
      }
    }
  };

  const captureAndAnalyze = useCallback(async () => {
    if (!videoRef.current || !streamActive) return;
    try {
      const frame = await prepareImageFromVideo(
        videoRef.current,
        streamActive === 'screen' ? 'স্ক্রিন শেয়ার ফ্রেম' : 'ক্যামেরা ফ্রেম'
      );
      setImages([frame]);
      await runAnalysis([frame], streamActive);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ফ্রেম ক্যাপচার করা যায়নি।');
    }
  }, [runAnalysis, streamActive]);

  // Optional auto-scan loop for live screen share
  useEffect(() => {
    if (streamActive !== 'screen' || autoScanSec === 0) {
      setCountdown(0);
      return;
    }
    setCountdown(autoScanSec);
    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          if (!isAnalyzing) {
            void captureAndAnalyze();
          }
          return autoScanSec;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [autoScanSec, captureAndAnalyze, isAnalyzing, streamActive]);

  const handleModeSwitch = (nextMode: InputMode) => {
    if (nextMode !== mode) {
      stopStream();
      setMode(nextMode);
      setError(null);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left Column: Capture & Configuration */}
      <div className="space-y-5 lg:col-span-5">
        {/* Heading */}
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F0F3F6] sm:text-[28px]">
            চার্ট স্ক্যান ও মার্কেট বিশ্লেষণ
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#94A3B8]">
            যেকোনো ট্রেডিং চার্টের স্ক্রিনশট দিন, ক্যামেরা দিয়ে দেখান, অথবা স্ক্রিন শেয়ার করে মুহূর্তেই Buy/Sell, Entry, SL ও TP জানুন।
          </p>
        </div>

        {/* Input Mode Segmented Switcher */}
        <div
          className="grid grid-cols-3 gap-1 rounded-xl border border-[#222933] bg-[#10141A] p-1"
          role="tablist"
          aria-label="চার্ট ইনপুট মোড"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'upload'}
            onClick={() => handleModeSwitch('upload')}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === 'upload'
                ? 'bg-[#1D2530] text-[#F0F3F6]'
                : 'text-[#8B95A5] hover:text-[#CBD5E1]'
            }`}
          >
            <ImagePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>ছবি আপলোড</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'camera'}
            onClick={() => handleModeSwitch('camera')}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === 'camera'
                ? 'bg-[#1D2530] text-[#F0F3F6]'
                : 'text-[#8B95A5] hover:text-[#CBD5E1]'
            }`}
          >
            <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>ক্যামেরা</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'screen'}
            onClick={() => handleModeSwitch('screen')}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === 'screen'
                ? 'bg-[#1D2530] text-[#F0F3F6]'
                : 'text-[#8B95A5] hover:text-[#CBD5E1]'
            }`}
          >
            <Monitor className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>স্ক্রিন শেয়ার</span>
          </button>
        </div>

        {/* Hidden native file inputs for iOS 16 Safari compatibility */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) void addFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={directCameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) void addFiles(e.target.files);
            e.target.value = '';
          }}
        />

        {/* Capture Surface */}
        {mode === 'upload' && (
          <div className="space-y-3">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files) void addFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
              }}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-5 py-8 text-center transition-colors ${
                isDragging
                  ? 'border-emerald-400 bg-emerald-500/[0.08]'
                  : 'border-[#2E3846] bg-[#14191F] hover:border-[#425064] hover:bg-[#171D25]'
              }`}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#1D2530] text-emerald-400">
                <Upload className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-3 text-sm font-semibold text-[#F0F3F6]">
                চার্ট স্ক্রিনশট আপলোড করুন ({images.length}/3)
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#8B95A5]">
                ফোনের গ্যালারি থেকে ১-৩টি টাইমফ্রেম (যেমন 4H + 15m) একসাথে দিতে পারবেন।
              </p>
            </div>

            {images.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5">
                {images.map((img, i) => (
                  <div
                    key={img.id}
                    className="relative overflow-hidden rounded-xl border border-[#26303D] bg-[#14191F]"
                  >
                    <img
                      src={img.previewUrl}
                      alt={`চার্ট ${i + 1}`}
                      className="h-24 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((item) => item.id !== img.id))}
                      aria-label="ছবি সরান"
                      className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-lg bg-black/75 text-white hover:bg-rose-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                    <span className="absolute bottom-1 left-1.5 font-mono text-[10px] font-semibold text-white/90 drop-shadow">
                      #{i + 1}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {mode === 'camera' && (
          <div className="rounded-2xl border border-[#222933] bg-[#14191F] p-4 space-y-3">
            {streamActive === 'camera' ? (
              <>
                <div className="relative overflow-hidden rounded-xl bg-black aspect-video">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => void captureAndAnalyze()}
                    className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-[#062117] hover:bg-emerald-400 disabled:opacity-60"
                  >
                    <ScanLine className="h-4 w-4" aria-hidden="true" />
                    <span>স্ক্যান করুন</span>
                  </button>
                  <button
                    type="button"
                    onClick={stopStream}
                    className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#2E3846] bg-[#1A212B] px-4 text-sm font-medium text-[#F0F3F6] hover:bg-[#232C39]"
                  >
                    <StopCircle className="h-4 w-4 text-rose-400" aria-hidden="true" />
                    <span>বন্ধ করুন</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-3 py-3 text-center">
                <p className="text-sm text-[#CBD5E1]">
                  ল্যাপটপ, মনিটর বা অন্য ফোনের চার্ট সরাসরি ক্যামেরা দিয়ে দেখিয়ে বিশ্লেষণ করুন।
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => void startCamera()}
                    className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-[#062117] hover:bg-emerald-400"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>লাইভ ক্যামেরা চালু</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => directCameraInputRef.current?.click()}
                    className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#2E3846] bg-[#1A212B] px-4 text-sm font-medium text-[#F0F3F6] hover:bg-[#232C39]"
                  >
                    <ImagePlus className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    <span>ছবি তুলুন (iOS)</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {mode === 'screen' && (
          <div className="rounded-2xl border border-[#222933] bg-[#14191F] p-4 space-y-3">
            {canScreenShare ? (
              streamActive === 'screen' ? (
                <>
                  <div className="relative overflow-hidden rounded-xl border border-[#26303D] bg-black aspect-video">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
                    <span>অটো-স্ক্যান ইন্টারভাল:</span>
                    <div className="flex items-center gap-1 rounded-lg bg-[#0D1116] p-1">
                      {([0, 15, 30] as const).map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setAutoScanSec(sec)}
                          className={`min-h-[32px] rounded-md px-2.5 font-mono text-xs font-medium ${
                            autoScanSec === sec
                              ? 'bg-[#202936] text-emerald-300'
                              : 'text-[#8B95A5] hover:text-[#E2E8F0]'
                          }`}
                        >
                          {sec === 0 ? 'বন্ধ' : `${sec}s`}
                        </button>
                      ))}
                    </div>
                  </div>
                  {countdown > 0 && (
                    <p className="text-xs font-mono text-emerald-300 tabular-nums">
                      পরবর্তী অটো-স্ক্যান: {countdown} সেকেন্ডে
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => void captureAndAnalyze()}
                      className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-[#062117] hover:bg-emerald-400 disabled:opacity-60"
                    >
                      <ScanLine className="h-4 w-4" aria-hidden="true" />
                      <span>এখনই স্ক্যান</span>
                    </button>
                    <button
                      type="button"
                      onClick={stopStream}
                      className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#2E3846] bg-[#1A212B] px-4 text-sm font-medium text-[#F0F3F6] hover:bg-[#232C39]"
                    >
                      <StopCircle className="h-4 w-4 text-rose-400" aria-hidden="true" />
                      <span>শেয়ার বন্ধ</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-3 py-3 text-center">
                  <p className="text-sm leading-relaxed text-[#CBD5E1]">
                    আপনার TradingView / MT4 / Binance স্ক্রিন সরাসরি শেয়ার করুন। বট স্ক্রিন দেখে তাৎক্ষণিক অ্যানালাইসিস করবে।
                  </p>
                  <button
                    type="button"
                    onClick={() => void startScreenShare()}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-[#062117] hover:bg-emerald-400"
                  >
                    <Monitor className="h-4 w-4" aria-hidden="true" />
                    <span>স্ক্রিন শেয়ার শুরু করুন</span>
                  </button>
                </div>
              )
            ) : (
              <div className="space-y-3 text-left">
                <h3 className="text-sm font-semibold text-[#F0F3F6]">
                  {isIOS ? 'iPhone X (iOS 16) স্ক্রিন শেয়ার নোট' : 'এই ব্রাউজারে স্ক্রিন শেয়ার বন্ধ আছে'}
                </h3>
                <p className="text-xs leading-relaxed text-[#94A3B8]">
                  অ্যাপলের iOS 16 সিস্টেম ব্রাউজারের ভেতর সরাসরি লাইভ স্ক্রিন শেয়ার করতে দেয় না। তবে আপনি নিচের ২টি দ্রুত উপায়ে একইভাবে ফোন দেখিয়ে অ্যানালাইসিস করাতে পারবেন:
                </p>
                <ol className="space-y-1.5 text-xs leading-relaxed text-[#CBD5E1] list-decimal pl-4">
                  <li>চার্ট খুলে <strong className="text-[#F0F3F6]">Side Button + Volume Up</strong> চেপে স্ক্রিনশট নিন ও নিচের বাটনে ট্যাপ করুন।</li>
                  <li>অন্য ফোন বা ল্যাপটপের চার্ট হলে সরাসরি ক্যামেরা স্ক্যান দিয়ে দেখান।</li>
                </ol>
                <div className="grid gap-2.5 pt-1 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('upload');
                      fileInputRef.current?.click();
                    }}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 text-xs font-semibold text-[#062117] hover:bg-emerald-400"
                  >
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    <span>স্ক্রিনশট দিন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('camera')}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#2E3846] bg-[#1A212B] px-3 text-xs font-medium text-[#F0F3F6] hover:bg-[#232C39]"
                  >
                    <Camera className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    <span>ক্যামেরা দিয়ে দেখান</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Strategy & Depth Options */}
        <div className="rounded-2xl border border-[#222933] bg-[#14191F] p-4 space-y-4">
          <div>
            <p className="mb-2 text-xs font-medium text-[#8B95A5]">ট্রেডিং কৌশল (Strategy Lens)</p>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {STRATEGIES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStrategy(s.id)}
                  className={`min-h-[38px] shrink-0 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                    strategy === s.id
                      ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                      : 'border-[#26303D] bg-[#0D1116] text-[#94A3B8] hover:text-[#E2E8F0]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-[#8B95A5]">বিশ্লেষণের গভীরতা</span>
            <div className="flex gap-1 rounded-lg bg-[#0D1116] p-1">
              <button
                type="button"
                onClick={() => setDepth('fast')}
                className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors ${
                  depth === 'fast' ? 'bg-[#202936] text-[#F0F3F6]' : 'text-[#8B95A5]'
                }`}
              >
                দ্রুত
              </button>
              <button
                type="button"
                onClick={() => setDepth('deep')}
                className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors ${
                  depth === 'deep' ? 'bg-[#202936] text-emerald-300' : 'text-[#8B95A5]'
                }`}
              >
                গভীর বিশ্লেষণ
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              value={pairHint}
              onChange={(e) => setPairHint(e.target.value)}
              placeholder="পেয়ার (ঐচ্ছিক: XAUUSD)"
              className="h-11 rounded-xl border border-[#26303D] bg-[#0D1116] px-3 text-[#F0F3F6] placeholder-[#5B6778] focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="text"
              value={timeframeHint}
              onChange={(e) => setTimeframeHint(e.target.value)}
              placeholder="টাইমফ্রেম (যেমন 15m)"
              className="h-11 rounded-xl border border-[#26303D] bg-[#0D1116] px-3 text-[#F0F3F6] placeholder-[#5B6778] focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <textarea
            value={userNote}
            onChange={(e) => setUserNote(e.target.value)}
            rows={2}
            placeholder="বিশেষ প্রশ্ন লিখুন (যেমন: এখানে কি বাই নিব নাকি ব্রেকআউটের অপেক্ষা করব?)"
            className="w-full rounded-xl border border-[#26303D] bg-[#0D1116] p-3 text-[#F0F3F6] placeholder-[#5B6778] focus:border-emerald-500 focus:outline-none"
          />

          <div className="flex gap-2.5">
            <button
              type="button"
              disabled={images.length === 0 || isAnalyzing}
              onClick={() => void runAnalysis(images, mode)}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-[#062117] transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-[#1F2933] disabled:text-[#64748B]"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>চার্ট পড়া হচ্ছে...</span>
                </>
              ) : (
                <>
                  <ScanLine className="h-4 w-4" aria-hidden="true" />
                  <span>বিশ্লেষণ শুরু করুন</span>
                </>
              )}
            </button>
            {images.length > 0 && !isAnalyzing && (
              <button
                type="button"
                onClick={() => setImages([])}
                aria-label="সব ছবি মুছুন"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#2A3340] bg-[#14191F] text-[#94A3B8] hover:text-rose-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/[0.08] px-4 py-3 text-sm leading-relaxed text-rose-200"
          >
            {error}
          </div>
        )}
      </div>

      {/* Right Column: Analysis Output or Clean Onboarding Canvas */}
      <div className="lg:col-span-7">
        {isAnalyzing ? (
          <div className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl border border-[#222933] bg-[#14191F] p-8 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-400" aria-hidden="true" />
            <h2 className="mt-4 text-base font-semibold text-[#F0F3F6]">
              মার্কেট স্ট্রাকচার ও লিকুইডিটি স্ক্যান চলছে
            </h2>
            <p className="mt-1.5 max-w-sm text-sm text-[#8B95A5]">
              ক্যান্ডেলস্টিক, BOS/CHoCH, Order Block, FVG এবং রিস্ক-রিওয়ার্ড অনুপাত যাচাই করা হচ্ছে...
            </p>
          </div>
        ) : result ? (
          <AnalysisResultView
            result={result}
            thumbnailUrl={resultThumb}
            onSendToChat={onSendToChat}
            onSendToCalculator={onSendToCalculator}
          />
        ) : (
          <div className="rounded-2xl border border-[#222933] bg-[#14191F] p-6 sm:p-8">
            <h2 className="text-lg font-semibold text-[#F0F3F6]">
              এক নজরে যা যা বিশ্লেষণ করে
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#94A3B8]">
              বাম পাশ থেকে যেকোনো ফরেক্স, গোল্ড, ক্রিপ্টো বা স্টক চার্টের ছবি দিন — বট স্বয়ংক্রিয়ভাবে নিচের রিপোর্টটি তৈরি করে দিবে।
            </p>
            <div className="mt-6 divide-y divide-[#202833]">
              {[
                {
                  title: 'স্পষ্ট দিকনির্দেশনা (BUY / SELL / WAIT)',
                  desc: 'কনফ্লুয়েন্স না থাকলে জোর করে ট্রেড না দিয়ে অপেক্ষা করতে বলবে।',
                },
                {
                  title: 'Entry, Stop Loss, TP1–TP3 ও R:R',
                  desc: 'প্রাইস অ্যাক্সিস পড়ে সঠিক জোন ও ইনভ্যালিডেশন শর্ত সাজিয়ে দিবে।',
                },
                {
                  title: 'SMC / ICT ও প্রাইস অ্যাকশন',
                  desc: 'Order Block, Fair Value Gap, Liquidity Sweep ও মার্কেট স্ট্রাকচার।',
                },
                {
                  title: 'মাল্টি-টাইমফ্রেম কনফ্লুয়েন্স',
                  desc: 'একসাথে ৩টি পর্যন্ত চার্ট (যেমন Daily + 1H + 15m) দিলে সমন্বিত বিশ্লেষণ।',
                },
                {
                  title: 'লাইভ নিউজ ও রিস্ক ক্যালকুলেটর',
                  desc: 'এক ট্যাপেই পজিশন সাইজ ক্যালকুলেটর ও বট চ্যাটে ফলাফল পাঠানোর সুবিধা।',
                },
              ].map((item) => (
                <div key={item.title} className="flex items-start justify-between gap-3 py-3.5">
                  <div>
                    <p className="text-sm font-semibold text-[#F0F3F6]">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#8B95A5]">{item.desc}</p>
                  </div>
                  <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-[#475569]" aria-hidden="true" />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
