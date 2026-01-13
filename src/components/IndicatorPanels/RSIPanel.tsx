import { useEffect, useRef } from 'react';
import {
  createChart,
  LineSeries,
  type IChartApi,
  type ISeriesApi,
  type LineData,
  ColorType,
} from 'lightweight-charts';
import type { ThemeColors, IndicatorResult } from '../../types';
import styles from './IndicatorPanels.module.css';

interface LogicalRange {
  from: number;
  to: number;
}

interface RSIPanelProps {
  data: IndicatorResult[];
  color?: string;
  theme: ThemeColors;
  height?: number;
  overbought?: number;
  oversold?: number;
  visibleLogicalRange?: LogicalRange | null;
}

export function RSIPanel({
  data,
  color = '#9C27B0',
  theme,
  height = 150,
  overbought = 70,
  oversold = 30,
  visibleLogicalRange,
}: RSIPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Line'> | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      height,
      layout: {
        background: { type: ColorType.Solid, color: theme.background },
        textColor: theme.text,
      },
      grid: {
        vertLines: { color: theme.grid },
        horzLines: { color: theme.grid },
      },
      rightPriceScale: {
        borderColor: theme.grid,
        scaleMargins: { top: 0.1, bottom: 0.1 },
      },
      timeScale: {
        visible: false,
      },
      crosshair: {
        horzLine: { visible: false },
        vertLine: { visible: false },
      },
    });

    // Líneas de referencia
    const overboughtLine = chart.addSeries(LineSeries, {
      color: 'rgba(239, 83, 80, 0.5)',
      lineWidth: 1,
      lineStyle: 2,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const oversoldLine = chart.addSeries(LineSeries, {
      color: 'rgba(38, 166, 154, 0.5)',
      lineWidth: 1,
      lineStyle: 2,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    // Serie RSI
    const rsiSeries = chart.addSeries(LineSeries, {
      color,
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: true,
    });

    chartRef.current = chart;
    seriesRef.current = rsiSeries;

    // Establecer líneas de referencia
    if (data.length > 0) {
      const times = data.map((d) => d.time);
      overboughtLine.setData(times.map((t) => ({ time: t, value: overbought })) as LineData[]);
      oversoldLine.setData(times.map((t) => ({ time: t, value: oversold })) as LineData[]);
    }

    const resizeObserver = new ResizeObserver((entries) => {
      const { width } = entries[0].contentRect;
      chart.applyOptions({ width });
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
    };
  }, [theme, height, overbought, oversold]);

  useEffect(() => {
    if (seriesRef.current && data.length > 0) {
      seriesRef.current.setData(data as LineData[]);
    }
  }, [data]);

  useEffect(() => {
    if (seriesRef.current) {
      seriesRef.current.applyOptions({ color });
    }
  }, [color]);

  // Sincronizar rango visible con el gráfico principal (usando logical range)
  useEffect(() => {
    if (chartRef.current && visibleLogicalRange) {
      chartRef.current.timeScale().setVisibleLogicalRange({
        from: visibleLogicalRange.from,
        to: visibleLogicalRange.to,
      });
    }
  }, [visibleLogicalRange]);

  return (
    <div className={styles.panel}>
      <div className={styles.label}>RSI</div>
      <div ref={containerRef} className={styles.chart} />
    </div>
  );
}
