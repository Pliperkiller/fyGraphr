import { useState, useCallback, useRef } from 'react';
import { TradingChart, type TradingChartRef } from '../TradingChart';
import { ChartMenu } from '../ChartMenu';
import { StrategyControl } from '../StrategyControl';
import { useLiveCandles, type BacktestTrade } from '../../integrations/tradloop';
import type { CandleData, VolumeData, OHLCVData, Timeframe } from '../../types/ohlcv';
import styles from './Dashboard.module.css';

/**
 * Dashboard unificado que integra:
 * - ChartMenu: Seleccion de exchange, simbolo, temporalidad y fechas
 * - TradingChart: Visualizacion de velas con indicadores y anotaciones
 * - Live mode: Actualizaciones en tiempo real via WebSocket
 * - (Futuro) StrategyControl: Control de backtests, optimizacion y paper trading
 */
export function Dashboard() {
  const [currentSymbol, setCurrentSymbol] = useState<string>('');
  const [currentExchange, setCurrentExchange] = useState<string>('');
  const [currentTimeframe, setCurrentTimeframe] = useState<Timeframe>('1h');
  const [isLiveMode, setIsLiveMode] = useState(false);
  const [chartData, setChartData] = useState<OHLCVData[]>([]);
  const [showStrategyPanel, setShowStrategyPanel] = useState(false);
  const [dateRange, setDateRange] = useState<{ start?: Date; end?: Date }>({});
  // Trades de backtest para mostrar en el grafico
  const [backtestTrades, setBacktestTrades] = useState<BacktestTrade[]>([]);
  // ID del trade seleccionado para resaltar
  const [selectedTradeId, setSelectedTradeId] = useState<number | null>(null);

  // Ref para forzar re-render del chart cuando cambian los datos
  const chartKeyRef = useRef(0);

  // Ref para acceder a métodos del TradingChart
  const tradingChartRef = useRef<TradingChartRef>(null);

  /**
   * Callback para actualizar velas en tiempo real
   */
  const handleLiveCandle = useCallback((candle: CandleData, isClosed: boolean) => {
    setChartData((prevData) => {
      if (prevData.length === 0) return prevData;

      const newCandle: OHLCVData = {
        timestamp: candle.time as number,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
      };

      if (isClosed) {
        // Vela cerrada: agregar como nueva vela
        // Verificar que no sea duplicada
        const lastCandle = prevData[prevData.length - 1];
        if (lastCandle && lastCandle.timestamp === newCandle.timestamp) {
          // Actualizar ultima vela en lugar de agregar
          return [...prevData.slice(0, -1), newCandle];
        }
        return [...prevData, newCandle];
      } else {
        // Vela en progreso: actualizar la ultima
        const lastCandle = prevData[prevData.length - 1];
        if (lastCandle && lastCandle.timestamp === newCandle.timestamp) {
          return [...prevData.slice(0, -1), newCandle];
        }
        // Si el timestamp es diferente, es una nueva vela
        return [...prevData, newCandle];
      }
    });
  }, []);

  /**
   * Hook de velas en vivo
   */
  const {
    connectionState,
    lastUpdate,
    error: liveError,
  } = useLiveCandles({
    exchange: currentExchange,
    symbol: currentSymbol,
    timeframe: currentTimeframe,
    enabled: isLiveMode && chartData.length > 0,
    onCandle: handleLiveCandle,
  });

  /**
   * Convierte CandleData[] y VolumeData[] a OHLCVData[]
   * para pasarlo a TradingChart
   */
  const convertToOHLCVData = useCallback(
    (candles: CandleData[], volume: VolumeData[]): OHLCVData[] => {
      return candles.map((candle, index) => ({
        timestamp: candle.time as number,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
        volume: volume[index]?.value,
      }));
    },
    []
  );

  /**
   * Maneja la carga de datos desde ChartMenu
   */
  const handleDataLoaded = useCallback(
    (candles: CandleData[], volume: VolumeData[], startDate?: Date, endDate?: Date) => {
      const ohlcvData = convertToOHLCVData(candles, volume);
      setChartData(ohlcvData);
      setDateRange({ start: startDate, end: endDate });
      // Forzar re-render del chart
      chartKeyRef.current += 1;
    },
    [convertToOHLCVData]
  );

  /**
   * Maneja trades de backtest para mostrar en el grafico
   */
  const handleBacktestTrades = useCallback((trades: BacktestTrade[]) => {
    setBacktestTrades(trades);
    console.log('Backtest trades loaded:', trades.length);
  }, []);

  /**
   * Maneja la selección de un trade para navegar en el gráfico
   */
  const handleTradeSelect = useCallback((trade: BacktestTrade | null) => {
    // Actualizar ID del trade seleccionado para resaltar
    setSelectedTradeId(trade?.id ?? null);

    if (trade && tradingChartRef.current) {
      // Convertir entry_time a timestamp
      const timestamp = new Date(trade.entry_time).getTime() / 1000;
      tradingChartRef.current.navigateToTime(timestamp);
    }
  }, []);

  /**
   * Maneja cambio de simbolo
   */
  const handleSymbolChange = useCallback((symbol: string, exchange: string) => {
    setCurrentSymbol(symbol);
    setCurrentExchange(exchange);
  }, []);

  /**
   * Maneja cambio de timeframe
   */
  const handleTimeframeChange = useCallback((timeframe: string) => {
    setCurrentTimeframe(timeframe as Timeframe);
  }, []);

  /**
   * Maneja cambio de modo live
   */
  const handleLiveModeChange = useCallback((isLive: boolean) => {
    setIsLiveMode(isLive);
  }, []);

  /**
   * Formatea la hora de la ultima actualizacion
   */
  const formatLastUpdate = (date: Date | null): string => {
    if (!date) return '';
    return date.toLocaleTimeString();
  };

  return (
    <div className={styles.dashboard}>
      {/* Header con info actual */}
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className={styles.title}>fyGraphr</h1>
          {currentSymbol && (
            <div className={styles.currentInfo}>
              <span className={styles.exchange}>{currentExchange}</span>
              <span className={styles.symbol}>{currentSymbol}</span>
              <span className={styles.timeframe}>{currentTimeframe}</span>
              {isLiveMode && <span className={styles.liveBadge}>LIVE</span>}
            </div>
          )}
        </div>
        <div className={styles.headerRight}>
          {isLiveMode && connectionState && (
            <span className={`${styles.connectionStatus} ${styles[connectionState]}`}>
              {connectionState === 'connected' ? 'Conectado' :
               connectionState === 'connecting' ? 'Conectando...' :
               connectionState === 'error' ? 'Error' : 'Desconectado'}
            </span>
          )}
          {isLiveMode && lastUpdate && (
            <span className={styles.lastUpdate}>
              Actualizado: {formatLastUpdate(lastUpdate)}
            </span>
          )}
          {liveError && (
            <span className={styles.liveError} title={liveError}>WS Error</span>
          )}
          {chartData.length > 0 && (
            <span className={styles.candleCount}>{chartData.length} velas</span>
          )}
          {chartData.length > 0 && (
            <button
              className={styles.strategyToggle}
              onClick={() => setShowStrategyPanel((prev) => !prev)}
              title={showStrategyPanel ? 'Ocultar estrategias' : 'Mostrar estrategias'}
            >
              {showStrategyPanel ? 'Ocultar Panel' : 'Estrategias'}
            </button>
          )}
        </div>
      </header>

      {/* Menu de configuracion del chart */}
      <div className={styles.menuContainer}>
        <ChartMenu
          onDataLoaded={handleDataLoaded}
          onSymbolChange={handleSymbolChange}
          onTimeframeChange={handleTimeframeChange}
          onLiveModeChange={handleLiveModeChange}
        />
      </div>

      {/* Area principal con chart y sidebar opcional */}
      <div className={styles.mainArea}>
        <main className={styles.chartArea}>
          {chartData.length > 0 ? (
            <TradingChart
              ref={tradingChartRef}
              key={chartKeyRef.current}
              initialData={chartData}
              initialConfig={{
                symbol: currentSymbol,
                timeframe: currentTimeframe,
                theme: 'dark',
              }}
              className={styles.chart}
              backtestTrades={backtestTrades}
              selectedTradeId={selectedTradeId}
            />
          ) : (
            <div className={styles.placeholder}>
              <div className={styles.placeholderContent}>
                <svg
                  className={styles.placeholderIcon}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M3 3v18h18" />
                  <path d="M7 14l4-4 4 4 5-5" />
                </svg>
                <h2 className={styles.placeholderTitle}>Selecciona un activo</h2>
                <p className={styles.placeholderText}>
                  Usa el menu de arriba para seleccionar un exchange, simbolo y
                  rango de fechas, luego haz clic en "Cargar Datos"
                </p>
              </div>
            </div>
          )}
        </main>

        {/* Panel lateral de estrategias */}
        {showStrategyPanel && chartData.length > 0 && (
          <aside className={styles.sidebar}>
            <StrategyControl
              exchange={currentExchange}
              symbol={currentSymbol}
              timeframe={currentTimeframe}
              startDate={dateRange.start}
              endDate={dateRange.end}
              onBacktestTrades={handleBacktestTrades}
              onTradeSelect={handleTradeSelect}
            />
          </aside>
        )}
      </div>

      {/* Footer con metricas (futuro) */}
      {/* <footer className={styles.footer}>
        <PerformanceMetrics />
      </footer> */}
    </div>
  );
}

export default Dashboard;
