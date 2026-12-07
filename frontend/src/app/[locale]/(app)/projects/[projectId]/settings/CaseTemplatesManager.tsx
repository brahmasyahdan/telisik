'use client';
import { useContext, useEffect, useState } from 'react';
import {
  addToast,
  Checkbox,
  CheckboxGroup,
  Chip,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Select,
  SelectItem,
  Switch,
  Textarea,
} from '@heroui/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import AsyncButton from '@/components/AsyncButton';
import DeleteConfirmDialog from '@/components/DeleteConfirmDialog';
import { TokenContext } from '@/utils/TokenProvider';
import { isApiError } from '@/lib/api/client';
import {
  createCaseTemplate,
  createCustomField,
  deleteCaseTemplate,
  deleteCustomField,
  fetchCaseTemplates,
  fetchCustomFields,
  updateCaseTemplate,
  updateCustomField,
} from '@/lib/api/templates';
import type { ApiCaseTemplate, ApiCustomField, CustomFieldTypeUid } from '@/types/api';
import type { TemplatesMessages } from '@/types/templates';
import { logError } from '@/utils/errorHandler';

type Props = {
  projectId: string;
  messages: TemplatesMessages;
};

const FIELD_TYPES: CustomFieldTypeUid[] = ['text', 'number', 'select', 'multi_select', 'date', 'checkbox'];

type FieldForm = { id?: number; label: string; type: CustomFieldTypeUid; options: string; is_required: boolean };
type TemplateForm = { id?: number; name: string; is_default: boolean; field_ids: string[] };

