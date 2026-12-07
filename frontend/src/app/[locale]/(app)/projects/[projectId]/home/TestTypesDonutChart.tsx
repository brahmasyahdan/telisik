import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { testTypes } from '@/config/selection';
import { TestTypeMessages } from '@/types/testType';
import { ChartDataType } from '@/types/chart';
const Chart = dynamic(() => import('react-apexcharts'), { ssr: false });

type Props = {
  typesCounts: Record<string, number>;
  testTypeMessages: TestTypeMessages;
  theme: string | undefined;
};

export default function TestTypesDonutChart({ typesCounts, testTypeMessages, theme }: Props) {
  const [chartData, setChartData] = useState<ChartDataType>({
    series: [],
    options: {
      labels: [],
      colors: [],
    },
  });

  useEffect(() => {
    const updateChartDate = () => {
      if (typesCounts) {
        const series = testTypes.map((entry) => typesCounts[entry.uid] ?? 0);

        const labels = testTypes.map((entry) => testTypeMessages[entry.uid]);
        const colors = testTypes.map((entry) => entry.chartColor);
        const legend = {
          labels: {
            colors: testTypes.map(() => {
              if (theme === 'light') {
                return 'black';
              } else {
                return 'white';
              }
            }),
          },
        };

        setChartData({
          series,
          options: { labels, colors, legend },
        });
      }
    };

    updateChartDate();
  }, [typesCounts, theme, testTypeMessages]);

  return <Chart options={chartData.options} series={chartData.series} type="donut" width={'100%'} height={'100%'} />;
}
