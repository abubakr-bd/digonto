import React from 'react';

/**
 * Small, dependency-free markdown renderer for AI answers and docs.
 * Supports headings, bold, italic, inline code, links, ordered/unordered lists,
 * blockquotes and horizontal rules. No raw HTML is ever injected.
 */

function inline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*|_[^_\n]+_|`[^`]+`|\[[^\]]+\]\((?:https?:\/\/|\/)[^)\s]+\))/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let i = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    const key = `${keyPrefix}-i${i++}`;
    if (token.startsWith('**') || token.startsWith('__')) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('`')) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith('[')) {
      const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token);
      if (m) {
        nodes.push(
          <a key={key} href={m[2]} target={m[2].startsWith('http') ? '_blank' : undefined} rel="noreferrer noopener">
            {m[1]}
          </a>,
        );
      } else nodes.push(token);
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    }
    last = match.index + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function Markdown({ text, className }: { text: string; className?: string }) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let quote: string[] = [];
  let key = 0;

  const flushList = () => {
    if (!list) return;
    const Tag = list.ordered ? 'ol' : 'ul';
    blocks.push(
      React.createElement(
        Tag,
        { key: `l${key++}` },
        list.items.map((item, idx) => <li key={idx}>{inline(item, `li${key}-${idx}`)}</li>),
      ),
    );
    list = null;
  };
  const flushQuote = () => {
    if (!quote.length) return;
    blocks.push(<blockquote key={`q${key++}`}>{inline(quote.join(' '), `q${key}`)}</blockquote>);
    quote = [];
  };

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) {
      flushList();
      flushQuote();
      continue;
    }
    const ul = /^[-*+]\s+(.*)$/.exec(line.trim());
    const ol = /^\d+[.)]\s+(.*)$/.exec(line.trim());
    if (ul) {
      flushQuote();
      if (list && list.ordered) flushList();
      if (!list) list = { ordered: false, items: [] };
      list.items.push(ul[1]);
      continue;
    }
    if (ol) {
      flushQuote();
      if (list && !list.ordered) flushList();
      if (!list) list = { ordered: true, items: [] };
      list.items.push(ol[1]);
      continue;
    }
    if (line.startsWith('> ')) {
      flushList();
      quote.push(line.slice(2));
      continue;
    }
    flushList();
    flushQuote();
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      const level = h[1].length;
      const Tag = (`h${Math.min(4, level + 1)}`) as keyof JSX.IntrinsicElements;
      blocks.push(React.createElement(Tag, { key: `h${key++}` }, inline(h[2], `h${key}`)));
      continue;
    }
    if (/^---+$/.test(line.trim())) {
      blocks.push(<hr key={`hr${key++}`} className="my-4 border-line/60" />);
      continue;
    }
    blocks.push(<p key={`p${key++}`}>{inline(line, `p${key}`)}</p>);
  }
  flushList();
  flushQuote();

  return <div className={className ?? 'prose-digonto'}>{blocks}</div>;
}
