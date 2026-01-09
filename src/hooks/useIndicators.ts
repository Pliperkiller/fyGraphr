import { useMemo } from 'react';
import type { OHLCVData, IndicatorConfig, IndicatorResult, MACDResult, BollingerResult } from '../types';
import {
  calculateEMA,
  calculateSMA,
  calculateRSI,
  calculateMACD,
  calculateBollingerBands,
  calculateATR,
} from '../services/indicatorCalculator';

interface IndicatorData {
  id: string;
  type: string;
  data: IndicatorResult[] | MACDResult[] | BollingerResult[];
  color: string;
}

export function useIndicators(
  data: OHLCVData[],
  indicators: IndicatorConfig[]
): IndicatorData[] {
  return useMemo(() => {
    if (!data.length) return [];

    return indicators
      .filter((ind) => ind.visible)
      .map((ind) => {
        let result: IndicatorResult[] | MACDResult[] | BollingerResult[] = [];

        try {
          switch (ind.type) {
            case 'ema':
              result = calculateEMA(data, ind.params.period || 21);
              break;
            case 'sma':
              result = calculateSMA(data, ind.params.period || 20);
              break;
            case 'rsi':
              result = calculateRSI(data, ind.params.period || 14);
              break;
            case 'macd':
              result = calculateMACD(
                data,
                ind.params.fast || 12,
                ind.params.slow || 26,
                ind.params.signal || 9
              );
              break;
            case 'bollinger':
              result = calculateBollingerBands(
                data,
                ind.params.period || 20,
                ind.params.stdDev || 2
              );
              break;
            case 'atr':
              result = calculateATR(data, ind.params.period || 14);
              break;
          }
        } catch (e) {
          console.error(`Error calculating ${ind.type}:`, e);
        }

        return {
          id: ind.id,
          type: ind.type,
          data: result,
          color: ind.color || '#2196F3',
        };
      });
  }, [data, indicators]);
}

// Hook específico para overlays (EMA, SMA, Bollinger)
export function useOverlayIndicators(
  data: OHLCVData[],
  indicators: IndicatorConfig[]
) {
  const allIndicators = useIndicators(data, indicators);
  return allIndicators.filter(
    (ind) => ind.type === 'ema' || ind.type === 'sma' || ind.type === 'bollinger'
  );
}

// Hook específico para paneles (RSI, MACD, ATR)
export function usePanelIndicators(
  data: OHLCVData[],
  indicators: IndicatorConfig[]
) {
  const allIndicators = useIndicators(data, indicators);
  return allIndicators.filter(
    (ind) => ind.type === 'rsi' || ind.type === 'macd' || ind.type === 'atr'
  );
}
