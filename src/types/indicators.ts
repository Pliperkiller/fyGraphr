import type { Time } from 'lightweight-charts';

export type IndicatorType = 'ema' | 'sma' | 'rsi' | 'macd' | 'bollinger' | 'atr' | 'stochastic';

export type IndicatorLocation = 'overlay' | 'panel';

export interface IndicatorConfig {
  id: string;
  type: IndicatorType;
  params: Record<string, number>;
  visible: boolean;
  color?: string;
  location: IndicatorLocation;
}

export interface EMAParams {
  period: number;
}

export interface SMAParams {
  period: number;
}

export interface RSIParams {
  period: number;
}

export interface MACDParams {
  fast: number;
  slow: number;
  signal: number;
}

export interface BollingerParams {
  period: number;
  stdDev: number;
}

export interface ATRParams {
  period: number;
}

export interface StochasticParams {
  period: number;
  smoothK: number;
  smoothD: number;
}

export interface IndicatorResult {
  time: Time;
  value: number;
}

export interface MACDResult {
  time: Time;
  macd: number;
  signal: number;
  histogram: number;
}

export interface BollingerResult {
  time: Time;
  upper: number;
  middle: number;
  lower: number;
}

export interface StochasticResult {
  time: Time;
  k: number;
  d: number;
}

export const DEFAULT_INDICATOR_COLORS: Record<IndicatorType, string> = {
  ema: '#2196F3',
  sma: '#FF9800',
  rsi: '#9C27B0',
  macd: '#4CAF50',
  bollinger: '#607D8B',
  atr: '#795548',
  stochastic: '#E91E63',
};

export const INDICATOR_DEFAULTS: Record<IndicatorType, Record<string, number>> = {
  ema: { period: 21 },
  sma: { period: 20 },
  rsi: { period: 14 },
  macd: { fast: 12, slow: 26, signal: 9 },
  bollinger: { period: 20, stdDev: 2 },
  atr: { period: 14 },
  stochastic: { period: 14, smoothK: 3, smoothD: 3 },
};
