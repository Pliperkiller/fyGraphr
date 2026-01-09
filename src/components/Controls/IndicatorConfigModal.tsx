import { useState, useEffect } from 'react';
import type { IndicatorType, IndicatorConfig } from '../../types';
import { INDICATOR_DEFAULTS, DEFAULT_INDICATOR_COLORS } from '../../types';
import styles from './IndicatorConfigModal.module.css';

interface IndicatorConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (config: Omit<IndicatorConfig, 'id'>) => void;
  indicatorType: IndicatorType | null;
  editingIndicator?: IndicatorConfig | null;
}

const INDICATOR_LABELS: Record<IndicatorType, string> = {
  ema: 'EMA (Media Móvil Exponencial)',
  sma: 'SMA (Media Móvil Simple)',
  rsi: 'RSI (Índice de Fuerza Relativa)',
  macd: 'MACD',
  bollinger: 'Bandas de Bollinger',
  atr: 'ATR (Average True Range)',
  stochastic: 'Estocástico',
};

export function IndicatorConfigModal({
  isOpen,
  onClose,
  onSave,
  indicatorType,
  editingIndicator,
}: IndicatorConfigModalProps) {
  const [params, setParams] = useState<Record<string, number>>({});
  const [color, setColor] = useState('#2196F3');

  useEffect(() => {
    if (editingIndicator) {
      setParams(editingIndicator.params);
      setColor(editingIndicator.color || DEFAULT_INDICATOR_COLORS[editingIndicator.type]);
    } else if (indicatorType) {
      setParams({ ...INDICATOR_DEFAULTS[indicatorType] });
      setColor(DEFAULT_INDICATOR_COLORS[indicatorType]);
    }
  }, [indicatorType, editingIndicator]);

  if (!isOpen || !indicatorType) return null;

  const handleParamChange = (key: string, value: string) => {
    const numValue = parseFloat(value);
    if (!isNaN(numValue) && numValue > 0) {
      setParams((prev) => ({ ...prev, [key]: numValue }));
    }
  };

  const handleSave = () => {
    onSave({
      type: indicatorType,
      params,
      visible: true,
      color,
      location: indicatorType === 'ema' || indicatorType === 'sma' || indicatorType === 'bollinger' ? 'overlay' : 'panel',
    });
    onClose();
  };

  const renderParams = () => {
    switch (indicatorType) {
      case 'ema':
      case 'sma':
        return (
          <div className={styles.field}>
            <label>Período</label>
            <input
              type="number"
              value={params.period || ''}
              onChange={(e) => handleParamChange('period', e.target.value)}
              min="1"
              max="500"
            />
          </div>
        );

      case 'rsi':
        return (
          <>
            <div className={styles.field}>
              <label>Período</label>
              <input
                type="number"
                value={params.period || ''}
                onChange={(e) => handleParamChange('period', e.target.value)}
                min="1"
                max="100"
              />
            </div>
            <div className={styles.field}>
              <label>Sobrecompra</label>
              <input
                type="number"
                value={params.overbought || 70}
                onChange={(e) => handleParamChange('overbought', e.target.value)}
                min="50"
                max="100"
              />
            </div>
            <div className={styles.field}>
              <label>Sobreventa</label>
              <input
                type="number"
                value={params.oversold || 30}
                onChange={(e) => handleParamChange('oversold', e.target.value)}
                min="0"
                max="50"
              />
            </div>
          </>
        );

      case 'macd':
        return (
          <>
            <div className={styles.field}>
              <label>Período Rápido</label>
              <input
                type="number"
                value={params.fast || ''}
                onChange={(e) => handleParamChange('fast', e.target.value)}
                min="1"
                max="100"
              />
            </div>
            <div className={styles.field}>
              <label>Período Lento</label>
              <input
                type="number"
                value={params.slow || ''}
                onChange={(e) => handleParamChange('slow', e.target.value)}
                min="1"
                max="200"
              />
            </div>
            <div className={styles.field}>
              <label>Señal</label>
              <input
                type="number"
                value={params.signal || ''}
                onChange={(e) => handleParamChange('signal', e.target.value)}
                min="1"
                max="100"
              />
            </div>
          </>
        );

      case 'bollinger':
        return (
          <>
            <div className={styles.field}>
              <label>Período</label>
              <input
                type="number"
                value={params.period || ''}
                onChange={(e) => handleParamChange('period', e.target.value)}
                min="1"
                max="200"
              />
            </div>
            <div className={styles.field}>
              <label>Desviación Estándar</label>
              <input
                type="number"
                value={params.stdDev || ''}
                onChange={(e) => handleParamChange('stdDev', e.target.value)}
                min="0.5"
                max="5"
                step="0.1"
              />
            </div>
          </>
        );

      case 'atr':
        return (
          <div className={styles.field}>
            <label>Período</label>
            <input
              type="number"
              value={params.period || ''}
              onChange={(e) => handleParamChange('period', e.target.value)}
              min="1"
              max="100"
            />
          </div>
        );

      case 'stochastic':
        return (
          <>
            <div className={styles.field}>
              <label>Período %K</label>
              <input
                type="number"
                value={params.period || ''}
                onChange={(e) => handleParamChange('period', e.target.value)}
                min="1"
                max="100"
              />
            </div>
            <div className={styles.field}>
              <label>Suavizado %K</label>
              <input
                type="number"
                value={params.smoothK || ''}
                onChange={(e) => handleParamChange('smoothK', e.target.value)}
                min="1"
                max="20"
              />
            </div>
            <div className={styles.field}>
              <label>Suavizado %D</label>
              <input
                type="number"
                value={params.smoothD || ''}
                onChange={(e) => handleParamChange('smoothD', e.target.value)}
                min="1"
                max="20"
              />
            </div>
          </>
        );

      default:
        return null;
    }
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h3>{editingIndicator ? 'Editar' : 'Agregar'} {INDICATOR_LABELS[indicatorType]}</h3>
          <button className={styles.closeButton} onClick={onClose}>×</button>
        </div>

        <div className={styles.content}>
          {renderParams()}

          <div className={styles.field}>
            <label>Color</label>
            <div className={styles.colorInput}>
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
              <span>{color}</span>
            </div>
          </div>
        </div>

        <div className={styles.footer}>
          <button className={styles.cancelButton} onClick={onClose}>
            Cancelar
          </button>
          <button className={styles.saveButton} onClick={handleSave}>
            {editingIndicator ? 'Guardar' : 'Agregar'}
          </button>
        </div>
      </div>
    </div>
  );
}
