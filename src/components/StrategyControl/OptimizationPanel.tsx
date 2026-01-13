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
