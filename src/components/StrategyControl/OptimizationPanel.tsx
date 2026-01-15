/**
 * Panel de Optimizacion
 *
 * Permite configurar y ejecutar optimizaciones de parametros de estrategias.
 */

import { useState, useCallback, useEffect, useMemo } from 'react';
import {
  useBacktest,
  useOptimization,
  OPTIMIZATION_METHODS,
  OBJECTIVE_METRICS,
  type OptimizationMethod,
  type OptimizationParameterRange,
} from '../../integrations/tradloop';
import styles from './StrategyControl.module.css';

export interface OptimizationPanelProps {
  exchange: string;
  symbol: string;
  timeframe: string;
  startDate: string;
  endDate: string;
  /** Callback para aplicar parámetros optimizados en backtest */
  onApplyParams?: (strategyId: string, params: Record<string, number>) => void;
  /** Train/Test split controlado externamente (0-100, null = no mostrar overlay) */
  trainTestSplit?: number | null;
  /** Callback cuando cambia el train/test split */
  onTrainTestSplitChange?: (value: number | null) => void;
}

interface ParameterRangeConfig {
  name: string;
  min: number;
  max: number;
  step: number;
  enabled: boolean;
}

export function OptimizationPanel({
  exchange,
  symbol,
  timeframe,
  startDate,
  endDate,
  onApplyParams,
  trainTestSplit: externalTrainTestSplit,
  onTrainTestSplitChange,
}: OptimizationPanelProps) {
  const { strategies } = useBacktest({ autoLoadStrategies: true });
  const { currentJob, result, isLoading, isRunning, error, runOptimization, cancel, clearResult } =
    useOptimization();

  const [selectedStrategy, setSelectedStrategy] = useState<string>('');
  const [method, setMethod] = useState<OptimizationMethod>('grid');
  const [objectiveMetric, setObjectiveMetric] = useState('sharpe_ratio');
  const [maxIterations, setMaxIterations] = useState(100);
  const [initialCapital, setInitialCapital] = useState(10000);
  const [parameterRanges, setParameterRanges] = useState<ParameterRangeConfig[]>([]);
  // Train/Test split - usar estado externo si está disponible
  const [internalTrainTestSplit, setInternalTrainTestSplit] = useState(70);

  // Usar valor externo si está definido (incluyendo 0), sino usar interno
  const trainTestSplit = externalTrainTestSplit !== null && externalTrainTestSplit !== undefined
    ? externalTrainTestSplit
    : internalTrainTestSplit;

  // Handler para cambio del slider
  const handleTrainTestSplitChange = useCallback((value: number) => {
    if (onTrainTestSplitChange) {
      onTrainTestSplitChange(value);
    } else {
      setInternalTrainTestSplit(value);
    }
  }, [onTrainTestSplitChange]);

  // Obtener estrategia seleccionada
  const strategy = useMemo(
    () => strategies.find((s) => s.id === selectedStrategy),
    [strategies, selectedStrategy]
  );

  // Inicializar rangos de parametros cuando cambia la estrategia
  useEffect(() => {
    if (strategy) {
      const ranges: ParameterRangeConfig[] = strategy.parameters.map((param) => ({
        name: param.name,
        min: param.min_value ?? (param.default as number) / 2,
        max: param.max_value ?? (param.default as number) * 2,
        step: param.step ?? 1,
        enabled: true,
      }));
      setParameterRanges(ranges);
    }
  }, [strategy]);

  const handleRangeChange = useCallback(
    (name: string, field: 'min' | 'max' | 'step' | 'enabled', value: number | boolean) => {
      setParameterRanges((prev) =>
        prev.map((p) => (p.name === name ? { ...p, [field]: value } : p))
      );
    },
    []
  );

  const handleRunOptimization = useCallback(async () => {
    if (!selectedStrategy || !exchange || !symbol) return;

    const enabledParams: OptimizationParameterRange[] = parameterRanges
      .filter((p) => p.enabled)
      .map((p) => ({
        name: p.name,
        min: p.min,
        max: p.max,
        step: p.step,
      }));

    if (enabledParams.length === 0) {
      alert('Selecciona al menos un parametro para optimizar');
      return;
    }

    try {
      await runOptimization({
        strategy_id: selectedStrategy,
        exchange,
        symbol,
        timeframe,
        start_date: startDate,
        end_date: endDate,
        initial_capital: initialCapital,
        method,
        objective_metric: objectiveMetric,
        parameters: enabledParams,
        max_iterations: maxIterations,
        train_split: trainTestSplit / 100, // Convertir a decimal (0.0 - 1.0)
      });
    } catch (err) {
      console.error('Error running optimization:', err);
    }
  }, [
    selectedStrategy,
    exchange,
    symbol,
    timeframe,
    startDate,
    endDate,
    initialCapital,
    method,
    objectiveMetric,
    parameterRanges,
    maxIterations,
    trainTestSplit,
    runOptimization,
  ]);

  const handleCancel = useCallback(async () => {
    await cancel();
  }, [cancel]);

  // Verificar si se puede ejecutar
  const canRun =
    selectedStrategy &&
    exchange &&
    symbol &&
    startDate &&
    endDate &&
    parameterRanges.some((p) => p.enabled) &&
    !isRunning;

  return (
    <div>
      {/* Seleccion de estrategia */}
      <div className={styles.section}>
        <div className={styles.sectionTitle}>Estrategia</div>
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

      {/* Metodo de optimizacion */}
      <div className={styles.section}>
        <div className={styles.sectionTitle}>Metodo</div>
        <div className={styles.methodGrid}>
          {OPTIMIZATION_METHODS.map((m) => (
            <div
              key={m.value}
              className={`${styles.methodCard} ${method === m.value ? styles.selected : ''}`}
              onClick={() => !isRunning && setMethod(m.value)}
            >
              <div className={styles.methodName}>{m.label}</div>
              <div className={styles.methodDescription}>{m.description}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Metrica objetivo */}
      <div className={styles.section}>
        <div className={styles.sectionTitle}>Objetivo</div>
        <select
          className={styles.select}
          value={objectiveMetric}
          onChange={(e) => setObjectiveMetric(e.target.value)}
          disabled={isRunning}
        >
          {OBJECTIVE_METRICS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      {/* Rangos de parametros */}
      {parameterRanges.length > 0 && (
        <div className={styles.section}>
          <div className={styles.sectionTitle}>Parametros a Optimizar</div>
          {parameterRanges.map((param) => (
            <div key={param.name} style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <input
                  type="checkbox"
                  checked={param.enabled}
                  onChange={(e) => handleRangeChange(param.name, 'enabled', e.target.checked)}
                  disabled={isRunning}
                />
                <span style={{ fontSize: 12, fontWeight: 500 }}>{param.name}</span>
              </div>
              {param.enabled && (
                <div className={styles.parameterRange}>
                  <div>
                    <span className={styles.rangeLabel}>Min</span>
                    <input
                      type="number"
                      className={styles.rangeInput}
                      value={param.min}
                      onChange={(e) =>
                        handleRangeChange(param.name, 'min', parseFloat(e.target.value))
                      }
                      disabled={isRunning}
                    />
                  </div>
                  <div>
                    <span className={styles.rangeLabel}>Max</span>
                    <input
                      type="number"
                      className={styles.rangeInput}
                      value={param.max}
                      onChange={(e) =>
                        handleRangeChange(param.name, 'max', parseFloat(e.target.value))
                      }
                      disabled={isRunning}
                    />
                  </div>
                  <div>
                    <span className={styles.rangeLabel}>Step</span>
                    <input
                      type="number"
                      className={styles.rangeInput}
                      value={param.step}
                      onChange={(e) =>
                        handleRangeChange(param.name, 'step', parseFloat(e.target.value))
                      }
                      disabled={isRunning}
                    />
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Configuracion */}
      <div className={styles.section}>
        <div className={styles.sectionTitle}>Configuracion</div>
        <div className={styles.parameterGrid}>
          <div className={styles.parameterGroup}>
            <label className={styles.parameterLabel}>Max Iteraciones</label>
            <input
              type="number"
              className={styles.parameterInput}
              value={maxIterations}
              onChange={(e) => setMaxIterations(parseInt(e.target.value))}
              min={10}
              max={10000}
              step={10}
              disabled={isRunning}
            />
          </div>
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
        </div>
      </div>

      {/* Train/Test Split */}
      <div className={styles.section}>
        <div className={styles.sectionTitle}>Train / Test Split</div>
        <div className={styles.splitControl}>
          <div
            className={styles.splitSliderTrack}
            style={{
              background: `linear-gradient(to right, #22c55e 0%, #22c55e ${trainTestSplit}%, #3b82f6 ${trainTestSplit}%, #3b82f6 100%)`
            }}
          >
            <input
              type="range"
              className={styles.splitSlider}
              min={10}
              max={90}
              value={trainTestSplit}
              onChange={(e) => handleTrainTestSplitChange(parseInt(e.target.value))}
              disabled={isRunning}
            />
          </div>
          <div className={styles.splitLabels}>
            <span className={styles.splitTrain}>Train: {trainTestSplit}%</span>
            <span className={styles.splitTest}>Test: {100 - trainTestSplit}%</span>
          </div>
        </div>
      </div>

      {/* Boton de ejecucion */}
      <div className={styles.section}>
        {!isRunning ? (
          <button
            className={styles.button}
            onClick={handleRunOptimization}
            disabled={!canRun || isLoading}
          >
            {isLoading ? 'Iniciando...' : 'Iniciar Optimizacion'}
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
            <span>{currentJob.progress.message || 'Optimizando...'}</span>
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

          {/* Mejor score */}
          <div className={styles.metric} style={{ marginBottom: 16 }}>
            <div className={styles.metricLabel}>Mejor {result.objective_metric}</div>
            <div className={`${styles.metricValue} ${styles.metricPositive}`}>
              {result.best_score.toFixed(4)}
            </div>
          </div>

          {/* Mejores parametros */}
          <div className={styles.bestParams}>
            <div className={styles.bestParamsTitle}>Mejores Parametros</div>
            <div className={styles.paramsList}>
              {Object.entries(result.best_params).map(([name, value]) => (
                <div key={name} className={styles.paramItem}>
                  <span className={styles.paramName}>{name}:</span>
                  <span className={styles.paramValue}>{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Info adicional */}
          <div className={styles.metricsGrid} style={{ marginTop: 16 }}>
            <div className={styles.metric}>
              <div className={styles.metricLabel}>Metodo</div>
              <div className={styles.metricValue}>{result.method}</div>
            </div>
            <div className={styles.metric}>
              <div className={styles.metricLabel}>Iteraciones</div>
              <div className={styles.metricValue}>{result.iterations}</div>
            </div>
          </div>

          {/* Comparación Train vs Test */}
          {result.train_metrics && result.test_metrics && (
            <div style={{ marginTop: 20 }}>
              <div className={styles.sectionTitle} style={{ marginBottom: 12 }}>
                Validación Train / Test
              </div>

              {/* Tabla de comparación */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 1fr',
                gap: 8,
                fontSize: 11,
                background: 'var(--bg-primary, #11111b)',
                borderRadius: 6,
                padding: 12,
              }}>
                {/* Header */}
                <div style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>Métrica</div>
                <div style={{ fontWeight: 600, color: '#22c55e', textAlign: 'right' }}>Train</div>
                <div style={{ fontWeight: 600, color: '#3b82f6', textAlign: 'right' }}>Test</div>

                {/* Sharpe Ratio */}
                <div style={{ color: 'var(--text-secondary)' }}>Sharpe Ratio</div>
                <div style={{ textAlign: 'right', color: 'var(--text-primary)' }}>
                  {result.train_metrics.sharpe_ratio?.toFixed(2) ?? '-'}
                </div>
                <div style={{
                  textAlign: 'right',
                  color: (result.test_metrics.sharpe_ratio ?? 0) >= (result.train_metrics.sharpe_ratio ?? 0) * 0.7
                    ? '#a6e3a1' : '#f38ba8'
                }}>
                  {result.test_metrics.sharpe_ratio?.toFixed(2) ?? '-'}
                </div>

                {/* Total Return */}
                <div style={{ color: 'var(--text-secondary)' }}>Return %</div>
                <div style={{ textAlign: 'right', color: 'var(--text-primary)' }}>
                  {result.train_metrics.total_return_pct?.toFixed(2) ?? '-'}%
                </div>
                <div style={{
                  textAlign: 'right',
                  color: (result.test_metrics.total_return_pct ?? 0) >= 0 ? '#a6e3a1' : '#f38ba8'
                }}>
                  {result.test_metrics.total_return_pct?.toFixed(2) ?? '-'}%
                </div>

                {/* Win Rate */}
                <div style={{ color: 'var(--text-secondary)' }}>Win Rate</div>
                <div style={{ textAlign: 'right', color: 'var(--text-primary)' }}>
                  {result.train_metrics.win_rate_pct != null
                    ? (result.train_metrics.win_rate_pct as number).toFixed(1)
                    : '-'}%
                </div>
                <div style={{ textAlign: 'right', color: 'var(--text-primary)' }}>
                  {result.test_metrics.win_rate_pct != null
                    ? (result.test_metrics.win_rate_pct as number).toFixed(1)
                    : '-'}%
                </div>

                {/* Max Drawdown */}
                <div style={{ color: 'var(--text-secondary)' }}>Max Drawdown</div>
                <div style={{ textAlign: 'right', color: '#f38ba8' }}>
                  {result.train_metrics.max_drawdown_pct?.toFixed(2) ?? '-'}%
                </div>
                <div style={{ textAlign: 'right', color: '#f38ba8' }}>
                  {result.test_metrics.max_drawdown_pct?.toFixed(2) ?? '-'}%
                </div>

                {/* Total Trades */}
                <div style={{ color: 'var(--text-secondary)' }}>Trades</div>
                <div style={{ textAlign: 'right', color: 'var(--text-primary)' }}>
                  {result.train_metrics.total_trades ?? '-'}
                </div>
                <div style={{ textAlign: 'right', color: 'var(--text-primary)' }}>
                  {result.test_metrics.total_trades ?? '-'}
                </div>
              </div>

              {/* Indicador de Overfitting */}
              {(() => {
                const trainSharpe = result.train_metrics?.sharpe_ratio ?? 0;
                const testSharpe = result.test_metrics?.sharpe_ratio ?? 0;
                const degradation = trainSharpe !== 0 ? ((trainSharpe - testSharpe) / Math.abs(trainSharpe)) * 100 : 0;

                let status: 'good' | 'warning' | 'bad' = 'good';
                let message = '';

                if (testSharpe <= 0 && trainSharpe > 0) {
                  status = 'bad';
                  message = 'Posible overfitting severo - Test negativo';
                } else if (degradation > 50) {
                  status = 'bad';
                  message = `Degradación alta: ${degradation.toFixed(0)}%`;
                } else if (degradation > 30) {
                  status = 'warning';
                  message = `Degradación moderada: ${degradation.toFixed(0)}%`;
                } else {
                  status = 'good';
                  message = 'Buena generalización';
                }

                const colors = {
                  good: { bg: 'rgba(166, 227, 161, 0.15)', border: '#a6e3a1', text: '#a6e3a1' },
                  warning: { bg: 'rgba(249, 226, 175, 0.15)', border: '#f9e2af', text: '#f9e2af' },
                  bad: { bg: 'rgba(243, 139, 168, 0.15)', border: '#f38ba8', text: '#f38ba8' },
                };

                return (
                  <div style={{
                    marginTop: 12,
                    padding: '8px 12px',
                    background: colors[status].bg,
                    border: `1px solid ${colors[status].border}`,
                    borderRadius: 6,
                    fontSize: 11,
                    color: colors[status].text,
                    fontWeight: 500,
                  }}>
                    {message}
                  </div>
                );
              })()}
            </div>
          )}

          {/* Botón para aplicar al backtest */}
          {onApplyParams && (
            <button
              className={styles.button}
              style={{ marginTop: 16 }}
              onClick={() => onApplyParams(selectedStrategy, result.best_params as Record<string, number>)}
            >
              Aplicar al Backtest
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default OptimizationPanel;
