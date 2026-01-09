import { useEffect, useRef, useCallback, useState } from 'react';
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  type IChartApi,
  type ISeriesApi,
  type CandlestickData,
  type HistogramData,
  type LineData,
  type Time,
  type IPriceLine,
  type SeriesMarker,
  ColorType,
  CrosshairMode,
} from 'lightweight-charts';
import type { ThemeColors, CandleData, VolumeData, TimeSeriesData } from '../../types';

export type MarkerShape = 'circle' | 'square' | 'arrowUp' | 'arrowDown';
export type MarkerPosition = 'aboveBar' | 'belowBar' | 'inBar';

export interface ChartMarker {
  time: Time;
  position: MarkerPosition;
  shape: MarkerShape;
  color: string;
  text?: string;
  size?: number;
}

type CandlestickSeriesApi = ISeriesApi<'Candlestick'>;
type HistogramSeriesApi = ISeriesApi<'Histogram'>;
type LineSeriesApi = ISeriesApi<'Line'>;

export interface OHLCVCrosshairData {
  time: Time;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
  price: number; // Precio exacto en la posición del mouse
}

interface ChartState {
  chart: IChartApi | null;
  candlestickSeries: CandlestickSeriesApi | null;
  volumeSeries: HistogramSeriesApi | null;
  lineSeries: Map<string, LineSeriesApi>;
  priceLines: Map<string, IPriceLine>;
}

interface UseCandlestickChartOptions {
  theme: ThemeColors;
  showVolume?: boolean;
  onCrosshairMove?: (data: OHLCVCrosshairData | null) => void;
  onVisibleRangeChange?: (from: Time, to: Time) => void;
  onClick?: (time: Time, price: number) => void;
}

