import { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { testRunCaseStatus } from '@/config/selection';
import type { ApiRunProgress } from '@/types/api';
import type { TestRunCaseStatusMessages } from '@/types/status';
const Chart = dynamic(() => import('react-apexcharts'), { ssr: false });

type Props = {
  progress: ApiRunProgress | null;
  testRunCaseStatusMessages: TestRunCaseStatusMessages;
  theme: string | undefined;
};

export default function RunProgressDonut({ progress, testRunCaseStatusMessages, theme }: Props) {
  const { series, options } = useMemo(() => {
    const textColor = theme === 'light' ? 'black' : 'white';
    return {
      series: testRunCaseStatus.map((entry) => progress?.counts[entry.uid] ?? 0),
      options: {
        labels: testRunCaseStatus.map((entry) => testRunCaseStatusMessages[entry.uid]),
        colors: testRunCaseStatus.map((entry) => entry.chartColor),
        legend: { labels: { colors: testRunCaseStatus.map(() => textColor) } },
      },
    };
  }, [progress, testRunCaseStatusMessages, theme]);

  return <Chart options={options} series={series} type="donut" width={'100%'} height={'100%'} />;
}
