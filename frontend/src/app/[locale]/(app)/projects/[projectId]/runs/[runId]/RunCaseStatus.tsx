import { Circle, CircleCheck, CircleDashed, CircleX, CircleSlash2, OctagonAlert } from 'lucide-react';

type Props = {
  uid: string;
  size?: number;
};

export default function RunCaseStatus({ uid, size = 16 }: Props) {
  switch (uid) {
    case 'passed':
      return <CircleCheck size={size} color="#17c964" />;
    case 'failed':
      return <CircleX size={size} color="#f31260" />;
    case 'blocked':
      return <OctagonAlert size={size} color="#7c3aed" />;
    case 'retest':
      return <CircleDashed size={size} color="#f5a524" />;
    case 'skipped':
      return <CircleSlash2 size={size} color="#52525b" />;
    default:
      return <Circle size={size} color="#d4d4d8" />;
  }
}
