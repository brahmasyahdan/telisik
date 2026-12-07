/**
 * Tampilan panel bertumpuk di layar kecil (< md) untuk ResizablePanes.
 *
 * - Path cocok `detailPattern` -> hanya panel kanan + tombol kembali ke path tanpa bagian itu.
 * - Selain itu -> panel kiri saja, atau keduanya bila `stackIdle`.
 */
export function mobilePaneState(
  pathname: string,
  detailPattern: string | undefined,
  stackIdle: boolean
): { showLeft: boolean; showRight: boolean; backPath: string | null } {
  if (!detailPattern) {
    return { showLeft: true, showRight: true, backPath: null };
  }
  const pattern = new RegExp(detailPattern);
  if (pattern.test(pathname)) {
    return { showLeft: false, showRight: true, backPath: pathname.replace(pattern, '') || '/' };
  }
  return { showLeft: true, showRight: stackIdle, backPath: null };
}
