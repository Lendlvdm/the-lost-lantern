/** Just enough Markdown for the user manual: headings, paragraphs, lists, bold, italics, code and links. */
import { esc } from './dom';

// Same ids as GitHub's heading links (apostrophes dropped), so links work in the repo and in the app.
const slug = (s: string) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function inline(s: string) {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(((?:https?:\/\/|#)[^)\s]+)\)/g, '<a href="$2">$1</a>')
    // A link to another file in docs/ (it works on GitHub) has no page in the app: keep its words, drop the link.
    .replace(/\[([^\]]+)\]\([\w-]+\.md(?:#[^)\s]*)?\)/g, '$1');
}

export function markdown(src: string): { html: string; toc: { id: string; text: string }[] } {
  const out: string[] = [], toc: { id: string; text: string }[] = [];
  let list: 'ul' | 'ol' | null = null, para: string[] = [];
  const flush = () => {
    if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; }
    if (list) { out.push(`</${list}>`); list = null; }
  };
  for (const line of src.replace(/\r\n?/g, '\n').split('\n')) {
    const h = line.match(/^(#{1,4})\s+(.*)$/), li = line.match(/^\s*(?:([-*])|\d+\.)\s+(.*)$/);
    if (h) {
      flush();
      const n = h[1].length, text = inline(h[2]), id = slug(h[2]);
      if (n === 2) toc.push({ id, text });
      out.push(`<h${n} id="${id}">${text}</h${n}>`);
    } else if (li) {
      if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; }
      const kind = li[1] ? 'ul' : 'ol';
      if (list !== kind) { if (list) out.push(`</${list}>`); out.push(`<${kind}>`); list = kind; }
      out.push(`<li>${inline(li[2])}</li>`);
    } else if (!line.trim()) flush();
    else { if (list) { out.push(`</${list}>`); list = null; } para.push(line.trim()); }
  }
  flush();
  return { html: out.join('\n'), toc };
}
