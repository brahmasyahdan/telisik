'use client';
import { useState, ChangeEvent, DragEvent } from 'react';
import { Modal, ModalContent, ModalHeader, ModalBody, ModalFooter, Spinner, Alert } from '@heroui/react';
import { ArrowUpFromLine } from 'lucide-react';
import AsyncButton from '@/components/AsyncButton';
import { CasesMessages } from '@/types/case';
import { downloadCsvTemplate, importCasesCsv } from '@/lib/api/cases';
import { isApiError } from '@/lib/api/client';
import { logError } from '@/utils/errorHandler';

type Props = {
  isOpen: boolean;
  folderId: number;
  isDisabled: boolean;
  onImport: (imported: number) => void;
  onCancel: () => void;
  messages: CasesMessages;
};

export default function CaseImportDialog({ isOpen, folderId, isDisabled, onImport, onCancel, messages }: Props) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [importErrors, setImportErrors] = useState<string[]>([]);

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    if (event.dataTransfer) {
      const filesArray = Array.from(event.dataTransfer.files);
      handleFiles(filesArray);
    }
  };

  const handleInput = (event: ChangeEvent) => {
    if (event.target) {
      const input = event.target as HTMLInputElement;
      if (input.files) {
        handleFiles(Array.from(input.files));
      }
    }
  };

  const handleFiles = async (filesArray: File[]) => {
    setIsProcessing(true);

    setImportErrors([]);
    if (filesArray.length !== 1) {
      setIsProcessing(false);
      return;
    }
    try {
      const result = await importCasesCsv(folderId, filesArray[0]);
      onImport(result.imported);
    } catch (error: unknown) {
      logError('Error importing cases', error);
      if (isApiError(error) && error.body?.errors) {
        setImportErrors(Object.values(error.body.errors).flat());
      } else {
        setImportErrors([String((error as Error).message)]);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const onCloseDialog = () => {
    setImportErrors([]);
    onCancel();
  };

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={() => {
        onCloseDialog();
      }}
    >
      <ModalContent>
        <ModalHeader className="flex flex-col gap-1">{messages.importCases}</ModalHeader>
        <ModalBody>
          <div className="flex items-center justify-center w-full">
            <div className={`mt-1 text-neutral-500 dark:text-neutral-400 text-sm rounded`}>
              <div>{messages.importAvailable}</div>
              <button
                type="button"
                className="text-tiny underline"
                onClick={() => downloadCsvTemplate().catch((e) => logError('Error downloading template', e))}
              >
                {messages.downloadTemplate}
              </button>
            </div>
          </div>
          {importErrors.length > 0 && (
            <Alert
              color="danger"
              className="mt-1"
              title={messages.importErrors}
              description={
                <ul className="list-disc ps-4 max-h-40 overflow-y-auto">
                  {importErrors.map((message, i) => (
                    <li key={i}>{message}</li>
                  ))}
                </ul>
              }
            />
          )}
          <div
            className="flex items-center justify-center w-full mt-3"
            onDrop={(event) => {
              if (isDisabled) {
                return;
              }
              handleDrop(event);
            }}
            onDragOver={(event) => event.preventDefault()}
          >
            <label
              htmlFor="dropzone-file"
              className={`flex flex-col items-center justify-center w-full h-32 border-2 border-neutral-200 border-dashed rounded-lg  bg-neutral-50 dark:hover:bg-bray-800 dark:bg-neutral-700 hover:bg-neutral-100 dark:border-neutral-600 dark:hover:border-neutral-500 dark:hover:bg-neutral-600 ${isDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
            >
              <div className="flex flex-col items-center justify-center pt-5 pb-6">
                <ArrowUpFromLine />
                <p className="mb-2 text-sm text-neutral-500 dark:text-neutral-400">
                  <span className="font-semibold">{messages.clickToUpload}</span>
                  <span>{messages.orDragAndDrop}</span>
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">CSV · {messages.maxFileSize}: 5 MB</p>
              </div>
              <input
                id="dropzone-file"
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                disabled={isDisabled}
                onChange={(e) => handleInput(e)}
              />
            </label>
          </div>
        </ModalBody>
        <ModalFooter>
          {isProcessing ? (
            <Spinner />
          ) : (
            <>
              <AsyncButton variant="light" size="sm" onPress={onCloseDialog}>
                {messages.close}
              </AsyncButton>
            </>
          )}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
