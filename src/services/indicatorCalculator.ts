import type { Time } from 'lightweight-charts';
import type {
  OHLCVData,
  IndicatorResult,
  MACDResult,
  BollingerResult,
  StochasticResult,
} from '../types';

// Simple Moving Average
export function calculateSMA(
  data: OHLCVData[],
  period: number
): IndicatorResult[] {
  const results: IndicatorResult[] = [];

  for (let i = period - 1; i < data.length; i++) {
    let sum = 0;
    for (let j = 0; j < period; j++) {
      sum += data[i - j].close;
    }
    results.push({
      time: data[i].timestamp as Time,
      value: sum / period,
    });
  }

  return results;
}

// Exponential Moving Average
export function calculateEMA(
  data: OHLCVData[],
  period: number
): IndicatorResult[] {
  if (data.length < period) return [];

  const results: IndicatorResult[] = [];
  const multiplier = 2 / (period + 1);

  // Primera EMA es SMA
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += data[i].close;
  }
  let prevEMA = sum / period;
  results.push({
    time: data[period - 1].timestamp as Time,
    value: prevEMA,
  });

  // Calcular resto de EMAs
  for (let i = period; i < data.length; i++) {
    const ema = (data[i].close - prevEMA) * multiplier + prevEMA;
    results.push({
      time: data[i].timestamp as Time,
      value: ema,
    });
    prevEMA = ema;
  }

  return results;
}

// Relative Strength Index
export function calculateRSI(
  data: OHLCVData[],
  period: number = 14
): IndicatorResult[] {
  if (data.length < period + 1) return [];

  const results: IndicatorResult[] = [];
  const gains: number[] = [];
  const losses: number[] = [];

  // Calcular cambios
  for (let i = 1; i < data.length; i++) {
    const change = data[i].close - data[i - 1].close;
    gains.push(change > 0 ? change : 0);
    losses.push(change < 0 ? -change : 0);
  }

  // Primera media (SMA)
  let avgGain = gains.slice(0, period).reduce((a, b) => a + b, 0) / period;
  let avgLoss = losses.slice(0, period).reduce((a, b) => a + b, 0) / period;

  // Primer RSI
  const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
  const rsi = 100 - 100 / (1 + rs);
  results.push({
    time: data[period].timestamp as Time,
    value: rsi,
  });

  // RSI con smoothing
  for (let i = period; i < gains.length; i++) {
    avgGain = (avgGain * (period - 1) + gains[i]) / period;
    avgLoss = (avgLoss * (period - 1) + losses[i]) / period;

    const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    const rsi = 100 - 100 / (1 + rs);

    results.push({
      time: data[i + 1].timestamp as Time,
      value: rsi,
    });
  }

  return results;
}

// MACD
export function calculateMACD(
  data: OHLCVData[],
  fastPeriod: number = 12,
  slowPeriod: number = 26,
  signalPeriod: number = 9
): MACDResult[] {
  if (data.length < slowPeriod) return [];

  const fastEMA = calculateEMA(data, fastPeriod);
  const slowEMA = calculateEMA(data, slowPeriod);

  // Crear map de EMA rápida por tiempo
  const fastEMAMap = new Map<string, number>();
  fastEMA.forEach((e) => fastEMAMap.set(String(e.time), e.value));

  // Calcular línea MACD
  const macdLine: { time: Time; value: number }[] = [];
  for (const slow of slowEMA) {
    const fast = fastEMAMap.get(String(slow.time));
    if (fast !== undefined) {
      macdLine.push({
        time: slow.time,
        value: fast - slow.value,
      });
    }
  }

  if (macdLine.length < signalPeriod) return [];

  // Calcular línea de señal (EMA del MACD)
  const macdData: OHLCVData[] = macdLine.map((m) => ({
    timestamp: m.time as number,
    open: m.value,
    high: m.value,
    low: m.value,
    close: m.value,
  }));

  const signalLine = calculateEMA(macdData, signalPeriod);
  const signalMap = new Map<string, number>();
  signalLine.forEach((s) => signalMap.set(String(s.time), s.value));

  // Combinar resultados
  const results: MACDResult[] = [];
  for (const m of macdLine) {
    const signal = signalMap.get(String(m.time));
    if (signal !== undefined) {
      results.push({
        time: m.time,
        macd: m.value,
        signal: signal,
        histogram: m.value - signal,
      });
    }
  }

  return results;
}

