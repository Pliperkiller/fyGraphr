/**
 * Panel de Control de Estrategias
 *
 * Permite ejecutar backtests y optimizaciones de estrategias de trading.
 * Muestra progreso en tiempo real y resultados.
 */

import { useState, useCallback } from 'react';
import { BacktestPanel } from './BacktestPanel';
import { OptimizationPanel } from './OptimizationPanel';
import { PaperTradingPanel } from './PaperTradingPanel';
import type { BacktestTrade, PaperTradingTrade } from '../../integrations/tradloop';
import styles from './StrategyControl.module.css';

type TabType = 'backtest' | 'optimization' | 'paper';

export interface StrategyControlProps {
  /** Exchange seleccionado actualmente */
  exchange: string;
  /** Simbolo seleccionado actualmente */
  symbol: string;
  /** Timeframe seleccionado actualmente */
  timeframe: string;
  /** Fecha inicio del rango de datos */
  startDate?: Date;
  /** Fecha fin del rango de datos */
  endDate?: Date;
  /** Callback cuando hay trades de backtest para mostrar */
  onBacktestTrades?: (trades: BacktestTrade[]) => void;
  /** Callback cuando se selecciona un trade para navegacion */
  onTradeSelect?: (trade: BacktestTrade | null) => void;
  /** Callback cuando hay trades de paper trading */
  onPaperTradingTrades?: (trades: PaperTradingTrade[]) => void;
  /** Clase CSS adicional */
  className?: string;
}

export function StrategyControl({
  exchange,
  symbol,
  timeframe,
  startDate,
  endDate,
  onBacktestTrades,
  onTradeSelect,
  onPaperTradingTrades,
  className,
}: StrategyControlProps) {
  const [activeTab, setActiveTab] = useState<TabType>('backtest');

  // Estado para parámetros preseleccionados desde optimización
  const [preselectedStrategy, setPreselectedStrategy] = useState<string | undefined>();
  const [preselectedParams, setPreselectedParams] = useState<Record<string, number> | undefined>();

  const handleTabClick = useCallback((tab: TabType) => {
    setActiveTab(tab);
  }, []);

  // Callback para aplicar parámetros optimizados al backtest
  const handleApplyOptimizedParams = useCallback((strategyId: string, params: Record<string, number>) => {
    setPreselectedStrategy(strategyId);
    setPreselectedParams(params);
    setActiveTab('backtest');
  }, []);

  // Formatear fechas para la API
  const startDateStr = startDate?.toISOString() || '';
  const endDateStr = endDate?.toISOString() || '';

  return (
    <div className={`${styles.container} ${className || ''}`}>
      {/* Tabs */}
      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${activeTab === 'backtest' ? styles.active : ''}`}
          onClick={() => handleTabClick('backtest')}
        >
          Backtest
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'optimization' ? styles.active : ''}`}
          onClick={() => handleTabClick('optimization')}
        >
          Optimizar
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'paper' ? styles.active : ''}`}
          onClick={() => handleTabClick('paper')}
        >
          Paper Trading
        </button>
      </div>

      {/* Content - Todos los paneles se mantienen montados para preservar estado */}
      <div className={styles.content}>
        <div className={`${styles.tabPanel} ${activeTab === 'backtest' ? styles.tabPanelActive : ''}`}>
          <BacktestPanel
            exchange={exchange}
            symbol={symbol}
            timeframe={timeframe}
            startDate={startDateStr}
            endDate={endDateStr}
            onTradesLoaded={onBacktestTrades}
            onTradeSelect={onTradeSelect}
            preselectedStrategy={preselectedStrategy}
            preselectedParams={preselectedParams}
          />
        </div>
        <div className={`${styles.tabPanel} ${activeTab === 'optimization' ? styles.tabPanelActive : ''}`}>
          <OptimizationPanel
            exchange={exchange}
            symbol={symbol}
            timeframe={timeframe}
            startDate={startDateStr}
            endDate={endDateStr}
            onApplyParams={handleApplyOptimizedParams}
          />
        </div>
        <div className={`${styles.tabPanel} ${activeTab === 'paper' ? styles.tabPanelActive : ''}`}>
          <PaperTradingPanel
            exchange={exchange}
            symbol={symbol}
            timeframe={timeframe}
            onTradesUpdate={onPaperTradingTrades}
          />
        </div>
      </div>
    </div>
  );
}

export default StrategyControl;
