"use client";

import type { MatchProposal, NetworkSolution, RFComponent } from "@/app/lib/rf";
import {
  COMPONENT_SPECS,
  formatComponentValue,
  formatNumber,
  makeContextualTips,
} from "@/app/lib/rf";

type AdvisorPanelProps = {
  solution: NetworkSolution | null;
  components: RFComponent[];
  frequencyHz: number;
  proposal: MatchProposal | null;
  analyzing: boolean;
  onAnalyze: () => void;
  onApplyProposal: () => void;
};

export function AdvisorPanel({
  solution,
  components,
  frequencyHz,
  proposal,
  analyzing,
  onAnalyze,
  onApplyProposal,
}: AdvisorPanelProps) {
  const tips = solution ? makeContextualTips(solution, components, frequencyHz) : [];

  return (
    <aside className="advisor-column">
      <section className="work-panel advisor-panel">
        <header className="panel-heading compact">
          <div>
            <span className="eyebrow">MATCHING COPILOT</span>
            <h2>匹配建议</h2>
          </div>
          <span className="local-chip">本地计算</span>
        </header>

        <div className="advisor-score">
          <div className={`score-ring ${solution && solution.magnitude <= 0.05 ? "good" : solution && solution.magnitude > 0.6 ? "danger" : "warning"}`}>
            <strong>{solution ? Math.max(0, Math.round((1 - Math.min(solution.magnitude, 1)) * 100)) : 0}</strong>
            <small>MATCH</small>
          </div>
          <div>
            <strong>{solution && solution.magnitude <= 0.05 ? "匹配状态优秀" : "仍有优化空间"}</strong>
            <p>{solution ? `当前 |Γ| = ${formatNumber(solution.magnitude, 5)}，回波损耗 ${formatNumber(solution.returnLoss, 4)} dB。` : "请输入有效参数开始分析。"}</p>
          </div>
        </div>

        <div className="context-tips">
          {tips.map((tip) => (
            <article className={`context-tip ${tip.level}`} key={`${tip.title}-${tip.body}`}>
              <i>{tip.level === "success" ? "✓" : tip.level === "warning" ? "!" : "i"}</i>
              <div>
                <strong>{tip.title}</strong>
                <p>{tip.body}</p>
              </div>
            </article>
          ))}
        </div>

        <button className="button primary full" type="button" onClick={onAnalyze} disabled={!solution || analyzing}>
          {analyzing ? <><span className="spinner" />正在搜索低反射方案…</> : "智能生成两级匹配方案"}
        </button>

        {analyzing && (
          <div className="proposal-skeleton" role="status">
            <span /><span /><span />
          </div>
        )}

        {!analyzing && proposal && (
          <div className="proposal-card success-state">
            <header>
              <span>推荐方案</span>
              <em>预计 VSWR {formatNumber(proposal.vswr, 4)} : 1</em>
            </header>
            <strong>{proposal.summary}</strong>
            <div className="proposal-flow">
              {proposal.components.map((component, index) => (
                <div key={`${proposal.id}-${index}`}>
                  <span className={`proposal-component tone-${COMPONENT_SPECS[component.kind].tone}`}>
                    {formatComponentValue(component)}
                  </span>
                  {index < proposal.components.length - 1 && <i>→</i>}
                </div>
              ))}
            </div>
            <dl>
              <div><dt>预计 |Γ|</dt><dd>{formatNumber(proposal.magnitude, 6)}</dd></div>
              <div><dt>预计回波损耗</dt><dd>{formatNumber(proposal.returnLoss, 5)} dB</dd></div>
              <div><dt>改善量</dt><dd>{formatNumber(proposal.improvement, 5)}</dd></div>
            </dl>
            <button className="button success full" type="button" onClick={onApplyProposal}>应用到源端并继续微调</button>
            <p className="proposal-disclaimer">理想元件估算值。进入 PCB 设计前请检查器件 SRF、Q 值、封装寄生和布局。</p>
          </div>
        )}

        {!analyzing && !proposal && (
          <div className="advisor-empty">
            <span>◎</span>
            <p>智能方案会搜索 8 种串并联组合，并在当前器件链的源端追加最佳两级网络。</p>
          </div>
        )}
      </section>

      <section className="work-panel knowledge-panel">
        <header className="panel-heading compact">
          <div>
            <span className="eyebrow">ENGINEERING TIPS</span>
            <h2>工程提示</h2>
          </div>
        </header>
        <details open>
          <summary>如何判断下一步该加 L 还是 C？</summary>
          <p>先观察输入点位于圆图上半区还是下半区：正电抗通常需要串联 C 抵消，负电抗通常需要串联 L 抵消。并联器件应改看导纳网格。</p>
        </details>
        <details>
          <summary>为什么仿真匹配、实测却偏移？</summary>
          <p>常见原因包括焊盘与过孔寄生、元件 SRF、有限 Q 值、参考面不一致，以及连接器或走线未去嵌。2.4 GHz 时这些效应不可忽略。</p>
        </details>
        <details>
          <summary>何时应该使用传输线？</summary>
          <p>当器件寄生已经明显、需要分布式匹配，或可用板上空间允许 λ/8～λ/4 结构时，可考虑短截线或阻抗变换线。</p>
        </details>
      </section>
    </aside>
  );
}
