/**
 * Panel de navegacion de trades
 *
 * Se muestra debajo del grafico de velas cuando hay un backtest activo.
 * Permite navegar entre trades y ver sus detalles.
 */

import { useCallback } from 'react';
import type { BacktestTrade } from '../../integrations/tradloop';
import styles from './TradeNavigatorPanel.module.css';

export interface TradeNavigatorPanelProps {
  trades: BacktestTrade[];
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  onReset: () => void;
}

export function TradeNavigatorPanel({
  trades,
  selectedIndex,
  onSelectIndex,
  onReset,
}: TradeNavigatorPanelProps) {
  const totalTrades = trades.length;
  const currentTrade = selectedIndex >= 0 ? trades[selectedIndex] : null;

  const handlePrevTrade = useCallback(() => {
    if (totalTrades === 0) return;
    if (selectedIndex <= 0) {
      onSelectIndex(totalTrades - 1);
    } else {
      onSelectIndex(selectedIndex - 1);
    }
  }, [totalTrades, selectedIndex, onSelectIndex]);

  const handleNextTrade = useCallback(() => {
    if (totalTrades === 0) return;
    if (selectedIndex >= totalTrades - 1 || selectedIndex < 0) {
      onSelectIndex(0);
    } else {
      onSelectIndex(selectedIndex + 1);
    }
  }, [totalTrades, selectedIndex, onSelectIndex]);

  // Formatters
  const formatPercent = (value: number | null | undefined) => {
    if (value === null || value === undefined || isNaN(value)) return 'N/A';
    return `${(value * 100).toFixed(2)}%`;
  };

  const formatNumber = (value: number | null | undefined) => {
    if (value === null || value === undefined || isNaN(value)) return 'N/A';
    return value.toFixed(2);
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.title}>NAVEGAR TRADES</span>
        <button className={styles.resetButton} onClick={onReset}>
          Restablecer
        </button>
      </div>

      <div className={styles.content}>
        {/* Navigation controls */}
        <div className={styles.navigation}>
          <button
            className={styles.navButton}
            onClick={handlePrevTrade}
            disabled={totalTrades === 0}
          >
            ←
          </button>
          <div className={styles.counter}>
            {selectedIndex >= 0 ? (
              <span>Trade {selectedIndex + 1} / {totalTrades}</span>
            ) : (
              <span className={styles.counterMuted}>-- / {totalTrades}</span>
            )}
          </div>
          <button
            className={styles.navButton}
            onClick={handleNextTrade}
            disabled={totalTrades === 0}
          >
            →
          </button>
        </div>

        {/* Trade details */}
        {currentTrade ? (
          <div className={styles.tradeDetails}>
            <div className={styles.tradeHeader}>
              <span
                className={`${styles.positionType} ${
                  currentTrade.position_type === 'LONG' ? styles.long : styles.short
                }`}
              >
                {currentTrade.position_type}
              </span>
              <span
                className={`${styles.pnl} ${
                  currentTrade.pnl >= 0 ? styles.positive : styles.negative
                }`}
              >
                {currentTrade.pnl >= 0 ? '+' : ''}
                {formatNumber(currentTrade.pnl)} ({currentTrade.pnl >= 0 ? '+' : ''}
                {formatPercent(currentTrade.return_pct / 100)})
              </span>
            </div>
            <div className={styles.tradeInfo}>
              <div className={styles.infoRow}>
                <span className={styles.infoLabel}>Entrada:</span>
                <span className={styles.infoValue}>
                  {formatNumber(currentTrade.entry_price)} @{' '}
                  {new Date(currentTrade.entry_time).toLocaleString()}
                </span>
              </div>
              <div className={styles.infoRow}>
                <span className={styles.infoLabel}>Salida:</span>
                <span className={styles.infoValue}>
                  {formatNumber(currentTrade.exit_price)} @{' '}
                  {new Date(currentTrade.exit_time).toLocaleString()}
                </span>
              </div>
              <div className={styles.infoRow}>
                <span className={styles.infoLabel}>Cantidad:</span>
                <span className={styles.infoValue}>{currentTrade.quantity}</span>
              </div>
              <div className={styles.infoRow}>
                <span className={styles.infoLabel}>Razon:</span>
                <span className={styles.infoValue}>{currentTrade.reason || 'N/A'}</span>
              </div>
              {/* Detalles de comisiones */}
              {currentTrade.commission_total !== undefined && (
                <>
                  <div className={styles.commissionDivider} />
                  <div className={styles.infoRow}>
                    <span className={styles.infoLabel}>Comisión Total:</span>
                    <span className={`${styles.infoValue} ${styles.commissionValue}`}>
                      -{formatNumber(currentTrade.commission_total)}
                    </span>
                  </div>
                  <div className={styles.commissionDetails}>
                    <div className={styles.commissionItem}>
                      <span className={styles.commissionLabel}>
                        Entrada ({currentTrade.commission_entry_type}):
                      </span>
                      <span className={styles.commissionAmount}>
                        -{formatNumber(currentTrade.commission_entry)}
                      </span>
                    </div>
                    <div className={styles.commissionItem}>
                      <span className={styles.commissionLabel}>
                        Salida ({currentTrade.commission_exit_type}):
                      </span>
                      <span className={styles.commissionAmount}>
                        -{formatNumber(currentTrade.commission_exit)}
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className={styles.noTradeSelected}>
            Usa las flechas para navegar entre trades
          </div>
        )}
      </div>
    </div>
  );
}

export default TradeNavigatorPanel;
