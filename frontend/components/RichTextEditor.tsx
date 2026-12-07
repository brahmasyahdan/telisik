'use client';
import { useEffect } from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { Tooltip, cn } from '@heroui/react';
import { Bold, Italic, Strikethrough, Code, List, ListOrdered, Quote, Heading2, Undo, Redo } from 'lucide-react';
import AsyncButton from '@/components/AsyncButton';

type Props = {
  /** HTML awal (sudah disanitasi server). */
  value: string | null;
  onChange: (html: string) => void;
  label?: string;
  placeholder?: string;
  isDisabled?: boolean;
  /** Tinggi minimum area tulis (kelas Tailwind). */
  minHeightClass?: string;
  'aria-label'?: string;
};

const EMPTY = '<p></p>';

/** Rich text editor sederhana (Tiptap). Output berupa HTML; server melakukan sanitasi. */
export default function RichTextEditor({
  value,
  onChange,
  label,
  placeholder,
  isDisabled = false,
  minHeightClass = 'min-h-24',
  'aria-label': ariaLabel,
}: Props) {
  const editor = useEditor({
    immediatelyRender: false,
    editable: !isDisabled,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } },
      }),
      Placeholder.configure({ placeholder: placeholder ?? '' }),
    ],
    content: value || '',
    editorProps: {
      attributes: {
        class: cn('telisik-prose focus:outline-none px-3 py-2', minHeightClass),
        'aria-label': ariaLabel ?? label ?? '',
      },
    },
    onUpdate: ({ editor, transaction }) => {
      // Hanya perubahan isi dokumen (ketik, tempel, undo, ...) yang dilaporkan sebagai perubahan form.
      if (!transaction.docChanged) return;
      const html = editor.getHTML();
      onChange(html === EMPTY ? '' : html);
    },
  });

  // Sinkronkan bila nilai berubah dari luar (mis. setelah data dimuat)
  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    const next = value || '';
    if (next !== current && !(next === '' && current === EMPTY)) {
      editor.commands.setContent(next, { emitUpdate: false });
    }
  }, [editor, value]);

  useEffect(() => {
    // `setEditable` memancarkan event update secara default; tanpa `false` setiap editor yang baru
    // dibuat langsung menandai form "belum disimpan".
    if (editor && editor.isEditable !== !isDisabled) editor.setEditable(!isDisabled, false);
  }, [editor, isDisabled]);

  return (
    <div className="w-full">
      {label && <div className="text-small text-foreground-500 mb-1">{label}</div>}
      <div
        className={cn(
          'rounded-medium border-2 border-default-200 bg-default-50 transition-colors focus-within:border-primary',
          isDisabled && 'opacity-60'
        )}
      >
        {!isDisabled && editor && <Toolbar editor={editor} />}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const items = [
    { key: 'bold', icon: <Bold size={14} />, run: () => editor.chain().focus().toggleBold().run(), active: 'bold' },
    {
      key: 'italic',
      icon: <Italic size={14} />,
      run: () => editor.chain().focus().toggleItalic().run(),
      active: 'italic',
    },
    {
      key: 'strike',
      icon: <Strikethrough size={14} />,
      run: () => editor.chain().focus().toggleStrike().run(),
      active: 'strike',
    },
    { key: 'code', icon: <Code size={14} />, run: () => editor.chain().focus().toggleCode().run(), active: 'code' },
    {
      key: 'heading',
      icon: <Heading2 size={14} />,
      run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
      active: 'heading',
    },
    {
      key: 'bulletList',
      icon: <List size={14} />,
      run: () => editor.chain().focus().toggleBulletList().run(),
      active: 'bulletList',
    },
    {
      key: 'orderedList',
      icon: <ListOrdered size={14} />,
      run: () => editor.chain().focus().toggleOrderedList().run(),
      active: 'orderedList',
    },
    {
      key: 'blockquote',
      icon: <Quote size={14} />,
      run: () => editor.chain().focus().toggleBlockquote().run(),
      active: 'blockquote',
    },
    { key: 'undo', icon: <Undo size={14} />, run: () => editor.chain().focus().undo().run() },
    { key: 'redo', icon: <Redo size={14} />, run: () => editor.chain().focus().redo().run() },
  ];

  return (
    <div className="flex flex-wrap gap-0.5 border-b border-default-200 px-1 py-0.5">
      {items.map((item) => (
        <Tooltip key={item.key} content={item.key} delay={600}>
          <AsyncButton
            isIconOnly
            size="sm"
            variant={item.active && editor.isActive(item.active) ? 'flat' : 'light'}
            aria-label={item.key}
            onPress={item.run}
            className="h-7 w-7 min-w-7"
          >
            {item.icon}
          </AsyncButton>
        </Tooltip>
      ))}
    </div>
  );
}
