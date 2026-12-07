'use client';
import { useState, useRef, useEffect, ReactNode, CSSProperties } from 'react';
import { ArrowLeft } from 'lucide-react';
import AsyncButton from '@/components/AsyncButton';
import { usePathname, useRouter } from '@/src/i18n/routing';
import { mobilePaneState } from '@/utils/mobilePane';

type Props = {
  leftPane: ReactNode;
  rightPane: ReactNode;
  minLeftWidth?: number;
  minRightWidth?: number;
  defaultLeftWidth?: number;
  /**
   * Layar < md: path yang cocok dengan pola ini dianggap "detail" — hanya panel kanan yang
   * tampil, dengan tombol kembali ke path tanpa bagian yang cocok.
   */
  mobileDetailPattern?: string;
  mobileBackLabel?: string;
  /** Layar < md tanpa detail: tampilkan kedua panel bertumpuk (default: hanya panel kiri). */
  mobileStackIdle?: boolean;
};

export default function ResizablePanes({
  leftPane,
  rightPane,
  minLeftWidth = 40,
  minRightWidth = 15,
  defaultLeftWidth = 70,
  mobileDetailPattern,
  mobileBackLabel,
  mobileStackIdle = false,
}: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const mobile = mobilePaneState(pathname, mobileDetailPattern, mobileStackIdle);
  const [leftWidth, setLeftWidth] = useState(defaultLeftWidth); // default 70%
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = () => {
    setIsDragging(true);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging || !containerRef.current) return;

      const containerRect = containerRef.current.getBoundingClientRect();
      const newLeftWidth = ((e.clientX - containerRect.left) / containerRect.width) * 100;

      // Clamp the width between min and max
      const maxLeftWidth = 100 - minRightWidth;
      const clampedWidth = Math.max(minLeftWidth, Math.min(maxLeftWidth, newLeftWidth));

      setLeftWidth(clampedWidth);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, minLeftWidth, minRightWidth]);

  // Lebar panel hanya berlaku di md+ (variabel CSS dipakai kelas md:*); di mobile panel penuh.
  const paneVars = {
    '--left-w': `${leftWidth}%`,
    '--left-min': `${minLeftWidth}%`,
    '--right-min': `${minRightWidth}%`,
  } as CSSProperties;

  return (
    <div
      ref={containerRef}
      className="flex h-full flex-col md:flex-row"
      style={{ ...paneVars, userSelect: isDragging ? 'none' : 'auto' }}
    >
      <div
        className={`${mobile.showLeft ? '' : 'hidden'} md:block overflow-auto border-b-1 md:border-b-0 md:border-r-1 dark:border-neutral-700 ${
          mobile.showRight ? 'max-h-72 md:max-h-none' : ''
        } md:w-[var(--left-w)] md:min-w-[var(--left-min)]`}
      >
        {leftPane}
      </div>

      <div
        className="hidden md:block w-1 cursor-col-resize hover:bg-primary/50 active:bg-primary transition-colors"
        role="separator"
        onMouseDown={handleMouseDown}
        style={{ flexShrink: 0 }}
      />

      <div
        className={`${mobile.showRight ? '' : 'hidden'} md:block min-w-0 flex-1 overflow-auto md:min-w-[var(--right-min)]`}
      >
        {mobile.backPath !== null && (
          <div className="md:hidden border-b-1 dark:border-neutral-700 px-2 py-1">
            <AsyncButton
              size="sm"
              variant="light"
              startContent={<ArrowLeft size={16} />}
              onPress={() => router.push(mobile.backPath ?? '/')}
            >
              {mobileBackLabel}
            </AsyncButton>
          </div>
        )}
        {rightPane}
      </div>
    </div>
  );
}
