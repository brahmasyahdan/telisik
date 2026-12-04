'use client';
import { Checkbox, Input, Select, SelectItem } from '@heroui/react';
import type { ApiCustomField, CustomFieldValue } from '@/types/api';

type Props = {
  fields: ApiCustomField[];
  values: Record<string, CustomFieldValue>;
  onChange: (values: Record<string, CustomFieldValue>) => void;
  isDisabled?: boolean;
  /** Pesan error validasi per key (dari 422 `custom_values.<key>`). */
  errors?: Record<string, string>;
};

/** Form dinamis untuk custom field sesuai template test case. */
export default function CustomFieldsEditor({ fields, values, onChange, isDisabled = false, errors = {} }: Props) {
  const set = (key: string, value: CustomFieldValue) => onChange({ ...values, [key]: value });

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {fields.map((field) => {
        const value = values[field.key];
        const common = {
          size: 'sm' as const,
          variant: 'bordered' as const,
          label: field.label,
          isRequired: field.is_required,
          isDisabled,
          isInvalid: Boolean(errors[field.key]),
          errorMessage: errors[field.key],
        };

        switch (field.type) {
          case 'number':
            return (
              <Input
                key={field.id}
                {...common}
                type="number"
                value={value === null || value === undefined ? '' : String(value)}
                onValueChange={(v) => set(field.key, v === '' ? null : Number(v))}
              />
            );
          case 'date':
            return (
              <Input
                key={field.id}
                {...common}
                type="date"
                value={typeof value === 'string' ? value : ''}
                onValueChange={(v) => set(field.key, v || null)}
              />
            );
          case 'checkbox':
            return (
              <Checkbox
                key={field.id}
                isSelected={value === true}
                isDisabled={isDisabled}
                onValueChange={(checked) => set(field.key, checked)}
              >
                {field.label}
              </Checkbox>
            );
          case 'select':
          case 'multi_select': {
            const selected = Array.isArray(value) ? value : typeof value === 'string' ? [value] : [];
            return (
              <Select
                key={field.id}
                {...common}
                selectionMode={field.type === 'multi_select' ? 'multiple' : 'single'}
                selectedKeys={selected}
                onSelectionChange={(keys) => {
                  const list = keys === 'all' ? field.options : Array.from(keys).map(String);
                  set(field.key, field.type === 'multi_select' ? list : (list[0] ?? null));
                }}
              >
                {field.options.map((option) => (
                  <SelectItem key={option}>{option}</SelectItem>
                ))}
              </Select>
            );
          }
          default:
            return (
              <Input
                key={field.id}
                {...common}
                value={typeof value === 'string' ? value : value === null || value === undefined ? '' : String(value)}
                onValueChange={(v) => set(field.key, v)}
              />
            );
        }
      })}
    </div>
  );
}
