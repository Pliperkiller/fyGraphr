import type { IndicatorConfig } from '../../types';
import styles from './ActiveIndicatorsList.module.css';

interface ActiveIndicatorsListProps {
  indicators: IndicatorConfig[];
  onEdit: (indicator: IndicatorConfig) => void;
  onRemove: (id: string) => void;
  onToggleVisibility: (id: string) => void;
}

const TYPE_LABELS: Record<string, string> = {
  ema: 'EMA',
  sma: 'SMA',
  rsi: 'RSI',
  macd: 'MACD',
  bollinger: 'BB',
  atr: 'ATR',
  stochastic: 'Stoch',
};

function formatParams(type: string, params: Record<string, number>): string {
  switch (type) {
    case 'ema':
    case 'sma':
    case 'rsi':
    case 'atr':
      return `(${params.period})`;
    case 'macd':
      return `(${params.fast},${params.slow},${params.signal})`;
    case 'bollinger':
      return `(${params.period},${params.stdDev})`;
    case 'stochastic':
      return `(${params.period},${params.smoothK},${params.smoothD})`;
    default:
      return '';
  }
}

export function ActiveIndicatorsList({
  indicators,
  onEdit,
  onRemove,
  onToggleVisibility,
}: ActiveIndicatorsListProps) {
  if (indicators.length === 0) return null;

  return (
    <div className={styles.list}>
      {indicators.map((ind) => (
        <div key={ind.id} className={styles.item} data-visible={ind.visible}>
          <div
            className={styles.colorDot}
            style={{ backgroundColor: ind.color }}
          />
          <span
            className={styles.label}
            onClick={() => onEdit(ind)}
            title="Click para editar parámetros"
          >
            {TYPE_LABELS[ind.type]}{formatParams(ind.type, ind.params)}
          </span>
          <div className={styles.actions}>
            <button
              className={styles.actionButton}
              onClick={() => onToggleVisibility(ind.id)}
              title={ind.visible ? 'Ocultar' : 'Mostrar'}
            >
              {ind.visible ? '👁' : '👁‍🗨'}
            </button>
            <button
              className={styles.actionButton}
              onClick={() => onEdit(ind)}
              title="Editar"
            >
              ✏️
            </button>
            <button
              className={styles.actionButton}
              onClick={() => onRemove(ind.id)}
              title="Eliminar"
            >
              ×
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
