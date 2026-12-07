import { Tooltip, Avatar } from '@heroui/react';
import { ArrowDown, ArrowUp, Plus, Trash } from 'lucide-react';
import AsyncButton from '@/components/AsyncButton';
import RichTextEditor from '@/components/RichTextEditor';
import { CaseMessages, StepType } from '@/types/case';

type Props = {
  isDisabled: boolean;
  steps: StepType[];
  onChange: (steps: StepType[]) => void;
  messages: CaseMessages;
};

let uidCounter = 0;
export function newStep(action = '', expected = ''): StepType {
  uidCounter += 1;
  return { uid: `step-${Date.now()}-${uidCounter}`, action, expected };
}

/** Editor langkah test case. Urutan array = nomor langkah. */
export default function CaseStepsEditor({ isDisabled, steps, onChange, messages }: Props) {
  const update = (index: number, patch: Partial<StepType>) =>
    onChange(steps.map((step, i) => (i === index ? { ...step, ...patch } : step)));
  const insertAfter = (index: number) => onChange([...steps.slice(0, index + 1), newStep(), ...steps.slice(index + 1)]);
  const remove = (index: number) => onChange(steps.filter((_, i) => i !== index));
  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= steps.length) return;
    const next = [...steps];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <>
      {steps.map((step, index) => (
        <div key={step.uid} className="flex items-start my-2 gap-2">
          <Avatar className="mt-7 shrink-0" size="sm" name={String(index + 1)} />
          <div className="grow flex flex-col md:flex-row gap-2 min-w-0">
            <div className="md:w-1/2">
              <RichTextEditor
                label={messages.detailsOfTheStep}
                value={step.action}
                isDisabled={isDisabled}
                minHeightClass="min-h-16"
                onChange={(html) => update(index, { action: html })}
              />
            </div>
            <div className="md:w-1/2">
              <RichTextEditor
                label={messages.expectedResult}
                value={step.expected}
                isDisabled={isDisabled}
                minHeightClass="min-h-16"
                onChange={(html) => update(index, { expected: html })}
              />
            </div>
          </div>
          <div className="flex flex-col mt-6 shrink-0">
            <Tooltip content={messages.insertStep} placement="left">
              <AsyncButton
                isIconOnly
                isDisabled={isDisabled}
                size="sm"
                className="bg-transparent rounded-full"
                aria-label={messages.insertStep}
                onPress={() => insertAfter(index)}
              >
                <Plus size={16} />
              </AsyncButton>
            </Tooltip>
            <AsyncButton
              isIconOnly
              isDisabled={isDisabled || index === 0}
              size="sm"
              className="bg-transparent rounded-full"
              aria-label="move up"
              onPress={() => move(index, -1)}
            >
              <ArrowUp size={16} />
            </AsyncButton>
            <AsyncButton
              isIconOnly
              isDisabled={isDisabled || index === steps.length - 1}
              size="sm"
              className="bg-transparent rounded-full"
              aria-label="move down"
              onPress={() => move(index, 1)}
            >
              <ArrowDown size={16} />
            </AsyncButton>
            <Tooltip content={messages.deleteThisStep} placement="left">
              <AsyncButton
                isIconOnly
                size="sm"
                isDisabled={isDisabled}
                className="bg-transparent rounded-full"
                aria-label={messages.deleteThisStep}
                onPress={() => remove(index)}
              >
                <Trash size={16} />
              </AsyncButton>
            </Tooltip>
          </div>
        </div>
      ))}
    </>
  );
}
