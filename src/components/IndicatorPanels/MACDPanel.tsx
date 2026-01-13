import { useEffect, useRef } from 'react';
import {
  createChart,
  LineSeries,
  HistogramSeries,
  type IChartApi,
  type ISeriesApi,
  type LineData,
  type HistogramData,
  ColorType,
} from 'lightweight-charts';
import type { ThemeColors, MACDResult } from '../../types';
import styles from './IndicatorPanels.module.css';

interface LogicalRange {
  from: number;
  to: number;
}

interface MACDPanelProps {
  data: MACDResult[];
  theme: ThemeColors;
  height?: number;
  macdColor?: string;
  signalColor?: string;
  visibleLogicalRange?: LogicalRange | null;
}

export function MACDPanel({
  data,
  theme,
  height = 150,
  macdColor = '#2196F3',
  signalColor = '#FF9800',
  visibleLogicalRange,
}: MACDPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const macdSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const signalSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const histogramSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);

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

    // Histograma
    const histogramSeries = chart.addSeries(HistogramSeries, {
      priceLineVisible: false,
      lastValueVisible: false,
    });

    // Línea MACD
    const macdSeries = chart.addSeries(LineSeries, {
      color: macdColor,
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    // Línea de señal
    const signalSeries = chart.addSeries(LineSeries, {
      color: signalColor,
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    chartRef.current = chart;
    macdSeriesRef.current = macdSeries;
    signalSeriesRef.current = signalSeries;
    histogramSeriesRef.current = histogramSeries;

    const resizeObserver = new ResizeObserver((entries) => {
      const { width } = entries[0].contentRect;
      chart.applyOptions({ width });
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
    };
  }, [theme, height]);

  useEffect(() => {
    if (!data.length) return;

    if (macdSeriesRef.current) {
      macdSeriesRef.current.setData(
        data.map((d) => ({ time: d.time, value: d.macd })) as LineData[]
      );
    }

    if (signalSeriesRef.current) {
      signalSeriesRef.current.setData(
        data.map((d) => ({ time: d.time, value: d.signal })) as LineData[]
      );
    }

    if (histogramSeriesRef.current) {
      histogramSeriesRef.current.setData(
        data.map((d) => ({
          time: d.time,
          value: d.histogram,
          color: d.histogram >= 0 ? 'rgba(38, 166, 154, 0.7)' : 'rgba(239, 83, 80, 0.7)',
        })) as HistogramData[]
      );
    }
  }, [data]);

  useEffect(() => {
    if (macdSeriesRef.current) {
      macdSeriesRef.current.applyOptions({ color: macdColor });
    }
    if (signalSeriesRef.current) {
      signalSeriesRef.current.applyOptions({ color: signalColor });
    }
  }, [macdColor, signalColor]);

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
      <div className={styles.label}>MACD</div>
      <div ref={containerRef} className={styles.chart} />
    </div>
  );
}
