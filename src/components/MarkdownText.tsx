import React from 'react';

interface MarkdownTextProps {
  text: string;
  className?: string;
}

function renderInline(line: string, keyPrefix: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-[#F0F3F6]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`${keyPrefix}-c-${idx}`}
          className="rounded bg-[#222A35] px-1.5 py-0.5 font-mono text-[13px] text-emerald-300 tabular-nums"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
    idx += 1;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return parts;
}

export const MarkdownText: React.FC<MarkdownTextProps> = ({text, className = ''}) => {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: React.ReactNode[] = [];
  let listType: 'ul' | 'ol' | null = null;

  const flushList = (keySuffix: string) => {
    if (!listItems.length || !listType) return;
    if (listType === 'ul') {
      elements.push(
        <ul key={`ul-${keySuffix}`} className="my-2 space-y-1.5 pl-4 list-disc marker:text-emerald-400">
          {listItems}
        </ul>
      );
    } else {
      elements.push(
        <ol key={`ol-${keySuffix}`} className="my-2 space-y-1.5 pl-4 list-decimal marker:text-emerald-400 marker:font-mono marker:text-xs">
          {listItems}
        </ol>
      );
    }
    listItems = [];
    listType = null;
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(String(index));
      return;
    }

    if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
      flushList(String(index));
      const clean = line.replace(/^#{1,3}\s+/, '');
      elements.push(
        <h4 key={`h-${index}`} className="mt-4 mb-1.5 text-[15px] font-semibold text-[#F0F3F6] leading-snug">
          {renderInline(clean, `h-${index}`)}
        </h4>
      );
      return;
    }

    if (/^[-*•]\s+/.test(line)) {
      if (listType === 'ol') flushList(`switch-${index}`);
      listType = 'ul';
      const content = line.replace(/^[-*•]\s+/, '');
      listItems.push(
        <li key={`li-${index}`} className="text-[15px] leading-relaxed text-[#CBD5E1]">
          {renderInline(content, `li-${index}`)}
        </li>
      );
      return;
    }

    if (/^\d+[.)]\s+/.test(line)) {
      if (listType === 'ul') flushList(`switch-${index}`);
      listType = 'ol';
      const content = line.replace(/^\d+[.)]\s+/, '');
      listItems.push(
        <li key={`oli-${index}`} className="text-[15px] leading-relaxed text-[#CBD5E1]">
          {renderInline(content, `oli-${index}`)}
        </li>
      );
      return;
    }

    flushList(String(index));
    elements.push(
      <p key={`p-${index}`} className="my-2 text-[15px] leading-relaxed text-[#CBD5E1]">
        {renderInline(line, `p-${index}`)}
      </p>
    );
  });

  flushList('end');

  return <div className={`space-y-0.5 break-words ${className}`}>{elements}</div>;
};
