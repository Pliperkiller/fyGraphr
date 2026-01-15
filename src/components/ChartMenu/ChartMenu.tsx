import { useState, useCallback, useEffect, useMemo } from 'react';
import {
  useExchanges,
  useOHLCV,
  usePopularExchanges,
  AVAILABLE_TIMEFRAMES,
  isEndDateToday,
  calculateStartDate,
} from '../../integrations/tradloop';
import type { CandleData, VolumeData } from '../../types/ohlcv';
import styles from './ChartMenu.module.css';

interface ChartMenuProps {
  /**
   * Callback cuando se cargan datos OHLCV
   * @param candles - Velas para mostrar (sin warmup)
   * @param volume - Volumen para mostrar (sin warmup)
   * @param startDate - Fecha de inicio solicitada
   * @param endDate - Fecha de fin solicitada
   * @param allCandles - Todas las velas incluyendo warmup (para indicadores)
   * @param warmupCount - Número de velas de warmup al inicio
   */
  onDataLoaded?: (
    candles: CandleData[],
    volume: VolumeData[],
    startDate?: Date,
    endDate?: Date,
    allCandles?: CandleData[],
    warmupCount?: number
  ) => void;
  onSymbolChange?: (symbol: string, exchange: string) => void;
  onTimeframeChange?: (timeframe: string) => void;
  onLiveModeChange?: (isLive: boolean) => void;
  className?: string;
  collapsed?: boolean;
}

