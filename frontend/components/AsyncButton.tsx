'use client';
import { forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import { Button, type ButtonProps, type PressEvent } from '@heroui/react';

export type AsyncButtonProps = Omit<ButtonProps, 'onPress'> & {
  /** Bila mengembalikan Promise, tombol menampilkan spinner & nonaktif sampai selesai. */
  onPress?: (event: PressEvent) => unknown;
};

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return !!value && typeof (value as PromiseLike<unknown>).then === 'function';
}

/**
 * Button HeroUI dengan loading otomatis untuk aksi async (simpan, hapus, kirim, …) dan
 * mencegah klik ganda. Jangan dipakai sebagai anak DropdownTrigger/PopoverTrigger
 * (trigger HeroUI hanya mengenali Button asli).
 */
const AsyncButton = forwardRef<HTMLButtonElement, AsyncButtonProps>(function AsyncButton(
  { onPress, isLoading, isDisabled, ...props },
  ref
) {
  const [isPending, setIsPending] = useState(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const handlePress = useCallback(
    (event: PressEvent) => {
      const result = onPress?.(event);
      if (isPromiseLike(result)) {
        setIsPending(true);
        const done = () => {
          if (mounted.current) setIsPending(false);
        };
        result.then(done, done);
      }
    },
    [onPress]
  );

  return (
    <Button
      ref={ref}
      {...props}
      isLoading={isLoading || isPending}
      isDisabled={isDisabled || isPending}
      onPress={onPress ? handlePress : undefined}
    />
  );
});

export default AsyncButton;
