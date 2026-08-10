"use client";

import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AdvisorPanel } from "./AdvisorPanel";
import { ComponentChain } from "./ComponentChain";
import { SmithChart, type SmithChartHandle } from "./SmithChart";
import type {
  ComponentKind,
  MatchProposal,
  ParameterKey,
  RFComponent,
} from "@/app/lib/rf";
import {
  COMPONENT_SPECS,
  buildTrajectory,
  createComponent,
  formatComplex,
  formatNumber,
  optimizeTwoElementMatch,
  parseImpedance,
  serializeDesign,
  solveNetwork,
} from "@/app/lib/rf";

type Toast = { tone: "success" | "error" | "info"; message: string } | null;
type ActiveParameter = { componentId: string; parameter: ParameterKey } | null;

const FREQUENCY_UNITS = [
  { label: "GHz", multiplier: 1e9 },
  { label: "MHz", multiplier: 1e6 },
  { label: "kHz", multiplier: 1e3 },
  { label: "Hz", multiplier: 1 },
];

const STORAGE_KEY = "rf-matching-master-v2";

function downloadBlob(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const input = document.createElement("textarea");
    input.value = text;
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.appendChild(input);
    input.select();
    document.execCommand("copy");
    input.remove();
  }
}

export function RFWorkbench() {
  const [frequency, setFrequency] = useState(2.4);
  const [frequencyUnit, setFrequencyUnit] = useState(1e9);
  const [loadText, setLoadText] = useState("15-j20");
  const [components, setComponents] = useState<RFComponent[]>([]);
  const [active, setActive] = useState<ActiveParameter>(null);
  const [showAdmittance, setShowAdmittance] = useState(true);
  const [showNodes, setShowNodes] = useState(true);
  const [proposal, setProposal] = useState<MatchProposal | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [toast, setToast] = useState<Toast>(null);
  const [hydrated, setHydrated] = useState(false);
  const chartRef = useRef<SmithChartHandle>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const frequencyHz = frequency * frequencyUnit;
  const deferredComponents = useDeferredValue(components);

  const calculation = useMemo(() => {
    try {
      if (!(frequencyHz > 0) || !Number.isFinite(frequencyHz)) throw new Error("频率必须为有限正数");
      const load = parseImpedance(loadText);
      return { load, solution: solveNetwork(components, load, frequencyHz), error: "" };
    } catch (error) {
      return { load: null, solution: null, error: error instanceof Error ? error.message : "输入参数无效" };
    }
  }, [components, frequencyHz, loadText]);

  const trajectory = useMemo(() => {
    if (!calculation.load || !active || calculation.error) return [];
    return buildTrajectory(deferredComponents, calculation.load, frequencyHz, active);
  }, [active, calculation.error, calculation.load, deferredComponents, frequencyHz]);

  const activeLabel = useMemo(() => {
    if (!active) return "";
    const component = components.find((item) => item.id === active.componentId);
    if (!component) return "";
    const parameter = COMPONENT_SPECS[component.kind].parameters.find((item) => item.key === active.parameter);
    return parameter ? `${COMPONENT_SPECS[component.kind].shortName} / ${parameter.name}` : "";
  }, [active, components]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as {
          frequency?: number;
          frequencyUnit?: number;
          loadText?: string;
          components?: RFComponent[];
        };
        if (typeof parsed.frequency === "number") setFrequency(parsed.frequency);
        if (FREQUENCY_UNITS.some((item) => item.multiplier === parsed.frequencyUnit)) {
          setFrequencyUnit(parsed.frequencyUnit!);
        }
        if (typeof parsed.loadText === "string") setLoadText(parsed.loadText);
        if (Array.isArray(parsed.components)) setComponents(parsed.components);
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ frequency, frequencyUnit, loadText, components }));
  }, [components, frequency, frequencyUnit, hydrated, loadText]);

  useEffect(() => {
    setProposal(null);
  }, [components, frequencyHz, loadText]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = (tone: NonNullable<Toast>["tone"], message: string) => setToast({ tone, message });

  const addComponent = (kind: ComponentKind) => {
    const component = createComponent(kind);
    setComponents((current) => [...current, component]);
    setActive({ componentId: component.id, parameter: COMPONENT_SPECS[kind].parameters[0].key });
    notify("info", `已添加${COMPONENT_SPECS[kind].name}`);
  };

  const updateComponent = (componentId: string, parameter: ParameterKey, value: number) => {
    setComponents((current) => current.map((component) =>
      component.id === componentId
        ? { ...component, values: { ...component.values, [parameter]: value } }
        : component,
    ));
  };

  const moveComponent = (componentId: string, direction: -1 | 1) => {
    setComponents((current) => {
      const index = current.findIndex((item) => item.id === componentId);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const reorderComponent = (draggedId: string, targetId: string, after: boolean) => {
    setComponents((current) => {
      const from = current.findIndex((item) => item.id === draggedId);
      let target = current.findIndex((item) => item.id === targetId);
      if (from < 0 || target < 0 || from === target) return current;
      const next = [...current];
      const [moved] = next.splice(from, 1);
      if (from < target) target -= 1;
      if (after) target += 1;
      next.splice(Math.max(0, Math.min(target, next.length)), 0, moved);
      return next;
    });
  };

  const loadExample = () => {
    const series = createComponent("series_l", { value: 3.9 });
    const shunt = createComponent("shunt_c", { value: 1.8 });
    setFrequency(2.4);
    setFrequencyUnit(1e9);
    setLoadText("15-j20");
    setComponents([series, shunt]);
    setActive({ componentId: shunt.id, parameter: "value" });
    notify("success", "已加载 2.4 GHz 示例，可直接拖动滑块观察轨迹");
  };

  const runAdvisor = () => {
    if (!calculation.load || !calculation.solution) return;
    setAnalyzing(true);
    setProposal(null);
    window.setTimeout(() => {
      const result = optimizeTwoElementMatch(components, calculation.load!, frequencyHz);
      setProposal(result);
      setAnalyzing(false);
      notify(result ? "success" : "error", result ? "已找到低反射两级方案" : "当前范围内未找到明显改善方案");
    }, 260);
  };

  const applyProposal = () => {
    if (!proposal) return;
    const added = proposal.components.map((component) => createComponent(component.kind, component.values));
    setComponents((current) => [...added, ...current]);
    setActive({ componentId: added[0].id, parameter: COMPONENT_SPECS[added[0].kind].parameters[0].key });
    setProposal(null);
    notify("success", "推荐方案已添加到源端；请继续微调并验证器件寄生");
  };

  const copyResult = async () => {
    if (!calculation.solution) return;
    const result = serializeDesign(components, frequencyHz, loadText, calculation.solution);
    await copyText(JSON.stringify(result, null, 2));
    notify("success", "完整设计数据已复制到剪贴板");
  };

  const exportJson = () => {
    if (!calculation.solution) return;
    const result = serializeDesign(components, frequencyHz, loadText, calculation.solution);
    downloadBlob("rf-matching-design.json", JSON.stringify(result, null, 2), "application/json;charset=utf-8");
    notify("success", "设计 JSON 已下载");
  };

  const exportCsv = () => {
    if (!calculation.solution) return;
    const rows = ["stage,real_ohm,imag_ohm,gamma_real,gamma_imag"];
    calculation.solution.stages.forEach((stage, index) => {
      const stageSolution = solveNetwork([], stage, frequencyHz);
      rows.push(`${index},${stage.re},${stage.im},${stageSolution.gamma.re},${stageSolution.gamma.im}`);
    });
    downloadBlob("rf-matching-stages.csv", rows.join("\n"), "text/csv;charset=utf-8");
    notify("success", "级联节点 CSV 已下载");
  };

  const importDesign = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as {
        frequencyHz?: number;
        loadImpedance?: string;
        components?: { type: ComponentKind; values: RFComponent["values"] }[];
      };
      if (!(parsed.frequencyHz && parsed.frequencyHz > 0) || !Array.isArray(parsed.components)) {
        throw new Error("不是有效的 RF Matching Master 设计文件");
      }
      const unit = parsed.frequencyHz >= 1e9 ? 1e9 : parsed.frequencyHz >= 1e6 ? 1e6 : parsed.frequencyHz >= 1e3 ? 1e3 : 1;
      const restored = parsed.components.map((item) => {
        if (!(item.type in COMPONENT_SPECS)) throw new Error("文件包含未知器件类型");
        return createComponent(item.type, item.values);
      });
      setFrequency(parsed.frequencyHz / unit);
      setFrequencyUnit(unit);
      setLoadText(parsed.loadImpedance ?? "50");
      setComponents(restored);
      setActive(restored[0] ? { componentId: restored[0].id, parameter: COMPONENT_SPECS[restored[0].kind].parameters[0].key } : null);
      notify("success", "设计文件已在浏览器本地恢复");
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "设计文件读取失败");
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  };

  const solution = calculation.solution;
  const matchTone = !solution ? "error" : solution.magnitude <= 0.05 ? "success" : solution.magnitude > 0.6 ? "danger" : "warning";

  return (
    <div className="rf-app">
      <header className="app-header">
        <div className="brand-lockup">
          <div className="brand-mark"><i /><b /></div>
          <div>
            <strong>RF MATCHING MASTER</strong>
            <span>50 Ω IMPEDANCE WORKBENCH</span>
          </div>
        </div>
        <nav className="app-status" aria-label="系统状态">
          <span className="status-live"><i />实时计算</span>
          <span>ABCD ENGINE</span>
          <span>数据仅保存在本机</span>
        </nav>
        <div className="header-actions">
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(event) => event.target.files?.[0] && importDesign(event.target.files[0])}
          />
          <button className="button subtle" type="button" onClick={() => importRef.current?.click()} data-tooltip="导入此前导出的 JSON 设计文件">导入设计</button>
          <button className="button subtle" type="button" onClick={copyResult} disabled={!solution}>复制结果</button>
          <button className="button primary" type="button" onClick={exportJson} disabled={!solution}>导出设计</button>
        </div>
      </header>

      {calculation.error && (
        <div className="global-alert error" role="alert">
          <i>!</i>
          <div><strong>无法计算当前设计</strong><span>{calculation.error}</span></div>
          <button type="button" onClick={() => setLoadText("15-j20")}>恢复示例负载</button>
        </div>
      )}

      {!calculation.error && solution && solution.vswr > 10 && (
        <div className="global-alert warning" role="alert">
          <i>!</i>
          <div><strong>高驻波风险</strong><span>当前 VSWR 超过 10:1。连接功率放大器前请先降低输出功率，并检查器件耐压和电流峰值。</span></div>
        </div>
      )}

      <main className="app-main">
        <section className="work-panel setup-panel" aria-labelledby="setup-title">
          <header className="panel-heading compact">
            <div>
              <span className="eyebrow">PORT CONFIGURATION</span>
              <h2 id="setup-title">端口与负载</h2>
            </div>
            <span className="reference-pill">Z₀ = 50 Ω</span>
          </header>
          <div className="setup-grid">
            <label className="field-group">
              <span>工作频率 <i data-tooltip="所有 L/C 阻抗和传输线电长度均按此频点计算">?</i></span>
              <div className="joined-input">
                <input type="number" min="0.001" step="0.001" value={frequency} onChange={(event) => setFrequency(Number(event.target.value))} />
                <select value={frequencyUnit} onChange={(event) => setFrequencyUnit(Number(event.target.value))}>
                  {FREQUENCY_UNITS.map((unit) => <option value={unit.multiplier} key={unit.label}>{unit.label}</option>)}
                </select>
              </div>
            </label>
            <label className="field-group">
              <span>负载阻抗 ZL <i data-tooltip="支持 15-j20、75+j10、纯实数、open/开路和 short/短路">?</i></span>
              <input
                className={calculation.error ? "invalid" : ""}
                value={loadText}
                spellCheck={false}
                onChange={(event) => setLoadText(event.target.value)}
                placeholder="15-j20"
              />
            </label>
            <div className="quick-presets">
              <span>快速场景</span>
              <button type="button" onClick={() => setLoadText("15-j20")}>15 − j20 Ω</button>
              <button type="button" onClick={() => setLoadText("25+j30")}>25 + j30 Ω</button>
              <button type="button" onClick={() => setLoadText("75")}>75 Ω</button>
              <button type="button" onClick={loadExample}>加载演示网络</button>
            </div>
          </div>
        </section>

        <section className="metric-ribbon" aria-label="实时匹配指标">
          <article className={`metric-card ${matchTone}`}>
            <span>输入阻抗 Zin <i data-tooltip="从负载端经过全部器件回推到源端的等效阻抗">?</i></span>
            <strong>{solution ? formatComplex(solution.input) : "—"}</strong>
            <small>目标 50 + j0 Ω</small>
          </article>
          <article className={`metric-card ${matchTone}`}>
            <span>反射系数 |Γ|</span>
            <strong>{solution ? formatNumber(solution.magnitude, 7) : "—"}</strong>
            <small>{solution ? `${formatNumber(solution.gamma.re, 5)} ${solution.gamma.im >= 0 ? "+" : "−"} j${formatNumber(Math.abs(solution.gamma.im), 5)}` : "复数反射系数"}</small>
          </article>
          <article className={`metric-card ${matchTone}`}>
            <span>VSWR <i data-tooltip="1:1 为理想匹配；通常低于 2:1 可视为基础可用目标">?</i></span>
            <strong>{solution ? `${formatNumber(solution.vswr, 6)} : 1` : "—"}</strong>
            <small>{solution && solution.vswr <= 2 ? "达到基础工程目标" : "建议继续优化"}</small>
          </article>
          <article className={`metric-card ${matchTone}`}>
            <span>回波损耗</span>
            <strong>{solution ? `${formatNumber(solution.returnLoss, 5)} dB` : "—"}</strong>
            <small>{solution && solution.returnLoss >= 20 ? "反射功率较低" : "目标建议 ≥ 10 dB"}</small>
          </article>
        </section>

        <div className="analysis-grid">
          <section className="work-panel chart-panel">
            <header className="panel-heading chart-heading">
              <div>
                <span className="eyebrow">50 Ω SMITH CHART</span>
                <h2>阻抗轨迹分析</h2>
                <p>鼠标悬停读取任意点；拖动器件滑块时，黄色轨迹与指标同步更新。</p>
              </div>
              <div className="chart-controls">
                <button className={showAdmittance ? "active" : ""} type="button" onClick={() => setShowAdmittance((value) => !value)}>
                  导纳网格
                </button>
                <button className={showNodes ? "active" : ""} type="button" onClick={() => setShowNodes((value) => !value)}>
                  级联节点
                </button>
                <button type="button" onClick={() => chartRef.current?.downloadPng()}>下载 PNG</button>
              </div>
            </header>
            <SmithChart
              ref={chartRef}
              solution={solution}
              trajectory={trajectory}
              showAdmittance={showAdmittance}
              showNodes={showNodes}
              activeLabel={activeLabel}
            />
          </section>

          <AdvisorPanel
            solution={solution}
            components={components}
            frequencyHz={frequencyHz}
            proposal={proposal}
            analyzing={analyzing}
            onAnalyze={runAdvisor}
            onApplyProposal={applyProposal}
          />
        </div>

        <ComponentChain
          components={components}
          active={active}
          onAdd={addComponent}
          onClear={() => {
            setComponents([]);
            setActive(null);
            notify("info", "器件链已清空");
          }}
          onActivate={setActive}
          onChange={updateComponent}
          onRemove={(componentId) => {
            setComponents((current) => current.filter((component) => component.id !== componentId));
            if (active?.componentId === componentId) setActive(null);
          }}
          onMove={moveComponent}
          onReorder={reorderComponent}
        />

        <section className="work-panel export-panel">
          <div>
            <span className="eyebrow">LOCAL DATA PORTABILITY</span>
            <h2>导出与复现</h2>
            <p>复制完整设计、下载级联节点，或保存当前圆图。所有文件均在浏览器本地生成。</p>
          </div>
          <div className="export-actions">
            <button className="button subtle" type="button" onClick={copyResult} disabled={!solution}>复制 JSON</button>
            <button className="button subtle" type="button" onClick={exportCsv} disabled={!solution}>下载节点 CSV</button>
            <button className="button subtle" type="button" onClick={() => chartRef.current?.downloadPng()} disabled={!solution}>下载圆图 PNG</button>
            <button className="button primary" type="button" onClick={exportJson} disabled={!solution}>下载设计文件</button>
          </div>
        </section>
      </main>

      <footer className="app-footer">
        <span>RF Matching Master · 理想无源网络计算</span>
        <span>工程提示不能替代 VNA 实测、EM 仿真与器件模型验证</span>
      </footer>

      {toast && (
        <div className={`toast ${toast.tone}`} role="status">
          <i>{toast.tone === "success" ? "✓" : toast.tone === "error" ? "!" : "i"}</i>
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
