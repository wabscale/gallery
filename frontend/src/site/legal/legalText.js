// A small, safe markdown subset for legal pages: "## " and "### " headings,
// "- " bullets, blank-line separated paragraphs and **bold**. Text is only
// ever rendered as React children, never as HTML.

export const headingId = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const flush = (blocks, state) => {
  if (state.para.length) blocks.push({ type: 'p', text: state.para.join(' ') });
  state.para = [];
  state.list = null;
};

export const parseLegal = (text = '') => {
  const blocks = [];
  const state = { para: [], list: null };
  text.split(/\r?\n/).forEach((raw) => {
    const line = raw.trim();
    const heading = line.match(/^(#{2,3})\s+(.*)$/);
    const bullet = line.match(/^[-*]\s+(.*)$/);
    if (!line) {
      flush(blocks, state);
    } else if (heading) {
      flush(blocks, state);
      blocks.push({ type: heading[1].length === 2 ? 'h2' : 'h3', text: heading[2], id: headingId(heading[2]) });
    } else if (bullet) {
      if (state.para.length) flush(blocks, state);
      if (!state.list) {
        state.list = { type: 'ul', items: [] };
        blocks.push(state.list);
      }
      state.list.items.push(bullet[1]);
    } else {
      if (state.list) state.list = null;
      state.para.push(line);
    }
  });
  flush(blocks, state);
  return blocks;
};

const INLINE = /(\*\*[^*]+\*\*|https?:\/\/[^\s<>()]+[^\s<>().,;:!?]|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g;

// [{ kind: 'text' | 'bold' | 'url' | 'email', value }]
export const parseInline = (text) => text.split(INLINE).filter(Boolean).map((part) => {
  if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return { kind: 'bold', value: part.slice(2, -2) };
  if (/^https?:\/\//.test(part)) return { kind: 'url', value: part };
  if (/^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/.test(part)) return { kind: 'email', value: part };
  return { kind: 'text', value: part };
});
