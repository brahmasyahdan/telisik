'use client';
import { useEffect, useState } from 'react';
import { Autocomplete, AutocompleteItem } from '@heroui/react';
import { fetchCase, fetchProjectCases } from '@/lib/api/cases';
import { logError } from '@/utils/errorHandler';
import type { BugLinkMessages } from '@/types/bugLink';

type CaseOption = { id: number; title: string; externalId: string | null; folderId: number };

type Props = {
  projectId: number;
  value: number | null;
  isDisabled?: boolean;
  messages: Pick<BugLinkMessages, 'testCase' | 'searchTestCase' | 'noCasesFound'>;
  onChange: (testCase: { id: number; folderId: number } | null) => void;
};

/** Pilih satu test case di project dengan pencarian judul / ID eksternal. */
export default function TestCasePicker({ projectId, value, isDisabled, messages, onChange }: Props) {
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<CaseOption[]>([]);
  const [selected, setSelected] = useState<CaseOption | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Nilai awal (mis. dari bug tersimpan) cukup dimuat sekali untuk menampilkan judulnya.
  useEffect(() => {
    if (value === null) {
      setSelected(null);
      return;
    }
    if (selected?.id === value) return;
    let active = true;
    fetchCase(value)
      .then((testCase) => {
        if (!active) return;
        const option = {
          id: testCase.id,
          title: testCase.title,
          externalId: testCase.external_id,
          folderId: testCase.folder_id,
        };
        setSelected(option);
        setQuery(option.title);
      })
      .catch((error: unknown) => logError('Error fetching test case', error));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useEffect(() => {
    if (isDisabled) return;
    let active = true;
    setIsLoading(true);
    const term = query.trim() === selected?.title ? '' : query.trim();
    const timer = setTimeout(() => {
      fetchProjectCases(projectId, { q: term || undefined, per_page: 20 })
        .then((res) => {
          if (!active) return;
          setOptions(
            res.data.map((testCase) => ({
              id: testCase.id,
              title: testCase.title,
              externalId: testCase.external_id,
              folderId: testCase.folder_id,
            }))
          );
        })
        .catch((error: unknown) => logError('Error searching test cases', error))
        .finally(() => active && setIsLoading(false));
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [projectId, query, selected, isDisabled]);

  // Pilihan saat ini selalu tersedia di daftar agar Autocomplete dapat menampilkannya.
  const items = selected && !options.some((option) => option.id === selected.id) ? [selected, ...options] : options;

  return (
    <Autocomplete
      size="sm"
      label={messages.testCase}
      placeholder={messages.searchTestCase}
      items={items}
      inputValue={query}
      onInputChange={setQuery}
      selectedKey={value === null ? null : String(value)}
      onSelectionChange={(key) => {
        const option = items.find((item) => String(item.id) === String(key)) ?? null;
        setSelected(option);
        if (option) setQuery(option.title);
        onChange(option ? { id: option.id, folderId: option.folderId } : null);
      }}
      isLoading={isLoading}
      isDisabled={isDisabled}
      listboxProps={{ emptyContent: messages.noCasesFound }}
    >
      {(item) => (
        <AutocompleteItem key={String(item.id)} textValue={item.title}>
          <span className="text-sm">
            {item.externalId && <span className="text-default-400 mr-1">{item.externalId}</span>}
            {item.title}
          </span>
        </AutocompleteItem>
      )}
    </Autocomplete>
  );
}
