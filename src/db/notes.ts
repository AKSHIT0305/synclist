/**
 * Notes are plain text in the app and rich-text JSON on the server
 * (`{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"..."}]}]}`).
 */

export const NOTE_MAX_CHARS = 10_000;

type TextNode = { type: 'text'; text: string };
type Paragraph = { type: 'paragraph'; content?: TextNode[] };
export type NoteDoc = { type: 'doc'; content: Paragraph[] };

export function noteDocFromText(text: string): NoteDoc {
  const lines = text.slice(0, NOTE_MAX_CHARS).split('\n');
  return {
    type: 'doc',
    content: lines.map((line) =>
      line ? { type: 'paragraph', content: [{ type: 'text', text: line }] } : { type: 'paragraph' },
    ),
  };
}

export function noteTextFromDoc(doc: unknown): string {
  if (!doc || typeof doc !== 'object' || !Array.isArray((doc as NoteDoc).content)) return '';
  return (doc as NoteDoc).content
    .map((p) => (Array.isArray(p.content) ? p.content.map((n) => n.text ?? '').join('') : ''))
    .join('\n');
}
