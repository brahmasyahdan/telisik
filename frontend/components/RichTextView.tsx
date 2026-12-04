import { cn } from '@heroui/react';

type Props = {
  /** HTML yang sudah disanitasi oleh server (symfony/html-sanitizer). */
  html: string | null | undefined;
  className?: string;
  emptyText?: string;
};

/** Tampilkan HTML rich text dari API. */
export default function RichTextView({ html, className, emptyText }: Props) {
  if (!html) {
    return emptyText ? <p className={cn('text-sm text-neutral-500', className)}>{emptyText}</p> : null;
  }
  // Aman: konten disanitasi di backend sebelum disimpan (lihat App\Support\RichText).
  return <div className={cn('telisik-prose', className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
