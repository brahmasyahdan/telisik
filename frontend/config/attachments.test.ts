import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ATTACHMENT_EXTENSIONS, attachmentProblem, namePastedFile } from './attachments';

describe('attachments config', () => {
  it('matches the extensions the backend accepts', () => {
    const service = readFileSync(resolve(__dirname, '../../backend/app/Services/AttachmentService.php'), 'utf8');
    const block = service.match(/ALLOWED_EXTENSIONS = \[([\s\S]*?)\];/)?.[1] ?? '';
    const backend = Array.from(block.matchAll(/'([a-z0-9]+)'/g)).map((match) => match[1]);
    expect([...ATTACHMENT_EXTENSIONS].sort()).toEqual(backend.sort());
  });

  it('flags files that are too large or of an unsupported type', () => {
    expect(attachmentProblem({ name: 'rekaman.MP4', size: 20 * 1024 * 1024 })).toBeNull();
    expect(attachmentProblem({ name: 'rekaman.mp4', size: 51 * 1024 * 1024 })).toBe('too_large');
    expect(attachmentProblem({ name: 'setup.exe', size: 10 })).toBe('type_not_allowed');
    expect(attachmentProblem({ name: 'tanpa-ekstensi', size: 10 })).toBe('type_not_allowed');
  });

  it('gives pasted screenshots a unique dated name', () => {
    const pasted = new File(['x'], 'image.png', { type: 'image/png' });
    const named = namePastedFile(pasted, new Date(2026, 11, 7, 9, 5, 3));
    expect(named.name).toMatch(/^screenshot-20261207-090503-[a-z0-9]{1,4}\.png$/);
    const regular = new File(['x'], 'bukti.jpg', { type: 'image/jpeg' });
    expect(namePastedFile(regular)).toBe(regular);
  });
});