export function ChartMenu({
  onDataLoaded,
  onSymbolChange,
  onTimeframeChange,
  onLiveModeChange,
  className,
  collapsed,
}: ChartMenuProps) {
  // Hooks de datos
  const {
    exchanges,
    selectedExchange,
    exchangeInfo,
    symbolsCatalog,
    symbolsLoading,
    isLoading: exchangesLoading,
    error: exchangesError,
    loadExchanges,
    selectExchange,
    searchSymbols,
  } = useExchanges();

  const { data: ohlcvData, isLoading: ohlcvLoading, error: ohlcvError, fetchOHLCV } = useOHLCV();

  const popularExchanges = usePopularExchanges();

  // Estado local
  const [selectedSymbol, setSelectedSymbol] = useState<string>('');
  const [selectedTimeframe, setSelectedTimeframe] = useState<string>('1h');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [symbolSearch, setSymbolSearch] = useState<string>('');
  const [showSymbolDropdown, setShowSymbolDropdown] = useState(false);
  const [selectedQuoteCurrency, setSelectedQuoteCurrency] = useState<string>('USDT');
  const [isLiveMode, setIsLiveMode] = useState(false);

  // Cargar exchanges al montar
  useEffect(() => {
    loadExchanges();
  }, [loadExchanges]);

  // Establecer fechas por defecto (ultima semana)
  useEffect(() => {
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    setEndDate(now.toISOString().split('T')[0]);
    setStartDate(weekAgo.toISOString().split('T')[0]);
  }, []);

  // Simbolos populares del catalogo
  const popularSymbols = useMemo(() => {
    return symbolsCatalog?.popular || [];
  }, [symbolsCatalog]);

  // Simbolos filtrados por moneda cotizada
  const symbolsByQuote = useMemo(() => {
    if (!symbolsCatalog?.by_quote) return [];
    return symbolsCatalog.by_quote[selectedQuoteCurrency] || [];
  }, [symbolsCatalog, selectedQuoteCurrency]);

  // Filtrar simbolos segun busqueda (dentro de la moneda seleccionada)
  const filteredSymbols = useMemo(() => {
    if (symbolSearch) {
      return searchSymbols(symbolSearch);
    }
    return symbolsByQuote.slice(0, 50);
  }, [symbolSearch, symbolsByQuote, searchSymbols]);

  // Manejar seleccion de exchange
  const handleExchangeSelect = useCallback(
    async (exchangeId: string) => {
      await selectExchange(exchangeId);
      setSelectedSymbol('');
      setSymbolSearch('');
    },
    [selectExchange]
  );

  // Manejar seleccion de simbolo
  const handleSymbolSelect = useCallback(
    (symbol: string) => {
      setSelectedSymbol(symbol);
      setSymbolSearch(symbol);
      setShowSymbolDropdown(false);
      if (selectedExchange) {
        onSymbolChange?.(symbol, selectedExchange);
      }
    },
    [selectedExchange, onSymbolChange]
  );

  // Manejar cambio de timeframe
  const handleTimeframeChange = useCallback(
    (timeframe: string) => {
      setSelectedTimeframe(timeframe);
      onTimeframeChange?.(timeframe);
    },
    [onTimeframeChange]
  );

  // Manejar cambio de modo live
  const handleLiveModeToggle = useCallback(() => {
    const newLiveMode = !isLiveMode;
    setIsLiveMode(newLiveMode);
    onLiveModeChange?.(newLiveMode);
  }, [isLiveMode, onLiveModeChange]);

  // Cargar datos OHLCV
  const handleLoadData = useCallback(async () => {
    if (!selectedExchange || !selectedSymbol || !startDate || !endDate) {
      return;
    }

    const startDateObj = new Date(startDate);
    const endDateObj = new Date(endDate);
    endDateObj.setHours(23, 59, 59, 999); // Final del dia

    const data = await fetchOHLCV({
      exchange: selectedExchange,
      symbol: selectedSymbol,
      timeframe: selectedTimeframe,
      startDate: startDateObj,
      endDate: endDateObj,
    });

    if (data) {
      onDataLoaded?.(data.candles, data.volume, startDateObj, endDateObj, data.allCandles, data.warmupCount);
    }
  }, [selectedExchange, selectedSymbol, selectedTimeframe, startDate, endDate, fetchOHLCV, onDataLoaded]);

  // Cargar datos rapido con presets de tiempo
  const handleQuickLoad = useCallback(
    async (candleCount: number) => {
      if (!selectedExchange || !selectedSymbol) {
        return;
      }

      const endDateObj = new Date();
      const startDateObj = calculateStartDate(endDateObj, selectedTimeframe, candleCount);

      setStartDate(startDateObj.toISOString().split('T')[0]);
      setEndDate(endDateObj.toISOString().split('T')[0]);

      const data = await fetchOHLCV({
        exchange: selectedExchange,
        symbol: selectedSymbol,
        timeframe: selectedTimeframe,
        startDate: startDateObj,
        endDate: endDateObj,
      });

      if (data) {
        onDataLoaded?.(data.candles, data.volume, startDateObj, endDateObj, data.allCandles, data.warmupCount);
      }
    },
    [selectedExchange, selectedSymbol, selectedTimeframe, fetchOHLCV, onDataLoaded]
  );

  // Verificar si se puede activar modo live
  const canEnableLiveMode = endDate && isEndDateToday(new Date(endDate));

  const isLoading = exchangesLoading || symbolsLoading || ohlcvLoading;
  const error = exchangesError || ohlcvError;
  const canLoadData = selectedExchange && selectedSymbol && startDate && endDate && !isLoading;

  // Si está colapsado, no renderizar contenido
  if (collapsed) {
    return null;
  }

  return (
    <div className={`${styles.chartMenu} ${className || ''}`}>
      {/* Fila 1: Exchange y Simbolo */}
      <div className={styles.row}>
        {/* Selector de Exchange */}
        <div className={styles.field}>
          <label className={styles.label}>Exchange</label>
          <select
            className={styles.select}
            value={selectedExchange || ''}
            onChange={(e) => handleExchangeSelect(e.target.value)}
            disabled={exchangesLoading}
          >
            <option value="">Seleccionar...</option>
            <optgroup label="Populares">
              {popularExchanges.map((ex) => (
                <option key={ex} value={ex}>
                  {ex}
                </option>
              ))}
            </optgroup>
            <optgroup label="Todos">
              {exchanges
                .filter((ex) => !popularExchanges.includes(ex))
                .slice(0, 50)
                .map((ex) => (
                  <option key={ex} value={ex}>
                    {ex}
                  </option>
                ))}
            </optgroup>
          </select>
        </div>

        {/* Selector de Simbolo con busqueda */}
        <div className={styles.field} style={{ flex: 1, minWidth: '250px' }}>
          <label className={styles.label}>Simbolo</label>
          <div className={styles.symbolSearch}>
            <input
              type="text"
              className={styles.input}
              placeholder={symbolsLoading ? 'Cargando...' : 'Buscar (ej: BTC/USDT)'}
              value={symbolSearch}
              onChange={(e) => {
                setSymbolSearch(e.target.value);
                setShowSymbolDropdown(true);
              }}
              onFocus={() => setShowSymbolDropdown(true)}
              disabled={!selectedExchange || symbolsLoading}
            />
            {showSymbolDropdown && filteredSymbols.length > 0 && (
              <div className={styles.dropdown}>
                {filteredSymbols.map((symbol) => (
                  <div
                    key={symbol}
                    className={`${styles.dropdownItem} ${symbol === selectedSymbol ? styles.selected : ''}`}
                    onClick={() => handleSymbolSelect(symbol)}
                  >
                    {symbol}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Fila 1.5: Simbolos Populares y Filtro por Moneda */}
      {selectedExchange && symbolsCatalog && (
        <div className={styles.row}>
          {/* Filtro por moneda cotizada */}
          <div className={styles.field}>
            <label className={styles.label}>Moneda</label>
            <div className={styles.timeframeButtons}>
              {symbolsCatalog.quote_currencies.slice(0, 6).map((quote) => (
                <button
                  key={quote}
                  className={`${styles.timeframeBtn} ${selectedQuoteCurrency === quote ? styles.active : ''}`}
                  onClick={() => setSelectedQuoteCurrency(quote)}
                >
                  {quote}
                </button>
              ))}
            </div>
          </div>

          {/* Simbolos populares */}
          <div className={styles.field} style={{ flex: 1 }}>
            <label className={styles.label}>Populares</label>
            <div className={styles.timeframeButtons}>
              {popularSymbols.slice(0, 8).map((symbol) => (
                <button
                  key={symbol}
                  className={`${styles.quickBtn} ${selectedSymbol === symbol ? styles.active : ''}`}
                  onClick={() => handleSymbolSelect(symbol)}
                  style={selectedSymbol === symbol ? {
                    background: 'var(--accent-color, #89b4fa)',
                    color: 'var(--bg-primary, #11111b)',
                    borderColor: 'var(--accent-color, #89b4fa)'
                  } : {}}
                >
                  {symbol.split('/')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Fila 2: Timeframe */}
      <div className={styles.row}>
        <div className={styles.field}>
          <label className={styles.label}>Temporalidad</label>
          <div className={styles.timeframeButtons}>
            {AVAILABLE_TIMEFRAMES.map((tf) => (
              <button
                key={tf.value}
                className={`${styles.timeframeBtn} ${selectedTimeframe === tf.value ? styles.active : ''}`}
                onClick={() => handleTimeframeChange(tf.value)}
                title={tf.label}
              >
                {tf.value}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Fila 3: Fechas */}
      <div className={styles.row}>
        <div className={styles.field}>
          <label className={styles.label}>Desde</label>
          <input
            type="date"
            className={styles.input}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label}>Hasta</label>
          <input
            type="date"
            className={styles.input}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
        {canEnableLiveMode && (
          <div className={styles.field}>
            <label className={styles.label}>Modo Live</label>
            <button
              className={`${styles.liveBtn} ${isLiveMode ? styles.active : ''}`}
              onClick={handleLiveModeToggle}
              title="Activar actualizaciones en tiempo real"
            >
              {isLiveMode ? 'LIVE' : 'OFF'}
            </button>
          </div>
        )}
      </div>

      {/* Fila 4: Acciones */}
      <div className={styles.row}>
        <div className={styles.actions}>
          <button
            className={styles.loadBtn}
            onClick={handleLoadData}
            disabled={!canLoadData}
          >
            {ohlcvLoading ? 'Cargando...' : 'Cargar Datos'}
          </button>

          {/* Botones de carga rapida */}
          <div className={styles.quickLoad}>
            <span className={styles.quickLabel}>Rapido:</span>
            {[100, 500, 1000, 5000, 10000, 20000].map((count) => (
              <button
                key={count}
                className={styles.quickBtn}
                onClick={() => handleQuickLoad(count)}
                disabled={!selectedExchange || !selectedSymbol || isLoading}
                title={`Cargar ultimas ${count} velas`}
              >
                {count}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Estado actual */}
      {ohlcvData && (
        <div className={styles.status}>
          <span className={styles.statusText}>
            {ohlcvData.exchange} | {ohlcvData.symbol} | {ohlcvData.timeframe} | {ohlcvData.count} velas
          </span>
        </div>
      )}

      {/* Errores */}
      {error && <div className={styles.error}>{error}</div>}

      {/* Info del exchange */}
      {exchangeInfo && (
        <div className={styles.exchangeInfo}>
          <span>{exchangeInfo.name}</span>
          <span>Timeframes: {exchangeInfo.supported_timeframes.slice(0, 5).join(', ')}...</span>
        </div>
      )}
    </div>
  );
}

export default ChartMenu;
