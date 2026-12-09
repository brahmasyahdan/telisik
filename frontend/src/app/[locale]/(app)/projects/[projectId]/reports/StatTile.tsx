type Props = { label: string; value: string; detail?: string; testId?: string };

/** Angka utama laporan (KPI). */
export default function StatTile({ label, value, detail, testId }: Props) {
  return (
    <div className="rounded-medium border-1 border-divider p-4" data-testid={testId}>
      <p className="text-xs text-default-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      {detail && <p className="mt-0.5 text-xs text-default-500">{detail}</p>}
    </div>
  );
}
