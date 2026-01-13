import { useRef } from 'react';
import type { IndicatorType, Theme } from '../../types';
import styles from './Controls.module.css';

interface ChartToolbarProps {
  symbol: string;
  onFileLoad: (file: File) => void;
  onIndicatorAdd: (type: IndicatorType) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitContent: () => void;
  onExportConfig: () => void;
  onImportConfig: (file: File) => void;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  onToggleTrades?: () => void;
  tradesActive?: boolean;
  tradesCount?: number;
}

const indicators: { type: IndicatorType; label: string }[] = [
  { type: 'ema', label: 'EMA' },
  { type: 'sma', label: 'SMA' },
  { type: 'rsi', label: 'RSI' },
  { type: 'macd', label: 'MACD' },
  { type: 'bollinger', label: 'BB' },
];

export function ChartToolbar({
  symbol,
  onFileLoad,
  onIndicatorAdd,
  onZoomIn,
  onZoomOut,
  onFitContent,
  onExportConfig,
  onImportConfig,
  theme,
  onThemeChange,
  onToggleTrades,
  tradesActive,
  tradesCount,
}: ChartToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const configInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileLoad(file);
      e.target.value = '';
    }
  };

  const handleConfigChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportConfig(file);
      e.target.value = '';
    }
  };

  return (
    <div className={styles.toolbar}>
      <div className={styles.section}>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          onChange={handleFileChange}
          className={styles.hiddenInput}
        />
        <button
          className={styles.button}
          onClick={() => fileInputRef.current?.click()}
          title="Cargar CSV"
        >
          Cargar CSV
        </button>
        {symbol && <span className={styles.symbol}>{symbol}</span>}
      </div>

      <div className={styles.section}>
        <span className={styles.label}>Indicadores:</span>
        {indicators.map((ind) => (
          <button
            key={ind.type}
            className={styles.indicatorButton}
            onClick={() => onIndicatorAdd(ind.type)}
            title={`Agregar ${ind.label}`}
          >
            {ind.label}
          </button>
        ))}
      </div>

      <div className={styles.section}>
        <button className={styles.iconButton} onClick={onZoomIn} title="Zoom In">
          +
        </button>
        <button className={styles.iconButton} onClick={onZoomOut} title="Zoom Out">
          −
        </button>
        <button className={styles.iconButton} onClick={onFitContent} title="Ajustar">
          ⊡
        </button>
      </div>

      <div className={styles.section}>
        <button
          className={styles.button}
          onClick={() => onThemeChange(theme === 'dark' ? 'light' : 'dark')}
          title="Cambiar tema"
        >
          {theme === 'dark' ? 'Claro' : 'Oscuro'}
        </button>
      </div>

      {onToggleTrades && (
        <div className={styles.section}>
          <button
            className={`${styles.button} ${tradesActive ? styles.active : ''}`}
            onClick={onToggleTrades}
            title="Ver trades de Trad-loop"
          >
            Trades{tradesCount ? ` (${tradesCount})` : ''}
          </button>
        </div>
      )}

      <div className={styles.section}>
        <button className={styles.button} onClick={onExportConfig} title="Exportar config">
          Exportar
        </button>
        <input
          ref={configInputRef}
          type="file"
          accept=".json"
          onChange={handleConfigChange}
          className={styles.hiddenInput}
        />
        <button
          className={styles.button}
          onClick={() => configInputRef.current?.click()}
          title="Importar config"
        >
          Importar
        </button>
      </div>
    </div>
  );
}
