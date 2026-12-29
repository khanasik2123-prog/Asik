import React, {useEffect, useRef, useState} from 'react';
import {
  ExternalLink,
  Globe,
  ImagePlus,
  Loader2,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type {ChatMessage} from '../types';
import {prepareImageFromFile, type PreparedImage} from '../utils/image';
import {MarkdownText} from './MarkdownText';

interface TradingChatTabProps {
  messages: ChatMessage[];
  onMessagesChange: (messages: ChatMessage[]) => void;
  pendingPrompt: string | null;
  onConsumePendingPrompt: () => void;
}

const STARTER_PROMPTS = [
  'SMC Order Block এবং FVG সহজে উদাহরণসহ বোঝাও',
  '১০০ ডলার ব্যালেন্সে প্রতিদিন কীভাবে নিরাপদে রিস্ক ম্যানেজ করব?',
  'গোল্ড (XAUUSD) ট্রেডিংয়ের সেরা Killzone সেশন কোনটি?',
  'লস রিকভার করতে গিয়ে বারবার ওভারট্রেডিং হয় — সমাধান কী?',
];

export const TradingChatTab: React.FC<TradingChatTabProps> = ({
  messages,
  onMessagesChange,
  pendingPrompt,
  onConsumePendingPrompt,
}) => {
  const [input, setInput] = useState('');
  const [useSearch, setUseSearch] = useState(true);
  const [attachedImage, setAttachedImage] = useState<PreparedImage | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({behavior: 'smooth', block: 'end'});
  }, [messages.length, isSending]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if ((!text && !attachedImage) || isSending) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      text: text || 'এই চার্টটি বিশ্লেষণ করে সহজ বাংলায় ট্রেডিং প্ল্যান দাও।',
      imageDataUrl: attachedImage?.thumbnailUrl,
      createdAt: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    onMessagesChange(nextMessages);
    setInput('');
    const currentImage = attachedImage;
    setAttachedImage(null);
    setIsSending(true);

    try {
      const historyPayload = messages.slice(-8).map((m) => ({
        role: m.role,
        text: m.text,
      }));

      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          message: userMsg.text,
          useSearch,
          history: historyPayload,
          image: currentImage
            ? {
                mimeType: currentImage.mimeType,
                data: currentImage.base64,
              }
            : undefined,
        }),
      });

      const data = await resp.json();
      if (!resp.ok || !data?.reply) {
        throw new Error(data?.error || 'বট থেকে উত্তর পাওয়া যায়নি।');
      }

      const botMsg: ChatMessage = {
        id: `${Date.now()}-a`,
        role: 'assistant',
        text: data.reply,
        sources: Array.isArray(data.sources) ? data.sources : [],
        createdAt: new Date().toISOString(),
      };
      onMessagesChange([...nextMessages, botMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'সংযোগে সমস্যা হয়েছে।');
    } finally {
      setIsSending(false);
    }
  };

  useEffect(() => {
    if (pendingPrompt) {
      const p = pendingPrompt;
      onConsumePendingPrompt();
      void sendMessage(p);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);

  const handleAttachFile = async (file: File) => {
    try {
      setError(null);
      const prepared = await prepareImageFromFile(file);
      setAttachedImage(prepared);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ছবি যুক্ত করা যায়নি।');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F0F3F6] sm:text-[28px]">
            ট্রেডিং মেন্টর বট
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            SMC, ICT, রিস্ক ম্যানেজমেন্ট, সাইকোলজি বা চার্টের ছবি দিয়ে যেকোনো প্রশ্ন করুন।
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setUseSearch((v) => !v)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
              useSearch
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                : 'border-[#26303D] bg-[#14191F] text-[#94A3B8]'
            }`}
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{useSearch ? 'ওয়েব সার্চ চালু' : 'ওয়েব সার্চ বন্ধ'}</span>
          </button>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => onMessagesChange([])}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#26303D] bg-[#14191F] px-3 text-xs font-medium text-[#94A3B8] hover:text-rose-400 whitespace-nowrap"
              aria-label="চ্যাট মুছুন"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>মুছুন</span>
            </button>
          )}
        </div>
      </div>

      {/* Message Stream */}
      <div className="min-h-[360px] max-h-[60vh] overflow-y-auto rounded-2xl border border-[#222933] bg-[#10141A] p-4 space-y-4 sm:p-5">
        {messages.length === 0 ? (
          <div className="space-y-4 py-4">
            <p className="text-sm text-[#94A3B8]">
              নিচের যেকোনো প্রশ্ন দিয়ে শুরু করুন অথবা সরাসরি আপনার চার্টের ছবি পাঠিয়ে জিজ্ঞেস করুন:
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  className="min-h-[48px] rounded-xl border border-[#26303D] bg-[#14191F] px-4 py-3 text-left text-sm text-[#CBD5E1] transition-colors hover:border-emerald-500/50 hover:text-[#F0F3F6]"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-4 py-3 sm:max-w-[82%] ${
                    isUser
                      ? 'bg-[#1D2834] text-[#F0F3F6]'
                      : 'border border-[#222933] bg-[#14191F] text-[#CBD5E1]'
                  }`}
                >
                  {msg.imageDataUrl && (
                    <img
                      src={msg.imageDataUrl}
                      alt="সংযুক্ত চার্ট"
                      referrerPolicy="no-referrer"
                      className="mb-2.5 max-h-48 rounded-lg border border-[#2A3340] object-cover"
                    />
                  )}
                  {isUser ? (
                    <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{msg.text}</p>
                  ) : (
                    <MarkdownText text={msg.text} />
                  )}

                  {!isUser && msg.sources && msg.sources.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#222933] pt-2.5">
                      {msg.sources.map((src) => {
                        let host = src.url;
                        try {
                          host = new URL(src.url).hostname.replace(/^www\./, '');
                        } catch {
                          // fallback raw
                        }
                        return (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-[#26303D] bg-[#0D1116] px-2 py-1 text-[11px] text-sky-300 hover:text-sky-200"
                          >
                            <span className="truncate max-w-[160px]">{src.title || host}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        {isSending && (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 rounded-2xl border border-[#222933] bg-[#14191F] px-4 py-3 text-sm text-[#94A3B8]">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-400" aria-hidden="true" />
              <span>বিশ্লেষণ করে উত্তর লিখছে...</span>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/[0.08] px-4 py-2.5 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="rounded-2xl border border-[#26303D] bg-[#14191F] p-3 space-y-2.5"
      >
        {attachedImage && (
          <div className="flex items-center gap-3 rounded-xl border border-[#26303D] bg-[#0D1116] p-2">
            <img
              src={attachedImage.thumbnailUrl}
              alt="প্রিভিউ"
              className="h-12 w-16 rounded-lg object-cover"
            />
            <span className="flex-1 truncate text-xs text-[#CBD5E1]">চার্ট ছবি যুক্ত আছে</span>
            <button
              type="button"
              onClick={() => setAttachedImage(null)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] hover:text-rose-400"
              aria-label="ছবি বাদ দিন"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleAttachFile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#2A3340] bg-[#0D1116] text-[#CBD5E1] hover:border-emerald-500/50 hover:text-emerald-300"
            aria-label="চার্ট ছবি যুক্ত করুন"
          >
            <ImagePlus className="h-5 w-5" />
          </button>

          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendMessage();
              }
            }}
            rows={1}
            placeholder="প্রশ্ন লিখুন (যেমন: BTC এখন কোথায় সাপোর্ট নিতে পারে?)"
            className="max-h-28 min-h-[44px] flex-1 resize-none rounded-xl border border-[#26303D] bg-[#0D1116] px-3.5 py-2.5 text-[#F0F3F6] placeholder-[#5B6778] focus:border-emerald-500 focus:outline-none"
          />

          <button
            type="submit"
            disabled={(!input.trim() && !attachedImage) || isSending}
            aria-label="পাঠান"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-[#062117] transition-colors hover:bg-emerald-400 disabled:bg-[#1F2933] disabled:text-[#64748B]"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
};
