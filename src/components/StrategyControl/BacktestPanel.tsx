/**
 * Panel de Backtest
 *
 * Permite seleccionar una estrategia, configurar parametros y ejecutar backtests.
 */

import { useState, useCallback, useEffect, useMemo } from 'react';
import { useBacktest, type BacktestTrade } from '../../integrations/tradloop';
import styles from './StrategyControl.module.css';

export interface BacktestPanelProps {
  exchange: string;
  symbol: string;
  timeframe: string;
  startDate: string;
  endDate: string;
  onTradesLoaded?: (trades: BacktestTrade[]) => void;
  onTradeSelect?: (trade: BacktestTrade | null) => void;
  /** Estrategia preseleccionada (desde optimización) */
  preselectedStrategy?: string;
  /** Parámetros preconfigurados (desde optimización) */
  preselectedParams?: Record<string, number>;
}

export function BacktestPanel({
  exchange,
  symbol,
  timeframe,
  startDate,
  endDate,
  onTradesLoaded,
  onTradeSelect,
  preselectedStrategy,
  preselectedParams,
}: BacktestPanelProps) {
  const {
    strategies,
    currentJob,
    result,
    isLoading,
    isRunning,
    error,
    runBacktest,
    cancel,
    clearResult,
  } = useBacktest();

  const [selectedStrategy, setSelectedStrategy] = useState<string>('');
  const [initialCapital, setInitialCapital] = useState(10000);
  const [commission, setCommission] = useState(0.1);
  const [parameters, setParameters] = useState<Record<string, number | string | boolean>>({});
  const [selectedTradeIndex, setSelectedTradeIndex] = useState<number>(-1);

  // Obtener estrategia seleccionada
  const strategy = useMemo(
    () => strategies.find((s) => s.id === selectedStrategy),
    [strategies, selectedStrategy]
  );

  // Actualizar parametros cuando cambia la estrategia
  useEffect(() => {
    if (strategy) {
      const defaultParams: Record<string, number | string | boolean> = {};
      for (const param of strategy.parameters) {
        defaultParams[param.name] = param.default;
      }
      setParameters(defaultParams);
    }
  }, [strategy]);

  // Aplicar estrategia y parámetros preseleccionados (desde optimización)
  useEffect(() => {
    if (preselectedStrategy) {
      setSelectedStrategy(preselectedStrategy);
    }
  }, [preselectedStrategy]);

  useEffect(() => {
    if (preselectedParams && Object.keys(preselectedParams).length > 0) {
      setParameters((prev) => ({
        ...prev,
        ...preselectedParams,
      }));
    }
  }, [preselectedParams]);

  // Notificar trades cuando hay resultado
  useEffect(() => {
    if (result?.trades && onTradesLoaded) {
      onTradesLoaded(result.trades);
    }
    // Resetear selección cuando cambian los resultados
    setSelectedTradeIndex(-1);
  }, [result, onTradesLoaded]);

  // Notificar trade seleccionado
  useEffect(() => {
    if (onTradeSelect) {
      const trade = result?.trades && selectedTradeIndex >= 0
        ? result.trades[selectedTradeIndex]
        : null;
      onTradeSelect(trade);
    }
  }, [selectedTradeIndex, result?.trades, onTradeSelect]);

  // Navegación entre trades
  const totalTrades = result?.trades?.length || 0;

  const handlePrevTrade = useCallback(() => {
    if (totalTrades === 0) return;
    setSelectedTradeIndex((prev) => {
      if (prev <= 0) return totalTrades - 1; // Volver al último
      return prev - 1;
    });
  }, [totalTrades]);

  const handleNextTrade = useCallback(() => {
    if (totalTrades === 0) return;
    setSelectedTradeIndex((prev) => {
      if (prev >= totalTrades - 1) return 0; // Volver al primero
      return prev + 1;
    });
  }, [totalTrades]);

  const currentTrade = result?.trades && selectedTradeIndex >= 0
    ? result.trades[selectedTradeIndex]
    : null;

  const handleParameterChange = useCallback((name: string, value: string) => {
    setParameters((prev) => ({
      ...prev,
      [name]: parseFloat(value) || value,
    }));
  }, []);

  const handleRunBacktest = useCallback(async () => {
    if (!selectedStrategy || !exchange || !symbol) return;

    try {
      await runBacktest({
        strategy_id: selectedStrategy,
        exchange,
        symbol,
        timeframe,
        start_date: startDate,
        end_date: endDate,
        initial_capital: initialCapital,
        commission,
        parameters,
      });
    } catch (err) {
      console.error('Error running backtest:', err);
    }
  }, [
    selectedStrategy,
    exchange,
    symbol,
    timeframe,
    startDate,
    endDate,
    initialCapital,
    commission,
    parameters,
    runBacktest,
  ]);

  const handleCancel = useCallback(async () => {
    await cancel();
  }, [cancel]);

  // Verificar si se puede ejecutar
  const canRun = selectedStrategy && exchange && symbol && startDate && endDate && !isRunning;

  // Formatear metricas
  const formatPercent = (value: number) => `${(value * 100).toFixed(2)}%`;
  const formatNumber = (value: number) => value.toFixed(2);

  return (
    <div>
      {/* Seleccion de estrategia */}
      <div className={styles.section}>
        <div className={styles.sectionTitle}>Estrategia</div>
        <div className={styles.formGroup}>
          <select
            className={styles.select}
            value={selectedStrategy}
            onChange={(e) => setSelectedStrategy(e.target.value)}
            disabled={isRunning}
          >
            <option value="">Seleccionar estrategia...</option>
            {strategies.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        {strategy && (
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            {strategy.description}
          </p>
        )}
      </div>

      {/* Parametros de estrategia */}
      {strategy && strategy.parameters.length > 0 && (
        <div className={styles.section}>
          <div className={styles.sectionTitle}>Parametros</div>
          <div className={styles.parameterGrid}>
            {strategy.parameters.map((param) => (
              <div key={param.name} className={styles.parameterGroup}>
                <label className={styles.parameterLabel}>{param.name}</label>
                <input
                  type="number"
                  className={styles.parameterInput}
                  value={parameters[param.name] as number}
                  onChange={(e) => handleParameterChange(param.name, e.target.value)}
                  min={param.min_value}
                  max={param.max_value}
                  step={param.step || 1}
                  disabled={isRunning}
                />
                {param.description && (
                  <span className={styles.parameterDescription}>{param.description}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Capital y comision */}
      <div className={styles.section}>
        <div className={styles.sectionTitle}>Configuracion</div>
        <div className={styles.parameterGrid}>
          <div className={styles.parameterGroup}>
            <label className={styles.parameterLabel}>Capital Inicial</label>
            <input
              type="number"
              className={styles.parameterInput}
              value={initialCapital}
              onChange={(e) => setInitialCapital(parseFloat(e.target.value))}
              min={100}
              step={100}
              disabled={isRunning}
            />
          </div>
          <div className={styles.parameterGroup}>
            <label className={styles.parameterLabel}>Comision (%)</label>
            <input
              type="number"
              className={styles.parameterInput}
              value={commission}
              onChange={(e) => setCommission(parseFloat(e.target.value))}
              min={0}
              max={10}
              step={0.01}
              disabled={isRunning}
            />
          </div>
        </div>
      </div>

      {/* Boton de ejecucion */}
      <div className={styles.section}>
        {!isRunning ? (
          <button
            className={styles.button}
            onClick={handleRunBacktest}
            disabled={!canRun || isLoading}
          >
            {isLoading ? 'Iniciando...' : 'Ejecutar Backtest'}
          </button>
        ) : (
          <button className={`${styles.button} ${styles.buttonDanger}`} onClick={handleCancel}>
            Cancelar
          </button>
        )}
      </div>

      {/* Progreso */}
      {isRunning && currentJob && (
        <div className={styles.progressContainer}>
          <div className={styles.progressBar}>
            <div
              className={styles.progressFill}
              style={{ width: `${currentJob.progress.percentage}%` }}
            />
          </div>
          <div className={styles.progressText}>
            <span>{currentJob.progress.message || 'Ejecutando...'}</span>
            <span>{currentJob.progress.percentage.toFixed(0)}%</span>
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className={styles.error}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* Resultados */}
      {result && (
        <div className={styles.results}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 className={styles.resultsTitle}>Resultados</h3>
            <button
              className={`${styles.button} ${styles.buttonSecondary}`}
              style={{ width: 'auto', padding: '6px 12px', fontSize: 11 }}
              onClick={clearResult}
            >
              Limpiar
            </button>
          </div>

          <div className={styles.metricsGrid}>
            <div className={styles.metric}>
              <div className={styles.metricLabel}>Retorno Total</div>
              <div
                className={`${styles.metricValue} ${
                  result.metrics.total_return_pct >= 0 ? styles.metricPositive : styles.metricNegative
                }`}
              >
                {formatPercent(result.metrics.total_return_pct / 100)}
              </div>
            </div>

            <div className={styles.metric}>
              <div className={styles.metricLabel}>Sharpe Ratio</div>
              <div className={styles.metricValue}>{formatNumber(result.metrics.sharpe_ratio)}</div>
            </div>

            <div className={styles.metric}>
              <div className={styles.metricLabel}>Max Drawdown</div>
              <div className={`${styles.metricValue} ${styles.metricNegative}`}>
                {formatPercent(result.metrics.max_drawdown_pct / 100)}
              </div>
            </div>

            <div className={styles.metric}>
              <div className={styles.metricLabel}>Win Rate</div>
              <div className={styles.metricValue}>{formatPercent(result.metrics.win_rate / 100)}</div>
            </div>

            <div className={styles.metric}>
              <div className={styles.metricLabel}>Profit Factor</div>
              <div className={styles.metricValue}>
                {formatNumber(result.metrics.profit_factor)}
              </div>
            </div>

            <div className={styles.metric}>
              <div className={styles.metricLabel}>Total Trades</div>
              <div className={styles.metricValue}>{result.total_trades}</div>
            </div>
          </div>

          {/* Navegación de trades */}
          {totalTrades > 0 && (
            <div style={{ marginTop: 16 }}>
              <div className={styles.sectionTitle}>Navegar Trades</div>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
                padding: '12px 0',
              }}>
                <button
                  onClick={handlePrevTrade}
                  style={{
                    padding: '8px 16px',
                    background: 'var(--bg-tertiary, #313244)',
                    border: 'none',
                    borderRadius: 6,
                    color: 'var(--text-primary)',
                    fontSize: 16,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  ←
                </button>
                <div style={{
                  minWidth: 100,
                  textAlign: 'center',
                  fontSize: 13,
                  color: 'var(--text-primary)',
                }}>
                  {selectedTradeIndex >= 0 ? (
                    <span>Trade {selectedTradeIndex + 1} / {totalTrades}</span>
                  ) : (
                    <span style={{ color: 'var(--text-muted)' }}>-- / {totalTrades}</span>
                  )}
                </div>
                <button
                  onClick={handleNextTrade}
                  style={{
                    padding: '8px 16px',
                    background: 'var(--bg-tertiary, #313244)',
                    border: 'none',
                    borderRadius: 6,
                    color: 'var(--text-primary)',
                    fontSize: 16,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  →
                </button>
              </div>

              {/* Detalles del trade seleccionado */}
              {currentTrade && (
                <div style={{
                  padding: 12,
                  background: 'var(--bg-secondary, #1e1e2e)',
                  borderRadius: 8,
                  marginTop: 8,
                }}>
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 8,
                  }}>
                    <span style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: currentTrade.position_type === 'LONG' ? '#a6e3a1' : '#f38ba8',
                      textTransform: 'uppercase',
                    }}>
                      {currentTrade.position_type}
                    </span>
                    <span style={{
                      fontSize: 16,
                      fontWeight: 700,
                      color: currentTrade.pnl >= 0 ? '#a6e3a1' : '#f38ba8',
                    }}>
                      {currentTrade.pnl >= 0 ? '+' : ''}{formatNumber(currentTrade.pnl)} ({currentTrade.pnl >= 0 ? '+' : ''}{formatPercent(currentTrade.return_pct / 100)})
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                    <div><strong>Entrada:</strong> {formatNumber(currentTrade.entry_price)} @ {new Date(currentTrade.entry_time).toLocaleString()}</div>
                    <div><strong>Salida:</strong> {formatNumber(currentTrade.exit_price)} @ {new Date(currentTrade.exit_time).toLocaleString()}</div>
                    <div><strong>Cantidad:</strong> {currentTrade.quantity}</div>
                    <div><strong>Razon:</strong> {currentTrade.reason || 'N/A'}</div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Estado vacio */}
      {!selectedStrategy && strategies.length === 0 && !isLoading && (
        <div className={styles.emptyState}>
          <svg
            className={styles.emptyStateIcon}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M3 3v18h18" />
            <path d="M7 14l4-4 4 4 5-5" />
          </svg>
          <div className={styles.emptyStateTitle}>Sin estrategias</div>
          <div className={styles.emptyStateText}>
            No hay estrategias disponibles. Verifica que el backend este corriendo.
          </div>
        </div>
      )}
    </div>
  );
}

export default BacktestPanel;
