import { useRef, useEffect, useCallback, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { Time } from 'lightweight-charts';
import { CandlestickChart, type CandlestickChartRef, type OHLCVCrosshairData } from '../CandlestickChart';
import { RSIPanel } from '../IndicatorPanels/RSIPanel';
import { MACDPanel } from '../IndicatorPanels/MACDPanel';
import { AnnotationToolbar, AnnotationEditor, AnnotationsList } from '../Annotations';
import { ChartToolbar, IndicatorConfigModal, ActiveIndicatorsList } from '../Controls';
import { useChartData, useIndicators, useAnnotations, usePersistence } from '../../hooks';
import type {
  Theme,
  ThemeColors,
  IndicatorConfig,
  IndicatorType,
  ChartConfig,
  IndicatorResult,
  MACDResult,
  BollingerResult,
  OHLCVData,
  LineAnnotation,
  MarkerAnnotation,
  TextAnnotation,
} from '../../types';
import { DARK_THEME, LIGHT_THEME } from '../../types';
import styles from './TradingChart.module.css';

interface TradingChartProps {
  initialData?: OHLCVData[];
  initialConfig?: Partial<ChartConfig>;
  onConfigChange?: (config: ChartConfig) => void;
  className?: string;
}

export function TradingChart({
  initialData,
  initialConfig,
  onConfigChange,
  className,
}: TradingChartProps) {
  const chartRef = useRef<CandlestickChartRef>(null);
  const dataLoadedRef = useRef(false);
  const isUpdatingPreviewRef = useRef(false);

  const [theme, setTheme] = useState<Theme>(initialConfig?.theme || 'dark');
  const [symbol, setSymbol] = useState(initialConfig?.symbol || '');
  const [indicators, setIndicators] = useState<IndicatorConfig[]>(initialConfig?.indicators || []);
  const [crosshairData, setCrosshairData] = useState<OHLCVCrosshairData | null>(null);

  // Modal de indicadores
  const [modalOpen, setModalOpen] = useState(false);
  const [modalIndicatorType, setModalIndicatorType] = useState<IndicatorType | null>(null);
  const [editingIndicator, setEditingIndicator] = useState<IndicatorConfig | null>(null);

  // Editor de anotaciones
  const [showAnnotationEditor, setShowAnnotationEditor] = useState(false);

  const themeColors: ThemeColors = theme === 'dark' ? DARK_THEME : LIGHT_THEME;

  const { data, candleData, volumeData, hasVolume, isLoading, error, loadCSV, setData } = useChartData(themeColors);
  const calculatedIndicators = useIndicators(data, indicators);
  const {
    annotations,
    activeTool,
    selectedId,
    pendingPoint,
    setActiveTool,
    addLine,
    updateLine,
    addMarker,
    updateMarker,
    addRectangle,
    addText,
    updateText,
    selectAnnotation,
    removeSelected,
    removeAnnotation,
    setPendingPoint,
    clearAll: clearAnnotations,
    setAnnotations,
  } = useAnnotations(initialConfig?.annotations);

  const { exportConfig, importConfig } = usePersistence({
    symbol,
    timeframe: initialConfig?.timeframe || '1h',
  });

  // Cargar datos iniciales
  useEffect(() => {
    if (initialData?.length) {
      setData(initialData);
    }
  }, [initialData, setData]);

  // Actualizar chart cuando cambian los datos - solo una vez
  useEffect(() => {
    if (chartRef.current && candleData.length > 0 && !dataLoadedRef.current) {
      chartRef.current.setCandleData(candleData);
      if (hasVolume) {
        chartRef.current.setVolumeData(volumeData);
      }
      chartRef.current.fitContent();
      dataLoadedRef.current = true;
    }
  }, [candleData, volumeData, hasVolume]);

  // Actualizar datos sin resetear vista
  useEffect(() => {
    if (chartRef.current && candleData.length > 0 && dataLoadedRef.current) {
      chartRef.current.setCandleData(candleData);
      if (hasVolume) {
        chartRef.current.setVolumeData(volumeData);
      }
    }
  }, [candleData, volumeData, hasVolume]);

  // Actualizar overlays (EMA, SMA, Bollinger Bands)
  useEffect(() => {
    if (!chartRef.current) return;

    calculatedIndicators
      .filter((ind) => ind.type === 'ema' || ind.type === 'sma')
      .forEach((ind) => {
        const lineData = (ind.data as IndicatorResult[]).map((d) => ({
          time: d.time,
          value: d.value,
        }));
        chartRef.current?.setLineData(ind.id, lineData, ind.color);
      });

    // Bollinger Bands - draw 3 lines
    calculatedIndicators
      .filter((ind) => ind.type === 'bollinger')
      .forEach((ind) => {
        const bbData = ind.data as BollingerResult[];
        const baseColor = ind.color;

        // Upper band
        const upperData = bbData.map((d) => ({ time: d.time, value: d.upper }));
        chartRef.current?.setLineData(`${ind.id}-upper`, upperData, baseColor, 1);

        // Middle band (SMA)
        const middleData = bbData.map((d) => ({ time: d.time, value: d.middle }));
        chartRef.current?.setLineData(`${ind.id}-middle`, middleData, baseColor, 2);

        // Lower band
        const lowerData = bbData.map((d) => ({ time: d.time, value: d.lower }));
        chartRef.current?.setLineData(`${ind.id}-lower`, lowerData, baseColor, 1);
      });
  }, [calculatedIndicators]);

  // Sincronizar price lines con anotaciones horizontales
  useEffect(() => {
    if (!chartRef.current) return;

    // Limpiar líneas existentes
    chartRef.current.clearAllPriceLines();

    // Añadir líneas horizontales
    const lines = annotations.lines || [];
    lines
      .filter((line) => line.type === 'horizontal')
      .forEach((line) => {
        // Resaltar línea seleccionada
        const isSelected = selectedId === line.id;
        const lineWidth = isSelected ? Math.min(line.lineWidth + 1, 4) : line.lineWidth;
        const color = isSelected ? '#00E5FF' : line.color;

        chartRef.current?.addPriceLine(
          line.id,
          line.startPoint.price,
          color,
          lineWidth,
          line.lineStyle === 'dashed' ? 2 : line.lineStyle === 'dotted' ? 3 : 0,
          line.label
        );
      });
  }, [annotations.lines, selectedId]);

  // Sincronizar marcadores - deshabilitado temporalmente (API v5 incompatible)
  // TODO: Implementar marcadores con overlay HTML o plugin
  // useEffect(() => {
  //   if (!chartRef.current) return;
  //   const markers = annotations.markers || [];
  //   chartRef.current.setMarkers(markers);
  // }, [annotations.markers]);

  // Track de IDs de líneas de tendencia para limpiar cuando se eliminen
  const trendLineIdsRef = useRef<Set<string>>(new Set());

  // Sincronizar líneas de tendencia (diagonales) usando LineSeries
  useEffect(() => {
    if (!chartRef.current) return;

    const lines = annotations.lines || [];
    const currentIds = new Set<string>();

    lines
      .filter((line) => line.type === 'diagonal' && line.endPoint)
      .forEach((line) => {
        currentIds.add(line.id);

        // Asegurar que los puntos estén en orden cronológico
        const start = line.startPoint;
        const end = line.endPoint!;
        const t1 = start.time as number;
        const t2 = end.time as number;

        // No dibujar si es el mismo timestamp
        if (t1 === t2) return;

        const lineData = t1 < t2
          ? [
              { time: start.time, value: start.price },
              { time: end.time, value: end.price },
            ]
          : [
              { time: end.time, value: end.price },
              { time: start.time, value: start.price },
            ];

        // Resaltar línea seleccionada
        const isSelected = selectedId === line.id;
        const lineWidth = isSelected ? Math.min(line.lineWidth + 1, 4) : line.lineWidth;
        const color = isSelected ? '#00E5FF' : line.color;

        chartRef.current?.setLineData(`trend-${line.id}`, lineData, color, lineWidth);
      });

    // Eliminar líneas que ya no existen
    trendLineIdsRef.current.forEach((id) => {
      if (!currentIds.has(id)) {
        chartRef.current?.removeLine(`trend-${id}`);
      }
    });

    trendLineIdsRef.current = currentIds;
  }, [annotations.lines, selectedId]);

  // Generar configuración actual
  const getCurrentConfig = useCallback((): ChartConfig => {
    return {
      version: '1.0.0',
      symbol,
      timeframe: initialConfig?.timeframe || '1h',
      theme,
      indicators,
      annotations,
    };
  }, [symbol, theme, indicators, annotations, initialConfig?.timeframe]);

  // Notificar cambios de configuración
  useEffect(() => {
    if (onConfigChange) {
      onConfigChange(getCurrentConfig());
    }
  }, [getCurrentConfig, onConfigChange]);

  // Handlers
  const handleFileLoad = useCallback(async (file: File) => {
    dataLoadedRef.current = false;
    await loadCSV(file);
    const name = file.name.replace('.csv', '').toUpperCase();
    setSymbol(name);
  }, [loadCSV]);

  const handleIndicatorAdd = useCallback((type: IndicatorType) => {
    setModalIndicatorType(type);
    setEditingIndicator(null);
    setModalOpen(true);
  }, []);

  const handleIndicatorSave = useCallback((config: Omit<IndicatorConfig, 'id'>) => {
    if (editingIndicator) {
      // Editar indicador existente
      setIndicators((prev) =>
        prev.map((ind) =>
          ind.id === editingIndicator.id ? { ...ind, ...config } : ind
        )
      );
      // Si es EMA/SMA, eliminar la línea anterior para que se redibuje
      if (config.type === 'ema' || config.type === 'sma') {
        chartRef.current?.removeLine(editingIndicator.id);
      }
    } else {
      // Nuevo indicador
      const newIndicator: IndicatorConfig = {
        ...config,
        id: uuidv4(),
      };
      setIndicators((prev) => [...prev, newIndicator]);
    }
  }, [editingIndicator]);

  const handleIndicatorEdit = useCallback((indicator: IndicatorConfig) => {
    setModalIndicatorType(indicator.type);
    setEditingIndicator(indicator);
    setModalOpen(true);
  }, []);

  const handleIndicatorRemove = useCallback((id: string) => {
    const indicator = indicators.find((ind) => ind.id === id);
    if (indicator) {
      if (indicator.type === 'ema' || indicator.type === 'sma') {
        chartRef.current?.removeLine(id);
      } else if (indicator.type === 'bollinger') {
        // Remove all 3 Bollinger lines
        chartRef.current?.removeLine(`${id}-upper`);
        chartRef.current?.removeLine(`${id}-middle`);
        chartRef.current?.removeLine(`${id}-lower`);
      }
    }
    setIndicators((prev) => prev.filter((ind) => ind.id !== id));
  }, [indicators]);

  const handleIndicatorToggleVisibility = useCallback((id: string) => {
    setIndicators((prev) =>
      prev.map((ind) =>
        ind.id === id ? { ...ind, visible: !ind.visible } : ind
      )
    );
  }, []);

  const handleZoomIn = useCallback(() => {
    chartRef.current?.zoomIn();
  }, []);

  const handleZoomOut = useCallback(() => {
    chartRef.current?.zoomOut();
  }, []);

  const handleFitContent = useCallback(() => {
    chartRef.current?.fitContent();
  }, []);

  const handleExportConfig = useCallback(() => {
    exportConfig(getCurrentConfig());
  }, [exportConfig, getCurrentConfig]);

  const handleImportConfig = useCallback(async (file: File) => {
    try {
      const config = await importConfig(file);
      setTheme(config.theme);
      setIndicators(config.indicators);
      setAnnotations(config.annotations);
      if (config.symbol) setSymbol(config.symbol);
    } catch (e) {
      console.error('Failed to import config:', e);
    }
  }, [importConfig, setAnnotations]);

  const handleCrosshairMove = useCallback((data: OHLCVCrosshairData | null) => {
    setCrosshairData(data);

    // Prevenir recursión infinita
    if (isUpdatingPreviewRef.current) {
      return;
    }

    // Preview de línea de tendencia mientras se dibuja
    if (pendingPoint && activeTool === 'diagonal' && data && chartRef.current) {
      const t1 = pendingPoint.time as number;
      const t2 = data.time as number;

      // No dibujar si es el mismo timestamp
      if (t1 === t2) {
        return;
      }

      const previewData = t1 < t2
        ? [
            { time: pendingPoint.time, value: pendingPoint.price },
            { time: data.time, value: data.price },
          ]
        : [
            { time: data.time, value: data.price },
            { time: pendingPoint.time, value: pendingPoint.price },
          ];

      isUpdatingPreviewRef.current = true;
      chartRef.current.setLineData('preview-trend', previewData, '#FFEB3B80', 1);
      isUpdatingPreviewRef.current = false;
    } else if (chartRef.current && !pendingPoint) {
      // Limpiar preview cuando no hay punto pendiente
      isUpdatingPreviewRef.current = true;
      chartRef.current.removeLine('preview-trend');
      isUpdatingPreviewRef.current = false;
    }
  }, [pendingPoint, activeTool]);

  const handleChartClick = useCallback((time: Time, price: number) => {
    const point = { time, price };

    switch (activeTool) {
      case 'horizontal':
        addLine('horizontal', point);
        break;

      case 'vertical':
        addLine('vertical', point);
        break;

      case 'diagonal':
      case 'rectangle':
        // Two-click tools: first click sets start, second sets end
        if (pendingPoint) {
          const t1 = pendingPoint.time as number;
          const t2 = time as number;

          // No permitir mismo timestamp
          if (t1 === t2) {
            return;
          }

          if (activeTool === 'diagonal') {
            addLine('diagonal', pendingPoint, point);
            // Limpiar línea de preview
            chartRef.current?.removeLine('preview-trend');
          } else {
            addRectangle(pendingPoint, point);
          }
          setPendingPoint(null);
        } else {
          setPendingPoint(point);
        }
        break;

      case 'marker':
        addMarker(time, price);
        break;

      case 'text':
        const text = window.prompt('Ingresa el texto:');
        if (text) {
          addText(time, price, text);
        }
        break;

      case 'select':
        // Selection mode - could detect if click is near an annotation
        selectAnnotation(null);
        break;
    }
  }, [activeTool, pendingPoint, addLine, addMarker, addRectangle, addText, setPendingPoint, selectAnnotation]);

  // Formatear números
  const formatPrice = (price: number) => {
    if (price >= 1000) return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return price.toFixed(price < 1 ? 6 : 2);
  };

  const formatVolume = (volume: number) => {
    if (volume >= 1e9) return (volume / 1e9).toFixed(2) + 'B';
    if (volume >= 1e6) return (volume / 1e6).toFixed(2) + 'M';
    if (volume >= 1e3) return (volume / 1e3).toFixed(2) + 'K';
    return volume.toFixed(2);
  };

  // Obtener datos de indicadores para paneles
  const rsiData = calculatedIndicators.find((ind) => ind.type === 'rsi' && indicators.find((i) => i.id === ind.id)?.visible);
  const macdData = calculatedIndicators.find((ind) => ind.type === 'macd' && indicators.find((i) => i.id === ind.id)?.visible);

  // Obtener anotación seleccionada para el editor
  const getSelectedAnnotation = useCallback((): LineAnnotation | MarkerAnnotation | TextAnnotation | null => {
    if (!selectedId) return null;

    const lines = annotations.lines || [];
    const markers = annotations.markers || [];
    const texts = annotations.texts || [];

    const line = lines.find((l) => l.id === selectedId);
    if (line) return line;

    const marker = markers.find((m) => m.id === selectedId);
    if (marker) return marker;

    const text = texts.find((t) => t.id === selectedId);
    if (text) return text;

    return null;
  }, [selectedId, annotations]);

  const handleAnnotationUpdate = useCallback((id: string, updates: Partial<LineAnnotation | MarkerAnnotation | TextAnnotation>) => {
    const lines = annotations.lines || [];
    const markers = annotations.markers || [];
    const texts = annotations.texts || [];

    // Determine which type of annotation to update
    if (lines.some((l) => l.id === id)) {
      updateLine(id, updates as Partial<LineAnnotation>);
    } else if (markers.some((m) => m.id === id)) {
      updateMarker(id, updates as Partial<MarkerAnnotation>);
    } else if (texts.some((t) => t.id === id)) {
      updateText(id, updates as Partial<TextAnnotation>);
    }
  }, [annotations, updateLine, updateMarker, updateText]);

  // Abrir editor de anotaciones (double-click)
  const handleAnnotationEdit = useCallback((id: string) => {
    selectAnnotation(id);
    setShowAnnotationEditor(true);
  }, [selectAnnotation]);

  // Renombrar anotación
  const handleAnnotationRename = useCallback((id: string, newLabel: string) => {
    handleAnnotationUpdate(id, { label: newLabel });
  }, [handleAnnotationUpdate]);

  return (
    <div className={`${styles.container} ${className || ''}`} data-theme={theme}>
      <ChartToolbar
        symbol={symbol}
        onFileLoad={handleFileLoad}
        onIndicatorAdd={handleIndicatorAdd}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onFitContent={handleFitContent}
        onExportConfig={handleExportConfig}
        onImportConfig={handleImportConfig}
        theme={theme}
        onThemeChange={setTheme}
      />

      <ActiveIndicatorsList
        indicators={indicators}
        onEdit={handleIndicatorEdit}
        onRemove={handleIndicatorRemove}
        onToggleVisibility={handleIndicatorToggleVisibility}
      />

      <div className={styles.chartArea}>
        <div className={styles.sideToolbar}>
          <AnnotationToolbar
            activeTool={activeTool}
            onToolChange={setActiveTool}
            onClear={clearAnnotations}
            onDeleteSelected={removeSelected}
            hasSelection={!!selectedId}
          />
          {pendingPoint && (
            <div className={styles.pendingHint}>
              Click para completar
            </div>
          )}
          <AnnotationsList
            annotations={annotations}
            selectedId={selectedId}
            onSelect={selectAnnotation}
            onRemove={removeAnnotation}
            onEdit={handleAnnotationEdit}
            onRename={handleAnnotationRename}
          />
        </div>

        <div className={styles.chartsContainer}>
          {/* OHLCV Display */}
          {crosshairData && (
            <div className={styles.ohlcvDisplay}>
              <span className={styles.ohlcvItem}>
                <span className={styles.ohlcvLabel}>O</span>
                <span className={styles.ohlcvValue}>{formatPrice(crosshairData.open)}</span>
              </span>
              <span className={styles.ohlcvItem}>
                <span className={styles.ohlcvLabel}>H</span>
                <span className={styles.ohlcvValue} data-positive={crosshairData.high > crosshairData.open}>{formatPrice(crosshairData.high)}</span>
              </span>
              <span className={styles.ohlcvItem}>
                <span className={styles.ohlcvLabel}>L</span>
                <span className={styles.ohlcvValue} data-negative={crosshairData.low < crosshairData.open}>{formatPrice(crosshairData.low)}</span>
              </span>
              <span className={styles.ohlcvItem}>
                <span className={styles.ohlcvLabel}>C</span>
                <span className={styles.ohlcvValue} data-positive={crosshairData.close > crosshairData.open} data-negative={crosshairData.close < crosshairData.open}>
                  {formatPrice(crosshairData.close)}
                </span>
              </span>
              {crosshairData.volume !== undefined && (
                <span className={styles.ohlcvItem}>
                  <span className={styles.ohlcvLabel}>Vol</span>
                  <span className={styles.ohlcvValue}>{formatVolume(crosshairData.volume)}</span>
                </span>
              )}
            </div>
          )}

          {isLoading && (
            <div className={styles.loading}>Cargando datos...</div>
          )}

          {error && (
            <div className={styles.error}>{error}</div>
          )}

          {!isLoading && !error && candleData.length === 0 && (
            <div className={styles.placeholder}>
              Carga un archivo CSV con datos OHLCV para comenzar
            </div>
          )}

          <div className={styles.mainChart}>
            <CandlestickChart
              ref={chartRef}
              theme={themeColors}
              showVolume={hasVolume}
              onCrosshairMove={handleCrosshairMove}
              onClick={handleChartClick}
            />
          </div>

          {rsiData && (
            <RSIPanel
              data={rsiData.data as IndicatorResult[]}
              color={rsiData.color}
              theme={themeColors}
            />
          )}

          {macdData && (
            <MACDPanel
              data={macdData.data as MACDResult[]}
              theme={themeColors}
            />
          )}

          {showAnnotationEditor && selectedId && (
            <AnnotationEditor
              annotation={getSelectedAnnotation()}
              onUpdate={handleAnnotationUpdate}
              onClose={() => {
                setShowAnnotationEditor(false);
                selectAnnotation(null);
              }}
            />
          )}
        </div>
      </div>

      <IndicatorConfigModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleIndicatorSave}
        indicatorType={modalIndicatorType}
        editingIndicator={editingIndicator}
      />
    </div>
  );
}