// Bollinger Bands
export function calculateBollingerBands(
  data: OHLCVData[],
  period: number = 20,
  stdDev: number = 2
): BollingerResult[] {
  if (data.length < period) return [];

  const results: BollingerResult[] = [];
  const sma = calculateSMA(data, period);
  const smaMap = new Map<string, number>();
  sma.forEach((s) => smaMap.set(String(s.time), s.value));

  for (let i = period - 1; i < data.length; i++) {
    const middle = smaMap.get(String(data[i].timestamp));
    if (middle === undefined) continue;

    // Calcular desviación estándar
    let sumSq = 0;
    for (let j = 0; j < period; j++) {
      const diff = data[i - j].close - middle;
      sumSq += diff * diff;
    }
    const std = Math.sqrt(sumSq / period);

    results.push({
      time: data[i].timestamp as Time,
      upper: middle + stdDev * std,
      middle: middle,
      lower: middle - stdDev * std,
    });
  }

  return results;
}

// ATR (Average True Range)
export function calculateATR(
  data: OHLCVData[],
  period: number = 14
): IndicatorResult[] {
  if (data.length < period + 1) return [];

  const results: IndicatorResult[] = [];
  const trueRanges: number[] = [];

  // Calcular True Range
  for (let i = 1; i < data.length; i++) {
    const high = data[i].high;
    const low = data[i].low;
    const prevClose = data[i - 1].close;

    const tr = Math.max(
      high - low,
      Math.abs(high - prevClose),
      Math.abs(low - prevClose)
    );
    trueRanges.push(tr);
  }

  // Primera ATR (SMA)
  let atr = trueRanges.slice(0, period).reduce((a, b) => a + b, 0) / period;
  results.push({
    time: data[period].timestamp as Time,
    value: atr,
  });

  // ATR con smoothing
  for (let i = period; i < trueRanges.length; i++) {
    atr = (atr * (period - 1) + trueRanges[i]) / period;
    results.push({
      time: data[i + 1].timestamp as Time,
      value: atr,
    });
  }

  return results;
}

// Stochastic Oscillator
export function calculateStochastic(
  data: OHLCVData[],
  period: number = 14,
  smoothK: number = 3,
  smoothD: number = 3
): StochasticResult[] {
  if (data.length < period) return [];

  const rawK: { time: Time; value: number }[] = [];

  // Calcular %K raw
  for (let i = period - 1; i < data.length; i++) {
    let highestHigh = -Infinity;
    let lowestLow = Infinity;

    for (let j = 0; j < period; j++) {
      highestHigh = Math.max(highestHigh, data[i - j].high);
      lowestLow = Math.min(lowestLow, data[i - j].low);
    }

    const range = highestHigh - lowestLow;
    const k = range === 0 ? 50 : ((data[i].close - lowestLow) / range) * 100;

    rawK.push({
      time: data[i].timestamp as Time,
      value: k,
    });
  }

  // Suavizar %K
  const smoothedK: { time: Time; value: number }[] = [];
  for (let i = smoothK - 1; i < rawK.length; i++) {
    let sum = 0;
    for (let j = 0; j < smoothK; j++) {
      sum += rawK[i - j].value;
    }
    smoothedK.push({
      time: rawK[i].time,
      value: sum / smoothK,
    });
  }

  // Calcular %D (SMA de %K suavizado)
  const results: StochasticResult[] = [];
  for (let i = smoothD - 1; i < smoothedK.length; i++) {
    let sum = 0;
    for (let j = 0; j < smoothD; j++) {
      sum += smoothedK[i - j].value;
    }
    results.push({
      time: smoothedK[i].time,
      k: smoothedK[i].value,
      d: sum / smoothD,
    });
  }

  return results;
}

// Función utilitaria para calcular cualquier indicador
export function calculateIndicator(
  type: string,
  data: OHLCVData[],
  params: Record<string, number>
): IndicatorResult[] | MACDResult[] | BollingerResult[] | StochasticResult[] {
  switch (type) {
    case 'sma':
      return calculateSMA(data, params.period || 20);
    case 'ema':
      return calculateEMA(data, params.period || 21);
    case 'rsi':
      return calculateRSI(data, params.period || 14);
    case 'macd':
      return calculateMACD(data, params.fast || 12, params.slow || 26, params.signal || 9);
    case 'bollinger':
      return calculateBollingerBands(data, params.period || 20, params.stdDev || 2);
    case 'atr':
      return calculateATR(data, params.period || 14);
    case 'stochastic':
      return calculateStochastic(data, params.period || 14, params.smoothK || 3, params.smoothD || 3);
    default:
      throw new Error(`Unknown indicator type: ${type}`);
  }
}
