import type { AnnotationTool } from '../../types';
import styles from './Annotations.module.css';

interface AnnotationToolbarProps {
  activeTool: AnnotationTool;
  onToolChange: (tool: AnnotationTool) => void;
  onClear: () => void;
  onDeleteSelected?: () => void;
  hasSelection?: boolean;
}

const tools: { id: AnnotationTool; label: string; icon: string; disabled?: boolean }[] = [
  { id: 'select', label: 'Seleccionar', icon: '↖' },
  { id: 'horizontal', label: 'Línea Horizontal', icon: '―' },
  { id: 'diagonal', label: 'Línea de Tendencia (2 clicks)', icon: '╱' },
  { id: 'text', label: 'Texto', icon: 'T' },
  // Deshabilitados temporalmente - API v5 incompatible
  // { id: 'vertical', label: 'Línea Vertical', icon: '│', disabled: true },
  // { id: 'marker', label: 'Marcador', icon: '▲', disabled: true },
  // { id: 'rectangle', label: 'Rectángulo', icon: '▢', disabled: true },
];

export function AnnotationToolbar({
  activeTool,
  onToolChange,
  onClear,
  onDeleteSelected,
  hasSelection,
}: AnnotationToolbarProps) {
  return (
    <div className={styles.toolbar}>
      {tools.map((tool) => (
        <button
          key={tool.id}
          className={`${styles.toolButton} ${activeTool === tool.id ? styles.active : ''}`}
          onClick={() => onToolChange(tool.id)}
          title={tool.label}
        >
          {tool.icon}
        </button>
      ))}
      <div className={styles.divider} />
      {hasSelection && onDeleteSelected && (
        <button
          className={styles.deleteButton}
          onClick={onDeleteSelected}
          title="Eliminar seleccionado"
        >
          ✕
        </button>
      )}
      <button
        className={styles.clearButton}
        onClick={onClear}
        title="Borrar todas las anotaciones"
      >
        🗑
      </button>
    </div>
  );
}
