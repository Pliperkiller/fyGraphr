import { useState, useCallback } from 'react';
import type { Annotations, LineAnnotation, MarkerAnnotation, TextAnnotation } from '../../types';
import styles from './AnnotationsList.module.css';

interface AnnotationsListProps {
  annotations: Annotations;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onEdit: (id: string) => void;
  onRename: (id: string, newLabel: string) => void;
}

const LINE_TYPE_LABELS: Record<string, string> = {
  horizontal: 'H-Line',
  vertical: 'V-Line',
  diagonal: 'Trend',
};

function formatPrice(price: number): string {
  if (price >= 1000) return price.toLocaleString('en-US', { maximumFractionDigits: 0 });
  return price.toFixed(2);
}

export function AnnotationsList({
  annotations,
  selectedId,
  onSelect,
  onRemove,
  onEdit,
  onRename,
}: AnnotationsListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  const lines = annotations.lines || [];
  const markers = annotations.markers || [];
  const texts = annotations.texts || [];

  const totalCount = lines.length + markers.length + texts.length;

  const handleDoubleClick = useCallback((id: string) => {
    onEdit(id);
  }, [onEdit]);

  const handleStartRename = useCallback((id: string, currentLabel: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(id);
    setEditValue(currentLabel);
  }, []);

  const handleFinishRename = useCallback((id: string) => {
    if (editValue.trim()) {
      onRename(id, editValue.trim());
    }
    setEditingId(null);
    setEditValue('');
  }, [editValue, onRename]);

  const handleKeyDown = useCallback((id: string, e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleFinishRename(id);
    } else if (e.key === 'Escape') {
      setEditingId(null);
      setEditValue('');
    }
  }, [handleFinishRename]);

  const getLineLabel = (line: LineAnnotation): string => {
    return line.label || LINE_TYPE_LABELS[line.type] || line.type;
  };

  const getMarkerLabel = (marker: MarkerAnnotation): string => {
    return marker.label || 'Marker';
  };

  const getTextLabel = (text: TextAnnotation): string => {
    return text.label || 'Text';
  };

  if (totalCount === 0) {
    return (
      <div className={styles.empty}>
        Sin anotaciones
      </div>
    );
  }

  return (
    <div className={styles.list}>
      <div className={styles.header}>
        Anotaciones ({totalCount})
      </div>

      {lines.map((line) => {
        const isSelected = selectedId === line.id;
        const isEditing = editingId === line.id;
        const label = getLineLabel(line);

        return (
          <div
            key={line.id}
            className={`${styles.item} ${isSelected ? styles.selected : ''}`}
            onClick={() => onSelect(line.id)}
            onDoubleClick={() => handleDoubleClick(line.id)}
          >
            <div
              className={styles.colorDot}
              style={{ backgroundColor: line.color }}
            />
            <div className={styles.itemContent}>
              {isEditing ? (
                <input
                  type="text"
                  className={styles.labelInput}
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  onBlur={() => handleFinishRename(line.id)}
                  onKeyDown={(e) => handleKeyDown(line.id, e)}
                  autoFocus
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <span
                  className={styles.label}
                  onDoubleClick={(e) => handleStartRename(line.id, label, e)}
                  title="Doble click para renombrar"
                >
                  {label}
                </span>
              )}
              <span className={styles.value}>
                {formatPrice(line.startPoint.price)}
              </span>
              {isSelected && line.type === 'diagonal' && line.endPoint && (
                <div className={styles.endpoints}>
                  <span className={styles.endpoint}>
                    P1: {formatPrice(line.startPoint.price)}
                  </span>
                  <span className={styles.endpoint}>
                    P2: {formatPrice(line.endPoint.price)}
                  </span>
                </div>
              )}
            </div>
            <button
              className={styles.removeButton}
              onClick={(e) => {
                e.stopPropagation();
                onRemove(line.id);
              }}
              title="Eliminar"
            >
              ×
            </button>
          </div>
        );
      })}

      {markers.map((marker) => {
        const isSelected = selectedId === marker.id;
        const isEditing = editingId === marker.id;
        const label = getMarkerLabel(marker);

        return (
          <div
            key={marker.id}
            className={`${styles.item} ${isSelected ? styles.selected : ''}`}
            onClick={() => onSelect(marker.id)}
            onDoubleClick={() => handleDoubleClick(marker.id)}
          >
            <div
              className={styles.colorDot}
              style={{ backgroundColor: marker.color }}
            />
            <div className={styles.itemContent}>
              {isEditing ? (
                <input
                  type="text"
                  className={styles.labelInput}
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  onBlur={() => handleFinishRename(marker.id)}
                  onKeyDown={(e) => handleKeyDown(marker.id, e)}
                  autoFocus
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <span
                  className={styles.label}
                  onDoubleClick={(e) => handleStartRename(marker.id, label, e)}
                  title="Doble click para renombrar"
                >
                  {label}
                </span>
              )}
              <span className={styles.value}>
                {formatPrice(marker.price)}
              </span>
            </div>
            <button
              className={styles.removeButton}
              onClick={(e) => {
                e.stopPropagation();
                onRemove(marker.id);
              }}
              title="Eliminar"
            >
              ×
            </button>
          </div>
        );
      })}

      {texts.map((text) => {
        const isSelected = selectedId === text.id;
        const isEditing = editingId === text.id;
        const label = getTextLabel(text);

        return (
          <div
            key={text.id}
            className={`${styles.item} ${isSelected ? styles.selected : ''}`}
            onClick={() => onSelect(text.id)}
            onDoubleClick={() => handleDoubleClick(text.id)}
          >
            <div
              className={styles.colorDot}
              style={{ backgroundColor: text.color }}
            />
            <div className={styles.itemContent}>
              {isEditing ? (
                <input
                  type="text"
                  className={styles.labelInput}
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  onBlur={() => handleFinishRename(text.id)}
                  onKeyDown={(e) => handleKeyDown(text.id, e)}
                  autoFocus
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <span
                  className={styles.label}
                  onDoubleClick={(e) => handleStartRename(text.id, label, e)}
                  title="Doble click para renombrar"
                >
                  {label}
                </span>
              )}
              <span className={styles.value} title={text.text}>
                {text.text.substring(0, 8)}{text.text.length > 8 ? '...' : ''}
              </span>
            </div>
            <button
              className={styles.removeButton}
              onClick={(e) => {
                e.stopPropagation();
                onRemove(text.id);
              }}
              title="Eliminar"
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
