<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}">
<head>
<meta charset="utf-8">
<title>{{ $report->name }}</title>
<style>
    @page { margin: 28px 32px 40px; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 9.5px; color: #191919; }
    h1 { font-size: 17px; margin: 0 0 2px; }
    .muted { color: #666666; }
    .meta { margin: 0 0 14px; line-height: 1.5; }
    .meta td { padding: 0 12px 0 0; vertical-align: top; }
    .description { margin: 0 0 12px; }
    h2 { font-size: 11px; margin: 16px 0 6px; color: #191919; }
    table.data { width: 100%; border-collapse: collapse; }
    table.data th { text-align: left; font-weight: bold; color: #666666; border-bottom: 1px solid #c2c2c2; padding: 4px 6px; }
    table.data td { border-bottom: 1px solid #e7e7e7; padding: 4px 6px; }
    table.data .num { text-align: right; }
    table.bars { width: 100%; border-collapse: collapse; }
    table.bars td { padding: 2px 0; vertical-align: middle; }
    table.bars td.label { width: 32%; padding-right: 8px; }
    table.bars td.value { width: 12%; text-align: right; padding-left: 8px; }
    table.track { width: 100%; border-collapse: collapse; height: 10px; }
    table.track td { height: 10px; padding: 0; border-right: 1px solid #ffffff; }
    .legend span.swatch { display: inline-block; width: 8px; height: 8px; margin-right: 3px; }
    .legend span.item { margin-right: 12px; }
    .footer { position: fixed; bottom: -24px; left: 0; right: 0; font-size: 8px; color: #666666; }
</style>
</head>
<body>
    <div class="footer">Telisik · {{ $projectName }} · {{ $report->name }}</div>

    <h1>{{ $report->name }}</h1>
    <table class="meta muted">
        <tr><td>{{ __('telisik.reports.project') }}</td><td>{{ $projectName }}</td></tr>
        <tr><td>{{ __('telisik.reports.metric') }}</td><td>{{ $metricLabel }}</td></tr>
        <tr><td>{{ __('telisik.reports.range') }}</td><td>{{ $rangeLabel }}</td></tr>
        <tr><td>{{ __('telisik.reports.filters') }}</td><td>{{ implode(' · ', $filterLines) }}</td></tr>
        <tr><td>{{ __('telisik.reports.generated') }}</td><td>{{ $generatedAt }}@if ($viewerName) · {{ $viewerName }}@endif</td></tr>
    </table>
    @if ($report->description)
        <p class="description">{{ $report->description }}</p>
    @endif

    @if ($chart)
        <h2>{{ __('telisik.reports.chart') }}</h2>
        @if ($chart['legend'])
            <p class="legend muted">
                @foreach ($chart['legend'] as $item)
                    <span class="item"><span class="swatch" style="background: {{ $item['color'] }}"></span>{{ $item['label'] }}</span>
                @endforeach
            </p>
        @endif
        <table class="bars">
            @foreach ($chart['rows'] as $row)
                <tr>
                    <td class="label">{{ $row['label'] }}</td>
                    <td>
                        <table class="track"><tr>
                            @foreach ($row['segments'] as $segment)
                                <td style="width: {{ $segment['width'] }}%; background: {{ $segment['color'] }}"></td>
                            @endforeach
                            @if ($row['rest'] > 0)
                                <td style="width: {{ $row['rest'] }}%; background: #ffffff; border-right: 0"></td>
                            @endif
                        </tr></table>
                    </td>
                    <td class="value">{{ $row['total'] }}</td>
                </tr>
            @endforeach
        </table>
    @endif

    <h2>{{ __('telisik.reports.data') }}</h2>
    @if (count($rows) === 0)
        <p class="muted">{{ __('telisik.reports.no_data') }}</p>
    @else
        <table class="data">
            <thead>
                <tr>
                    @foreach ($columns as $column)
                        <th class="{{ $column['numeric'] ? 'num' : '' }}">{{ $column['label'] }}</th>
                    @endforeach
                </tr>
            </thead>
            <tbody>
                @foreach ($rows as $row)
                    <tr>
                        @foreach ($row as $index => $value)
                            <td class="{{ $columns[$index]['numeric'] ? 'num' : '' }}">{{ $value }}</td>
                        @endforeach
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif
</body>
</html>
