import { useRef, useImperativeHandle, forwardRef } from 'react';
import type { Time } from 'lightweight-charts';
import { useCandlestickChart, type OHLCVCrosshairData, type ChartMarker } from './useCandlestickChart';
import type { CandleData, VolumeData, TimeSeriesData, ThemeColors } from '../../types';
import styles from './CandlestickChart.module.css';

export interface CandlestickChartRef {
  setCandleData: (data: CandleData[]) => void;
  setVolumeData: (data: VolumeData[]) => void;
  setLineData: (id: string, data: TimeSeriesData[], color: string, lineWidth?: number) => void;
  removeLine: (id: string) => void;
  addPriceLine: (id: string, price: number, color: string, lineWidth?: number, lineStyle?: number, title?: string) => void;
  removePriceLine: (id: string) => void;
  clearAllPriceLines: () => void;
  setMarkers: (markers: ChartMarker[]) => void;
  clearMarkers: () => void;
  fitContent: () => void;
  setVisibleRange: (from: Time, to: Time) => void;
  zoomIn: () => void;
  zoomOut: () => void;
}

interface CandlestickChartProps {
  theme: ThemeColors;
  showVolume?: boolean;
  onCrosshairMove?: (data: OHLCVCrosshairData | null) => void;
  onVisibleRangeChange?: (from: Time, to: Time) => void;
  onClick?: (time: Time, price: number) => void;
  className?: string;
}

export const CandlestickChart = forwardRef<CandlestickChartRef, CandlestickChartProps>(
  function CandlestickChart(props, ref) {
    const { theme, showVolume = true, onCrosshairMove, onVisibleRangeChange, onClick, className } = props;

    const containerRef = useRef<HTMLDivElement>(null);

    const {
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
      fitContent,
      setVisibleRange,
      zoomIn,
      zoomOut,
    } = useCandlestickChart(containerRef, {
      theme,
      showVolume,
      onCrosshairMove,
      onVisibleRangeChange,
      onClick,
    });

    useImperativeHandle(
      ref,
      () => ({
        setCandleData,
        setVolumeData,
        setLineData,
        removeLine,
        addPriceLine,
        removePriceLine,
        clearAllPriceLines,
        setMarkers,
        clearMarkers,
        fitContent,
        setVisibleRange,
        zoomIn,
        zoomOut,
      }),
      [setCandleData, setVolumeData, setLineData, removeLine, addPriceLine, removePriceLine, clearAllPriceLines, setMarkers, clearMarkers, fitContent, setVisibleRange, zoomIn, zoomOut]
    );

    return (
      <div
        ref={containerRef}
        className={`${styles.container} ${className || ''}`}
        data-ready={isReady}
      />
    );
  }
);
