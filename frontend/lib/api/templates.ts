import { api } from './client';
import type {
  ApiCaseTemplate,
  ApiCaseTemplateInput,
  ApiCustomField,
  ApiCustomFieldInput,
  ApiResource,
} from '@/types/api';

export async function fetchCustomFields(projectId: number) {
  const res = await api.get<ApiResource<ApiCustomField[]>>(`projects/${projectId}/custom-fields`);
  return res.data;
}

export async function createCustomField(projectId: number, payload: ApiCustomFieldInput) {
  const res = await api.post<ApiResource<ApiCustomField>>(`projects/${projectId}/custom-fields`, payload);
  return res.data;
}

export async function updateCustomField(fieldId: number, payload: ApiCustomFieldInput) {
  const res = await api.patch<ApiResource<ApiCustomField>>(`custom-fields/${fieldId}`, payload);
  return res.data;
}

export async function deleteCustomField(fieldId: number) {
  await api.delete<undefined>(`custom-fields/${fieldId}`);
}

export async function fetchCaseTemplates(projectId: number) {
  const res = await api.get<ApiResource<ApiCaseTemplate[]>>(`projects/${projectId}/case-templates`);
  return res.data;
}

export async function createCaseTemplate(projectId: number, payload: ApiCaseTemplateInput & { name: string }) {
  const res = await api.post<ApiResource<ApiCaseTemplate>>(`projects/${projectId}/case-templates`, payload);
  return res.data;
}

export async function updateCaseTemplate(templateId: number, payload: ApiCaseTemplateInput) {
  const res = await api.patch<ApiResource<ApiCaseTemplate>>(`case-templates/${templateId}`, payload);
  return res.data;
}

export async function deleteCaseTemplate(templateId: number) {
  await api.delete<undefined>(`case-templates/${templateId}`);
}
