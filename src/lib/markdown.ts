import MarkdownIt from 'markdown-it';
import { slugify } from './text';

// html:false escapes raw HTML; markdown-it itself rejects javascript:, vbscript:, file: and
// non-image data: links.
const md = new MarkdownIt({ html: false, linkify: true });

export interface Heading {
  id: string;
  text: string;
}

export function renderMarkdown(source: string) {
  const headings: Heading[] = [];
  const env = {};
  const tokens = md.parse(source, env);
  tokens.forEach((token, i) => {
    if (token.type !== 'heading_open' || token.tag !== 'h2') return;
    const text = tokens[i + 1]!.content;
    const id = `${slugify(text)}-${headings.length + 1}`;
    token.attrSet('id', id);
    headings.push({ id, text });
  });
  return { html: md.renderer.render(tokens, md.options, env), headings };
}