/** Pengelolaan custom field & template test case (Developer+). */
export default function CaseTemplatesManager({ projectId, messages }: Props) {
  const context = useContext(TokenContext);
  const isSignedIn = context.isSignedIn();
  const canEdit = context.isProjectDeveloper(Number(projectId));
  const [fields, setFields] = useState<ApiCustomField[]>([]);
  const [templates, setTemplates] = useState<ApiCaseTemplate[]>([]);
  const [fieldForm, setFieldForm] = useState<FieldForm | null>(null);
  const [templateForm, setTemplateForm] = useState<TemplateForm | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pendingDelete, setPendingDelete] = useState<{ kind: 'field' | 'template'; id: number } | null>(null);

  const typeLabel: Record<CustomFieldTypeUid, string> = {
    text: messages.typeText,
    number: messages.typeNumber,
    select: messages.typeSelect,
    multi_select: messages.typeMultiSelect,
    date: messages.typeDate,
    checkbox: messages.typeCheckbox,
  };

  const reload = async () => {
    const [f, t] = await Promise.all([fetchCustomFields(Number(projectId)), fetchCaseTemplates(Number(projectId))]);
    setFields(f);
    setTemplates(t);
  };

  useEffect(() => {
    if (!isSignedIn) return;
    reload().catch((error) => logError('Error fetching templates', error));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn, projectId]);

  const handleError = (error: unknown) => {
    logError('Error saving template settings', error);
    if (isApiError(error) && error.isValidation) {
      setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, v]) => [k.split('.')[0], v[0]])));
    } else {
      addToast({ title: 'Error', color: 'danger', description: String((error as Error).message) });
    }
  };

  const saveField = async () => {
    if (!fieldForm) return;
    const options = fieldForm.options
      .split('\n')
      .map((o) => o.trim())
      .filter(Boolean);
    const hasOptions = fieldForm.type === 'select' || fieldForm.type === 'multi_select';
    try {
      if (fieldForm.id) {
        await updateCustomField(fieldForm.id, {
          label: fieldForm.label,
          is_required: fieldForm.is_required,
          ...(hasOptions ? { options } : {}),
        });
      } else {
        await createCustomField(Number(projectId), {
          label: fieldForm.label,
          type: fieldForm.type,
          is_required: fieldForm.is_required,
          ...(hasOptions ? { options } : {}),
        });
      }
      setFieldForm(null);
      setErrors({});
      await reload();
      addToast({ title: messages.saved, color: 'success' });
    } catch (error) {
      handleError(error);
    }
  };

  const saveTemplate = async () => {
    if (!templateForm) return;
    // urutan field mengikuti urutan daftar custom field
    const fieldIds = fields.filter((f) => templateForm.field_ids.includes(String(f.id))).map((f) => f.id);
    const payload = { name: templateForm.name, is_default: templateForm.is_default, field_ids: fieldIds };
    try {
      if (templateForm.id) {
        await updateCaseTemplate(templateForm.id, payload);
      } else {
        await createCaseTemplate(Number(projectId), payload);
      }
      setTemplateForm(null);
      setErrors({});
      await reload();
      addToast({ title: messages.saved, color: 'success' });
    } catch (error) {
      handleError(error);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      if (pendingDelete.kind === 'field') {
        await deleteCustomField(pendingDelete.id);
      } else {
        await deleteCaseTemplate(pendingDelete.id);
      }
      await reload();
      addToast({ title: messages.deleted, color: 'success' });
    } catch (error) {
      handleError(error);
    } finally {
      setPendingDelete(null);
    }
  };

  return (
    <div className="space-y-8">
      <section>
        <div className="flex items-center justify-between mb-2">
          <h4 className="font-semibold">{messages.customFields}</h4>
          <AsyncButton
            size="sm"
            variant="bordered"
            startContent={<Plus size={16} />}
            isDisabled={!canEdit}
            onPress={() => {
              setErrors({});
              setFieldForm({ label: '', type: 'text', options: '', is_required: false });
            }}
          >
            {messages.addField}
          </AsyncButton>
        </div>
        {fields.length === 0 ? (
          <p className="text-sm text-neutral-500">{messages.noFields}</p>
        ) : (
          <ul className="divide-y divide-default-200">
            {fields.map((field) => (
              <li key={field.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium truncate">{field.label}</span>
                    {field.is_required && (
                      <Chip size="sm" color="warning" variant="flat">
                        {messages.required}
                      </Chip>
                    )}
                  </div>
                  <div className="text-xs text-neutral-500">
                    <code>{field.key}</code> · {typeLabel[field.type]}
                    {field.options.length > 0 && ` · ${field.options.join(', ')}`}
                  </div>
                </div>
                <div className="flex shrink-0">
                  <AsyncButton
                    isIconOnly
                    size="sm"
                    variant="light"
                    aria-label={messages.edit}
                    isDisabled={!canEdit}
                    onPress={() => {
                      setErrors({});
                      setFieldForm({
                        id: field.id,
                        label: field.label,
                        type: field.type,
                        options: field.options.join('\n'),
                        is_required: field.is_required,
                      });
                    }}
                  >
                    <Pencil size={16} />
                  </AsyncButton>
                  <AsyncButton
                    isIconOnly
                    size="sm"
                    variant="light"
                    color="danger"
                    aria-label={messages.delete}
                    isDisabled={!canEdit}
                    onPress={() => setPendingDelete({ kind: 'field', id: field.id })}
                  >
                    <Trash2 size={16} />
                  </AsyncButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between mb-2">
          <h4 className="font-semibold">{messages.caseTemplates}</h4>
          <AsyncButton
            size="sm"
            variant="bordered"
            startContent={<Plus size={16} />}
            isDisabled={!canEdit}
            onPress={() => {
              setErrors({});
              setTemplateForm({ name: '', is_default: templates.length === 0, field_ids: [] });
            }}
          >
            {messages.addTemplate}
          </AsyncButton>
        </div>
        {templates.length === 0 ? (
          <p className="text-sm text-neutral-500">{messages.noTemplates}</p>
        ) : (
          <ul className="divide-y divide-default-200">
            {templates.map((template) => (
              <li key={template.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium truncate">{template.name}</span>
                    {template.is_default && (
                      <Chip size="sm" color="primary" variant="flat">
                        {messages.default}
                      </Chip>
                    )}
                    <span className="text-xs text-neutral-500">
                      {template.cases_count ?? 0} {messages.casesCount}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {(template.fields ?? []).map((f) => (
                      <Chip key={f.id} size="sm" variant="bordered">
                        {f.label}
                      </Chip>
                    ))}
                  </div>
                </div>
                <div className="flex shrink-0">
                  <AsyncButton
                    isIconOnly
                    size="sm"
                    variant="light"
                    aria-label={messages.edit}
                    isDisabled={!canEdit}
                    onPress={() => {
                      setErrors({});
                      setTemplateForm({
                        id: template.id,
                        name: template.name,
                        is_default: template.is_default,
                        field_ids: (template.fields ?? []).map((f) => String(f.id)),
                      });
                    }}
                  >
                    <Pencil size={16} />
                  </AsyncButton>
                  <AsyncButton
                    isIconOnly
                    size="sm"
                    variant="light"
                    color="danger"
                    aria-label={messages.delete}
                    isDisabled={!canEdit}
                    onPress={() => setPendingDelete({ kind: 'template', id: template.id })}
                  >
                    <Trash2 size={16} />
                  </AsyncButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal isOpen={fieldForm !== null} onOpenChange={(open) => !open && setFieldForm(null)}>
        <ModalContent>
          {fieldForm && (
            <>
              <ModalHeader>{fieldForm.id ? messages.editField : messages.addField}</ModalHeader>
              <ModalBody>
                <Input
                  label={messages.label}
                  value={fieldForm.label}
                  isInvalid={Boolean(errors.label || errors.key)}
                  errorMessage={errors.label || errors.key}
                  onValueChange={(label) => setFieldForm({ ...fieldForm, label })}
                />
                <Select
                  label={messages.type}
                  isDisabled={Boolean(fieldForm.id)}
                  selectedKeys={[fieldForm.type]}
                  disallowEmptySelection
                  onSelectionChange={(keys) => {
                    const type = keys === 'all' ? undefined : (Array.from(keys)[0] as CustomFieldTypeUid);
                    if (type) setFieldForm({ ...fieldForm, type });
                  }}
                >
                  {FIELD_TYPES.map((type) => (
                    <SelectItem key={type}>{typeLabel[type]}</SelectItem>
                  ))}
                </Select>
                {(fieldForm.type === 'select' || fieldForm.type === 'multi_select') && (
                  <Textarea
                    label={messages.options}
                    description={messages.optionsHint}
                    value={fieldForm.options}
                    isInvalid={Boolean(errors.options)}
                    errorMessage={errors.options}
                    onValueChange={(options) => setFieldForm({ ...fieldForm, options })}
                  />
                )}
                <Switch
                  isSelected={fieldForm.is_required}
                  onValueChange={(is_required) => setFieldForm({ ...fieldForm, is_required })}
                >
                  {messages.required}
                </Switch>
              </ModalBody>
              <ModalFooter>
                <AsyncButton variant="light" onPress={() => setFieldForm(null)}>
                  {messages.cancel}
                </AsyncButton>
                <AsyncButton color="primary" onPress={saveField} isDisabled={!fieldForm.label.trim()}>
                  {messages.save}
                </AsyncButton>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      <Modal isOpen={templateForm !== null} onOpenChange={(open) => !open && setTemplateForm(null)}>
        <ModalContent>
          {templateForm && (
            <>
              <ModalHeader>{templateForm.id ? messages.editTemplate : messages.addTemplate}</ModalHeader>
              <ModalBody>
                <Input
                  label={messages.name}
                  value={templateForm.name}
                  isInvalid={Boolean(errors.name)}
                  errorMessage={errors.name}
                  onValueChange={(name) => setTemplateForm({ ...templateForm, name })}
                />
                <Switch
                  isSelected={templateForm.is_default}
                  onValueChange={(is_default) => setTemplateForm({ ...templateForm, is_default })}
                >
                  {messages.isDefault}
                </Switch>
                <CheckboxGroup
                  label={messages.fields}
                  value={templateForm.field_ids}
                  onValueChange={(field_ids) => setTemplateForm({ ...templateForm, field_ids })}
                >
                  {fields.map((field) => (
                    <Checkbox key={field.id} value={String(field.id)}>
                      {field.label} <span className="text-xs text-neutral-500">({typeLabel[field.type]})</span>
                    </Checkbox>
                  ))}
                </CheckboxGroup>
                {fields.length === 0 && <p className="text-sm text-neutral-500">{messages.noFields}</p>}
              </ModalBody>
              <ModalFooter>
                <AsyncButton variant="light" onPress={() => setTemplateForm(null)}>
                  {messages.cancel}
                </AsyncButton>
                <AsyncButton color="primary" onPress={saveTemplate} isDisabled={!templateForm.name.trim()}>
                  {messages.save}
                </AsyncButton>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      <DeleteConfirmDialog
        isOpen={pendingDelete !== null}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        closeText={messages.cancel}
        confirmText={pendingDelete?.kind === 'field' ? messages.confirmDeleteField : messages.confirmDeleteTemplate}
        deleteText={messages.delete}
      />
    </div>
  );
}
