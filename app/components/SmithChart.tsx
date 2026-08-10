"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import type { Complex, NetworkSolution } from "@/app/lib/rf";
import {
  divide,
  formatComplex,
  formatNumber,
  gammaToImpedance,
  impedanceToGamma,
  magnitude,
} from "@/app/lib/rf";

export type SmithChartHandle = {
  downloadPng: () => void;
};

type SmithChartProps = {
  solution: NetworkSolution | null;
  trajectory: Complex[];
  showAdmittance: boolean;
  showNodes: boolean;
  activeLabel: string;
};

type Geometry = {
  width: number;
  height: number;
  dpr: number;
  cx: number;
  cy: number;
  radius: number;
};

const EMPTY_GEOMETRY: Geometry = { width: 0, height: 0, dpr: 1, cx: 0, cy: 0, radius: 0 };

function normalizedZToGamma(real: number, imaginary: number): Complex {
  return divide({ re: real - 1, im: imaginary }, { re: real + 1, im: imaginary });
}

function normalizedYToGamma(real: number, imaginary: number): Complex {
  return divide({ re: 1 - real, im: -imaginary }, { re: 1 + real, im: imaginary });
}

function fitCanvas(canvas: HTMLCanvasElement, host: HTMLElement): { context: CanvasRenderingContext2D; geometry: Geometry } {
  const width = Math.max(1, host.clientWidth);
  const height = Math.max(1, host.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const pixelWidth = Math.round(width * dpr);
  const pixelHeight = Math.round(height * dpr);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const context = canvas.getContext("2d");
  if (!context) throw new Error("当前浏览器无法创建 Canvas 2D 环境");
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  return {
    context,
    geometry: {
      width,
      height,
      dpr,
      cx: width / 2,
      cy: height / 2,
      radius: Math.max(110, Math.min(width - 54, height - 48) / 2),
    },
  };
}

function pointForGamma(gamma: Complex, geometry: Geometry) {
  return {
    x: geometry.cx + gamma.re * geometry.radius,
    y: geometry.cy - gamma.im * geometry.radius,
  };
}

function traceCurve(
  context: CanvasRenderingContext2D,
  geometry: Geometry,
  samples: number,
  valueAt: (ratio: number) => Complex,
) {
  context.beginPath();
  let drawing = false;
  for (let index = 0; index < samples; index += 1) {
    const gamma = valueAt(index / (samples - 1));
    if (!Number.isFinite(gamma.re) || !Number.isFinite(gamma.im)) {
      drawing = false;
      continue;
    }
    const point = pointForGamma(gamma, geometry);
    if (drawing) context.lineTo(point.x, point.y);
    else context.moveTo(point.x, point.y);
    drawing = true;
  }
  context.stroke();
}

function drawStaticGrid(
  canvas: HTMLCanvasElement,
  host: HTMLElement,
  showAdmittance: boolean,
): Geometry {
  const { context, geometry } = fitCanvas(canvas, host);
  const { width, height, cx, cy, radius } = geometry;
  context.clearRect(0, 0, width, height);

  const background = context.createRadialGradient(cx, cy, radius * 0.08, cx, cy, radius);
  background.addColorStop(0, "rgba(20, 58, 79, .44)");
  background.addColorStop(0.66, "rgba(7, 27, 42, .68)");
  background.addColorStop(1, "rgba(3, 15, 25, .94)");
  context.beginPath();
  context.arc(cx, cy, radius, 0, Math.PI * 2);
  context.fillStyle = background;
  context.fill();

  context.save();
  context.beginPath();
  context.arc(cx, cy, radius, 0, Math.PI * 2);
  context.clip();
  context.setLineDash([]);
  context.lineWidth = 0.72;
  context.strokeStyle = "rgba(87, 135, 168, .78)";

  for (const resistance of [0, 0.2, 0.5, 1, 2, 5]) {
    traceCurve(context, geometry, 620, (ratio) => normalizedZToGamma(resistance, -80 + ratio * 160));
  }
  for (const reactance of [0.2, 0.5, 1, 2, 5]) {
    for (const sign of [-1, 1]) {
      traceCurve(context, geometry, 520, (ratio) => normalizedZToGamma(ratio * 80, sign * reactance));
    }
  }

  if (showAdmittance) {
    context.setLineDash([4, 4]);
    context.lineWidth = 0.55;
    context.strokeStyle = "rgba(48, 149, 135, .52)";
    for (const conductance of [0.2, 0.5, 1, 2, 5]) {
      traceCurve(context, geometry, 520, (ratio) => normalizedYToGamma(conductance, -80 + ratio * 160));
    }
    for (const susceptance of [0.2, 0.5, 1, 2, 5]) {
      for (const sign of [-1, 1]) {
        traceCurve(context, geometry, 520, (ratio) => normalizedYToGamma(ratio * 80, sign * susceptance));
      }
    }
  }
  context.restore();

  context.setLineDash([]);
  context.beginPath();
  context.arc(cx, cy, radius, 0, Math.PI * 2);
  context.strokeStyle = "rgba(198, 229, 247, .94)";
  context.lineWidth = 1.3;
  context.stroke();
  context.beginPath();
  context.moveTo(cx - radius, cy);
  context.lineTo(cx + radius, cy);
  context.strokeStyle = "rgba(111, 155, 184, .7)";
  context.lineWidth = 0.86;
  context.stroke();

  context.fillStyle = "rgba(137, 175, 199, .85)";
  context.font = '11px "Microsoft YaHei UI", "Microsoft YaHei", sans-serif';
  context.textAlign = "center";
  context.textBaseline = "bottom";
  for (const resistance of [0.2, 0.5, 1, 2, 5]) {
    const point = pointForGamma({ re: (resistance - 1) / (resistance + 1), im: 0 }, geometry);
    context.fillText(`r ${resistance}`, point.x, cy - 5);
  }

  context.beginPath();
  context.moveTo(cx - 7, cy);
  context.lineTo(cx + 7, cy);
  context.moveTo(cx, cy - 7);
  context.lineTo(cx, cy + 7);
  context.strokeStyle = "rgba(255, 255, 255, .96)";
  context.lineWidth = 1.7;
  context.stroke();
  return geometry;
}

function drawPath(
  context: CanvasRenderingContext2D,
  geometry: Geometry,
  impedances: Complex[],
  color: string,
  width: number,
  dashed = false,
) {
  context.beginPath();
  context.setLineDash(dashed ? [7, 5] : []);
  let drawing = false;
  for (const impedance of impedances) {
    const gamma = impedanceToGamma(impedance);
    if (!Number.isFinite(gamma.re) || !Number.isFinite(gamma.im)) {
      drawing = false;
      continue;
    }
    const point = pointForGamma(gamma, geometry);
    if (drawing) context.lineTo(point.x, point.y);
    else context.moveTo(point.x, point.y);
    drawing = true;
  }
  context.strokeStyle = color;
  context.lineWidth = width;
  context.lineJoin = "round";
  context.lineCap = "round";
  context.stroke();
  context.setLineDash([]);
}

function drawStar(context: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  context.beginPath();
  for (let index = 0; index < 10; index += 1) {
    const angle = -Math.PI / 2 + (index * Math.PI) / 5;
    const currentRadius = index % 2 === 0 ? radius : radius * 0.43;
    const px = x + Math.cos(angle) * currentRadius;
    const py = y + Math.sin(angle) * currentRadius;
    if (index === 0) context.moveTo(px, py);
    else context.lineTo(px, py);
  }
  context.closePath();
  context.fillStyle = "#65f59b";
  context.shadowColor = "rgba(101, 245, 155, .85)";
  context.shadowBlur = 13;
  context.fill();
  context.shadowBlur = 0;
  context.strokeStyle = "#fff";
  context.lineWidth = 1;
  context.stroke();
}

function drawDynamicLayer(
  canvas: HTMLCanvasElement,
  host: HTMLElement,
  geometry: Geometry,
  solution: NetworkSolution | null,
  trajectory: Complex[],
  showNodes: boolean,
) {
  const { context } = fitCanvas(canvas, host);
  context.clearRect(0, 0, geometry.width, geometry.height);
  if (!solution || geometry.radius <= 0) return;

  context.save();
  context.beginPath();
  context.arc(geometry.cx, geometry.cy, geometry.radius + 1, 0, Math.PI * 2);
  context.clip();
  if (trajectory.length) {
    context.shadowColor = "rgba(255, 224, 106, .6)";
    context.shadowBlur = 8;
    drawPath(context, geometry, trajectory, "#ffe06a", 2.5);
    context.shadowBlur = 0;
  }
  if (showNodes) drawPath(context, geometry, solution.stages, "#6aaeff", 1.55, true);

  if (showNodes) {
    for (const impedance of solution.stages) {
      const point = pointForGamma(impedanceToGamma(impedance), geometry);
      if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
      context.beginPath();
      context.arc(point.x, point.y, 3.1, 0, Math.PI * 2);
      context.fillStyle = "#071521";
      context.fill();
      context.strokeStyle = "#9acfff";
      context.lineWidth = 1.1;
      context.stroke();
    }
  }

  const loadPoint = pointForGamma(impedanceToGamma(solution.stages[0]), geometry);
  if (Number.isFinite(loadPoint.x) && Number.isFinite(loadPoint.y)) {
    context.fillStyle = "#ff8490";
    context.fillRect(loadPoint.x - 5, loadPoint.y - 5, 10, 10);
    context.strokeStyle = "#fff";
    context.lineWidth = 1;
    context.strokeRect(loadPoint.x - 5, loadPoint.y - 5, 10, 10);
  }
  const inputPoint = pointForGamma(impedanceToGamma(solution.input), geometry);
  if (Number.isFinite(inputPoint.x) && Number.isFinite(inputPoint.y)) {
    drawStar(context, inputPoint.x, inputPoint.y, 8.5);
  }
  context.restore();
}

export const SmithChart = forwardRef<SmithChartHandle, SmithChartProps>(function SmithChart(
  { solution, trajectory, showAdmittance, showNodes, activeLabel },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLCanvasElement>(null);
  const dataRef = useRef<HTMLCanvasElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const geometryRef = useRef<Geometry>(EMPTY_GEOMETRY);
  const hoverFrame = useRef<number>(0);
  const pendingPointer = useRef<{ x: number; y: number } | null>(null);

  const redrawStatic = useCallback(() => {
    const host = hostRef.current;
    const grid = gridRef.current;
    if (!host || !grid) return;
    geometryRef.current = drawStaticGrid(grid, host, showAdmittance);
  }, [showAdmittance]);

  const redrawDynamic = useCallback(() => {
    const host = hostRef.current;
    const data = dataRef.current;
    if (!host || !data) return;
    drawDynamicLayer(data, host, geometryRef.current, solution, trajectory, showNodes);
  }, [showNodes, solution, trajectory]);

  const redrawAll = useCallback(() => {
    redrawStatic();
    redrawDynamic();
  }, [redrawDynamic, redrawStatic]);

  useEffect(() => {
    redrawStatic();
  }, [redrawStatic]);

  useEffect(() => {
    redrawDynamic();
  }, [redrawDynamic]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(redrawAll);
    });
    observer.observe(host);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [redrawAll]);

  useImperativeHandle(ref, () => ({
    downloadPng() {
      const grid = gridRef.current;
      const data = dataRef.current;
      if (!grid || !data) return;
      const exportCanvas = document.createElement("canvas");
      exportCanvas.width = grid.width;
      exportCanvas.height = grid.height;
      const context = exportCanvas.getContext("2d");
      if (!context) return;
      context.fillStyle = "#06101a";
      context.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
      context.drawImage(grid, 0, 0);
      context.drawImage(data, 0, 0);
      const link = document.createElement("a");
      link.download = `rf-smith-chart-${new Date().toISOString().slice(0, 10)}.png`;
      link.href = exportCanvas.toDataURL("image/png");
      link.click();
    },
  }));

  const hideTooltip = () => {
    pendingPointer.current = null;
    tooltipRef.current?.classList.remove("visible");
    dotRef.current?.classList.remove("visible");
  };

  const renderPointer = () => {
    hoverFrame.current = 0;
    const pending = pendingPointer.current;
    const tooltip = tooltipRef.current;
    const dot = dotRef.current;
    const geometry = geometryRef.current;
    if (!pending || !tooltip || !dot || !geometry.radius) return hideTooltip();
    const gamma = {
      re: (pending.x - geometry.cx) / geometry.radius,
      im: -(pending.y - geometry.cy) / geometry.radius,
    };
    if (magnitude(gamma) > 1.005) return hideTooltip();
    const impedance = gammaToImpedance(gamma);
    const gammaMagnitude = magnitude(gamma);
    const vswr = gammaMagnitude < 1 ? (1 + gammaMagnitude) / (1 - gammaMagnitude) : Infinity;
    const returnLoss = gammaMagnitude < 1e-14 ? Infinity : -20 * Math.log10(gammaMagnitude);
    tooltip.querySelector<HTMLElement>("[data-tip='gamma']")!.textContent =
      `${formatNumber(gamma.re, 5)} ${gamma.im >= 0 ? "+" : "−"} j${formatNumber(Math.abs(gamma.im), 5)}`;
    tooltip.querySelector<HTMLElement>("[data-tip='z']")!.textContent = formatComplex(impedance);
    tooltip.querySelector<HTMLElement>("[data-tip='vswr']")!.textContent =
      Number.isFinite(vswr) ? `${formatNumber(vswr, 5)} : 1` : "∞";
    tooltip.querySelector<HTMLElement>("[data-tip='rl']")!.textContent =
      Number.isFinite(returnLoss) ? `${formatNumber(returnLoss, 4)} dB` : "∞ dB";
    tooltip.classList.add("visible");
    dot.classList.add("visible");
    const tooltipX = pending.x + 18 + tooltip.offsetWidth > geometry.width
      ? pending.x - tooltip.offsetWidth - 18
      : pending.x + 18;
    const tooltipY = pending.y + 18 + tooltip.offsetHeight > geometry.height
      ? pending.y - tooltip.offsetHeight - 18
      : pending.y + 18;
    tooltip.style.transform = `translate3d(${Math.max(8, tooltipX)}px,${Math.max(8, tooltipY)}px,0)`;
    dot.style.transform = `translate3d(${pending.x - 3.5}px,${pending.y - 3.5}px,0)`;
  };

  return (
    <div className="smith-chart-wrap">
      <div className="chart-status-strip">
        <span className="chart-live"><i />LIVE</span>
        <span>{activeLabel ? `扫描：${activeLabel}` : "选择器件参数以显示扫描轨迹"}</span>
        <span className="chart-local">高 DPI 本地渲染</span>
      </div>
      <div className="smith-stage" ref={hostRef}>
        <canvas className="smith-grid" ref={gridRef} aria-hidden="true" />
        <canvas
          className="smith-data"
          ref={dataRef}
          aria-label="交互式 50 欧姆史密斯圆图"
          onPointerMove={(event) => {
            const bounds = event.currentTarget.getBoundingClientRect();
            pendingPointer.current = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
            if (!hoverFrame.current) hoverFrame.current = requestAnimationFrame(renderPointer);
          }}
          onPointerLeave={hideTooltip}
        />
        <span className="match-center-label">50 Ω</span>
        <div className="hover-dot" ref={dotRef} />
        <div className="chart-tooltip" ref={tooltipRef} role="status">
          <strong>CURSOR INSPECTOR</strong>
          <span><em>Γ</em><b data-tip="gamma">—</b></span>
          <span><em>Z</em><b data-tip="z">—</b></span>
          <span><em>VSWR</em><b data-tip="vswr">—</b></span>
          <span><em>RL</em><b data-tip="rl">—</b></span>
        </div>
      </div>
      <div className="chart-legend">
        <span><i className="legend-line trajectory" />参数轨迹</span>
        <span><i className="legend-line nodes" />级联节点</span>
        <span><i className="legend-mark load" />原始负载</span>
        <span><i className="legend-mark input" />最终输入</span>
      </div>
    </div>
  );
});
