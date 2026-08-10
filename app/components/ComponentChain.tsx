"use client";

import { useState } from "react";
import type { ComponentKind, ParameterKey, RFComponent } from "@/app/lib/rf";
import {
  COMPONENT_SPECS,
  sliderToValue,
  valueToSlider,
} from "@/app/lib/rf";

type ActiveParameter = { componentId: string; parameter: ParameterKey } | null;

type ComponentChainProps = {
  components: RFComponent[];
  active: ActiveParameter;
  onAdd: (kind: ComponentKind) => void;
  onClear: () => void;
  onActivate: (active: NonNullable<ActiveParameter>) => void;
  onChange: (componentId: string, parameter: ParameterKey, value: number) => void;
  onRemove: (componentId: string) => void;
  onMove: (componentId: string, direction: -1 | 1) => void;
  onReorder: (draggedId: string, targetId: string, after: boolean) => void;
};

const PALETTE: { kind: ComponentKind; glyph: string }[] = [
  { kind: "series_l", glyph: "— L —" },
  { kind: "shunt_l", glyph: "┬ L" },
  { kind: "series_c", glyph: "— C —" },
  { kind: "shunt_c", glyph: "┬ C" },
  { kind: "series_r", glyph: "— R —" },
  { kind: "shunt_r", glyph: "┬ R" },
  { kind: "tline", glyph: "═ TL ═" },
];

export function ComponentChain({
  components,
  active,
  onAdd,
  onClear,
  onActivate,
  onChange,
  onRemove,
  onMove,
  onReorder,
}: ComponentChainProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; after: boolean } | null>(null);

  return (
    <section className="work-panel chain-panel" aria-labelledby="chain-title">
      <header className="panel-heading chain-heading">
        <div>
          <span className="eyebrow">DYNAMIC TOPOLOGY</span>
          <h2 id="chain-title">动态器件链</h2>
          <p>链路按源端 → 负载排列；拖动手柄或使用箭头改变 ABCD 级联顺序。</p>
        </div>
        <div className="heading-actions">
          <span className="component-count">{components.length} 个器件</span>
          <button className="button danger subtle" type="button" onClick={onClear} disabled={!components.length}>
            清空链路
          </button>
        </div>
      </header>

      <div className="component-palette" aria-label="射频器件库">
        {PALETTE.map(({ kind, glyph }) => {
          const spec = COMPONENT_SPECS[kind];
          return (
            <button
              key={kind}
              type="button"
              className={`palette-button tone-${spec.tone}`}
              onClick={() => onAdd(kind)}
              data-tooltip={spec.description}
            >
              <span className="palette-glyph">{glyph}</span>
              <span>{spec.name}</span>
              <i>＋</i>
            </button>
          );
        })}
      </div>

      <div className="chain-scroll">
        <div className="chain-track">
          <div className="endpoint-card source-end">
            <span>SOURCE</span>
            <strong>50 Ω</strong>
            <small>参考端口</small>
          </div>

          {!components.length && (
            <>
              <span className="chain-connector long" />
              <div className="chain-empty" role="status">
                <div className="empty-orbit"><i /></div>
                <strong>链路中还没有匹配器件</strong>
                <span>从上方器件库添加一个元件，实时轨迹会立即出现在圆图上。</span>
              </div>
            </>
          )}

          {components.map((component, index) => {
            const spec = COMPONENT_SPECS[component.kind];
            const isActive = active?.componentId === component.id;
            const isDropTarget = dropTarget?.id === component.id;
            return (
              <div className="chain-fragment" key={component.id}>
                <span className="chain-connector" />
                <article
                  className={`component-card tone-${spec.tone}${isActive ? " active" : ""}${
                    isDropTarget ? (dropTarget.after ? " drop-after" : " drop-before") : ""
                  }`}
                  onDragOver={(event) => {
                    if (!draggedId || draggedId === component.id) return;
                    event.preventDefault();
                    const bounds = event.currentTarget.getBoundingClientRect();
                    setDropTarget({ id: component.id, after: event.clientX > bounds.left + bounds.width / 2 });
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (draggedId && draggedId !== component.id) {
                      const bounds = event.currentTarget.getBoundingClientRect();
                      onReorder(draggedId, component.id, event.clientX > bounds.left + bounds.width / 2);
                    }
                    setDraggedId(null);
                    setDropTarget(null);
                  }}
                >
                  <header className="component-card-header">
                    <span className="order-index">{index + 1}</span>
                    <div>
                      <strong>{spec.name}</strong>
                      <small>{spec.description}</small>
                    </div>
                    <button
                      type="button"
                      draggable
                      className="drag-handle"
                      title="拖动改变顺序"
                      aria-label={`拖动${spec.name}改变顺序`}
                      onDragStart={(event) => {
                        setDraggedId(component.id);
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/plain", component.id);
                      }}
                      onDragEnd={() => {
                        setDraggedId(null);
                        setDropTarget(null);
                      }}
                    >
                      ⠿
                    </button>
                  </header>

                  <div className="parameter-stack">
                    {spec.parameters.map((parameter) => {
                      const value = component.values[parameter.key] ?? parameter.defaultValue;
                      const parameterActive = active?.componentId === component.id && active.parameter === parameter.key;
                      return (
                        <div className={`parameter-row${parameterActive ? " selected" : ""}`} key={parameter.key}>
                          <div className="parameter-meta">
                            <span>{parameter.name}</span>
                            <label>
                              <input
                                type="number"
                                min={parameter.min}
                                max={parameter.max}
                                step={10 ** -parameter.decimals}
                                value={Number(value.toFixed(parameter.decimals))}
                                aria-label={`${spec.name}${parameter.name}`}
                                onFocus={() => onActivate({ componentId: component.id, parameter: parameter.key })}
                                onChange={(event) => {
                                  const next = Number(event.target.value);
                                  if (Number.isFinite(next)) {
                                    onActivate({ componentId: component.id, parameter: parameter.key });
                                    onChange(component.id, parameter.key, Math.max(parameter.min, Math.min(parameter.max, next)));
                                  }
                                }}
                              />
                              <em>{parameter.unit}</em>
                            </label>
                          </div>
                          <div className="range-wrap">
                            <input
                              type="range"
                              min="0"
                              max="1000"
                              step="1"
                              value={valueToSlider(value, parameter)}
                              aria-label={`${spec.name}${parameter.name}滑块`}
                              onPointerDown={() => onActivate({ componentId: component.id, parameter: parameter.key })}
                              onChange={(event) => {
                                onActivate({ componentId: component.id, parameter: parameter.key });
                                onChange(component.id, parameter.key, sliderToValue(Number(event.target.value), parameter));
                              }}
                            />
                            <span>{parameter.min}</span>
                            <span>{parameter.max} {parameter.unit}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <footer className="component-actions">
                    <button type="button" onClick={() => onMove(component.id, -1)} disabled={index === 0} title="向源端移动">← 源端</button>
                    <button type="button" onClick={() => onMove(component.id, 1)} disabled={index === components.length - 1} title="向负载端移动">负载端 →</button>
                    <button className="remove" type="button" onClick={() => onRemove(component.id)} title="删除器件">删除</button>
                  </footer>
                </article>
              </div>
            );
          })}

          <span className="chain-connector" />
          <div className="endpoint-card load-end">
            <span>LOAD</span>
            <strong>ZL</strong>
            <small>负载端</small>
          </div>
        </div>
      </div>
    </section>
  );
}