export function useCandlestickChart(
  containerRef: React.RefObject<HTMLDivElement | null>,
  options: UseCandlestickChartOptions
) {
  const chartStateRef = useRef<ChartState>({
    chart: null,
    candlestickSeries: null,
    volumeSeries: null,
    lineSeries: new Map(),
    priceLines: new Map(),
  });
  const [isReady, setIsReady] = useState(false);

  // Usar refs para callbacks para evitar re-renders
  const callbacksRef = useRef(options);
  callbacksRef.current = options;

  const { theme, showVolume = true } = options;

  // Inicializar chart - solo se ejecuta una vez
  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: theme.background },
        textColor: theme.text,
      },
      grid: {
        vertLines: { color: theme.grid },
        horzLines: { color: theme.grid },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: theme.crosshair,
          width: 1,
          style: 3,
          labelBackgroundColor: theme.crosshair,
        },
        horzLine: {
          color: theme.crosshair,
          width: 1,
          style: 3,
          labelBackgroundColor: theme.crosshair,
        },
      },
      rightPriceScale: {
        borderColor: theme.grid,
        autoScale: true,
      },
      timeScale: {
        borderColor: theme.grid,
        timeVisible: true,
        secondsVisible: false,
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: true,
      },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true,
      },
    });

    // Serie de velas
    const candlestickSeries = chart.addSeries(CandlestickSeries, {
      upColor: theme.upColor,
      downColor: theme.downColor,
      borderUpColor: theme.borderUp,
      borderDownColor: theme.borderDown,
      wickUpColor: theme.wickUp,
      wickDownColor: theme.wickDown,
    });

    // Serie de volumen (opcional)
    let volumeSeries: HistogramSeriesApi | null = null;
    if (showVolume) {
      volumeSeries = chart.addSeries(HistogramSeries, {
        priceFormat: { type: 'volume' },
        priceScaleId: 'volume',
      });
      chart.priceScale('volume').applyOptions({
        scaleMargins: { top: 0.85, bottom: 0 },
      });
    }

    chartStateRef.current = {
      chart,
      candlestickSeries,
      volumeSeries,
      lineSeries: new Map(),
      priceLines: new Map(),
    };

    // Suscribirse a crosshair - usar ref para callback
    chart.subscribeCrosshairMove((param) => {
      const callback = callbacksRef.current.onCrosshairMove;
      if (!callback) return;

      if (!param.point || !param.time) {
        callback(null);
        return;
      }

      const ohlcv = param.seriesData.get(candlestickSeries) as CandlestickData | undefined;
      const volume = volumeSeries ? param.seriesData.get(volumeSeries) as HistogramData | undefined : undefined;

      // Obtener precio exacto en la posición Y del mouse
      const mousePrice = candlestickSeries.coordinateToPrice(param.point.y);

      if (ohlcv && 'close' in ohlcv && mousePrice !== null) {
        callback({
          time: param.time,
          open: ohlcv.open,
          high: ohlcv.high,
          low: ohlcv.low,
          close: ohlcv.close,
          volume: volume?.value,
          price: mousePrice,
        });
      }
    });

    // Suscribirse a cambio de rango visible
    chart.timeScale().subscribeVisibleTimeRangeChange((range) => {
      const callback = callbacksRef.current.onVisibleRangeChange;
      if (callback && range) {
        callback(range.from as Time, range.to as Time);
      }
    });

    // Click handler para anotaciones
    chart.subscribeClick((param) => {
      const callback = callbacksRef.current.onClick;
      if (!callback || !param.time || !param.point) return;

      const price = candlestickSeries.coordinateToPrice(param.point.y);
      if (price !== null) {
        callback(param.time, price);
      }
    });

    // Resize observer
    const resizeObserver = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;
      chart.applyOptions({ width, height });
    });
    resizeObserver.observe(containerRef.current);

    setIsReady(true);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartStateRef.current = {
        chart: null,
        candlestickSeries: null,
        volumeSeries: null,
        lineSeries: new Map(),
        priceLines: new Map(),
      };
      setIsReady(false);
    };
  }, [containerRef]); // Solo containerRef como dependencia

  // Actualizar tema sin recrear el chart
  useEffect(() => {
    const { chart, candlestickSeries } = chartStateRef.current;
    if (!chart || !candlestickSeries) return;

    chart.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: theme.background },
        textColor: theme.text,
      },
      grid: {
        vertLines: { color: theme.grid },
        horzLines: { color: theme.grid },
      },
      crosshair: {
        vertLine: {
          color: theme.crosshair,
          labelBackgroundColor: theme.crosshair,
        },
        horzLine: {
          color: theme.crosshair,
          labelBackgroundColor: theme.crosshair,
        },
      },
    });

    candlestickSeries.applyOptions({
      upColor: theme.upColor,
      downColor: theme.downColor,
      borderUpColor: theme.borderUp,
      borderDownColor: theme.borderDown,
      wickUpColor: theme.wickUp,
      wickDownColor: theme.wickDown,
    });
  }, [theme]);

  // Establecer datos de velas
  const setCandleData = useCallback((data: CandleData[]) => {
    const { candlestickSeries } = chartStateRef.current;
    if (!candlestickSeries) return;
    candlestickSeries.setData(data as CandlestickData[]);
  }, []);

  // Establecer datos de volumen
  const setVolumeData = useCallback((data: VolumeData[]) => {
    const { volumeSeries } = chartStateRef.current;
    if (!volumeSeries) return;
    volumeSeries.setData(data as HistogramData[]);
  }, []);

  // Añadir/actualizar línea (para indicadores overlay como EMA)
  const setLineData = useCallback((id: string, data: TimeSeriesData[], color: string, lineWidth: number = 2) => {
    const { chart, lineSeries } = chartStateRef.current;
    if (!chart) return;

    let series = lineSeries.get(id);
    if (!series) {
      series = chart.addSeries(LineSeries, {
        color,
        lineWidth: lineWidth as 1 | 2 | 3 | 4,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      lineSeries.set(id, series);
    } else {
      series.applyOptions({ color, lineWidth: lineWidth as 1 | 2 | 3 | 4 });
    }

    series.setData(data as LineData[]);
  }, []);

  // Eliminar línea de indicador
  const removeLine = useCallback((id: string) => {
    const { chart, lineSeries } = chartStateRef.current;
    if (!chart) return;

    const series = lineSeries.get(id);
    if (series) {
      chart.removeSeries(series);
      lineSeries.delete(id);
    }
  }, []);

  // Añadir línea de precio horizontal (para anotaciones)
  const addPriceLine = useCallback((id: string, price: number, color: string, lineWidth: number = 1, lineStyle: number = 0, title?: string) => {
    const { candlestickSeries, priceLines } = chartStateRef.current;
    if (!candlestickSeries) return;

    // Eliminar línea existente si hay
    const existing = priceLines.get(id);
    if (existing) {
      candlestickSeries.removePriceLine(existing);
    }

    const priceLine = candlestickSeries.createPriceLine({
      price,
      color,
      lineWidth: lineWidth as 1 | 2 | 3 | 4,
      lineStyle,
      axisLabelVisible: true,
      title: title || '',
    });

    priceLines.set(id, priceLine);
  }, []);

  // Eliminar línea de precio
  const removePriceLine = useCallback((id: string) => {
    const { candlestickSeries, priceLines } = chartStateRef.current;
    if (!candlestickSeries) return;

    const priceLine = priceLines.get(id);
    if (priceLine) {
      candlestickSeries.removePriceLine(priceLine);
      priceLines.delete(id);
    }
  }, []);

  // Limpiar todas las líneas de precio
  const clearAllPriceLines = useCallback(() => {
    const { candlestickSeries, priceLines } = chartStateRef.current;
    if (!candlestickSeries) return;

    priceLines.forEach((line) => {
      candlestickSeries.removePriceLine(line);
    });
    priceLines.clear();
  }, []);

  // Ajustar vista a todos los datos
  const fitContent = useCallback(() => {
    const { chart } = chartStateRef.current;
    if (!chart) return;
    chart.timeScale().fitContent();
  }, []);

  // Scroll al rango específico
  const setVisibleRange = useCallback((from: Time, to: Time) => {
    const { chart } = chartStateRef.current;
    if (!chart) return;
    chart.timeScale().setVisibleRange({ from, to });
  }, []);

  // Obtener rango visible
  const getVisibleRange = useCallback(() => {
    const { chart } = chartStateRef.current;
    if (!chart) return null;
    return chart.timeScale().getVisibleRange();
  }, []);

  // Zoom in/out
  const zoomIn = useCallback(() => {
    const { chart } = chartStateRef.current;
    if (!chart) return;
    const range = chart.timeScale().getVisibleRange();
    if (!range) return;
    const diff = (range.to as number) - (range.from as number);
    const center = ((range.from as number) + (range.to as number)) / 2;
    const newDiff = diff * 0.75;
    chart.timeScale().setVisibleRange({
      from: (center - newDiff / 2) as Time,
      to: (center + newDiff / 2) as Time,
    });
  }, []);

  const zoomOut = useCallback(() => {
    const { chart } = chartStateRef.current;
    if (!chart) return;
    const range = chart.timeScale().getVisibleRange();
    if (!range) return;
    const diff = (range.to as number) - (range.from as number);
    const center = ((range.from as number) + (range.to as number)) / 2;
    const newDiff = diff * 1.33;
    chart.timeScale().setVisibleRange({
      from: (center - newDiff / 2) as Time,
      to: (center + newDiff / 2) as Time,
    });
  }, []);

  // Obtener chart API para usos avanzados
  const getChartApi = useCallback(() => chartStateRef.current.chart, []);

  // Establecer marcadores en el chart
  const setMarkers = useCallback((markers: ChartMarker[]) => {
    const { candlestickSeries } = chartStateRef.current;
    if (!candlestickSeries) return;

    const seriesMarkers: SeriesMarker<Time>[] = markers.map((m) => ({
      time: m.time,
      position: m.position,
      shape: m.shape,
      color: m.color,
      text: m.text || '',
      size: m.size || 1,
    }));

    // Use type assertion for markers API (exists but may not be typed)
    (candlestickSeries as unknown as { setMarkers: (markers: SeriesMarker<Time>[]) => void }).setMarkers(seriesMarkers);
  }, []);

  // Limpiar todos los marcadores
  const clearMarkers = useCallback(() => {
    const { candlestickSeries } = chartStateRef.current;
    if (!candlestickSeries) return;
    (candlestickSeries as unknown as { setMarkers: (markers: SeriesMarker<Time>[]) => void }).setMarkers([]);
  }, []);

  // Convertir coordenadas de pantalla a tiempo y precio
  const coordinatesToPriceAndTime = useCallback((x: number, y: number) => {
    const { chart, candlestickSeries } = chartStateRef.current;
    if (!chart || !candlestickSeries) return null;

    const time = chart.timeScale().coordinateToTime(x);
    const price = candlestickSeries.coordinateToPrice(y);

    if (time === null || price === null) return null;
    return { time, price };
  }, []);

  return {
    isReady,
    setCandleData,
    setVolumeData,
    setLineData,
    removeLine,
    addPriceLine,
    removePriceLine,
    clearAllPriceLines,
    setMarkers,
    clearMarkers,
    coordinatesToPriceAndTime,
    fitContent,
    setVisibleRange,
    getVisibleRange,
    zoomIn,
    zoomOut,
    getChartApi,
  };
}
