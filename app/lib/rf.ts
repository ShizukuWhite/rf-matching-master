export type Complex = { re: number; im: number };

export type ComponentKind =
  | "series_l"
  | "shunt_l"
  | "series_c"
  | "shunt_c"
  | "series_r"
  | "shunt_r"
  | "tline";

export type ParameterKey = "value" | "zc" | "theta";

export type ParameterSpec = {
  key: ParameterKey;
  name: string;
  symbol: string;
  unit: string;
  min: number;
  max: number;
  defaultValue: number;
  logarithmic: boolean;
  decimals: number;
};

export type ComponentSpec = {
  name: string;
  shortName: string;
  description: string;
  tone: "amber" | "cyan" | "rose" | "violet" | "green";
  parameters: ParameterSpec[];
};

export type RFComponent = {
  id: string;
  kind: ComponentKind;
  values: Partial<Record<ParameterKey, number>>;
};

export type Matrix2 = [[Complex, Complex], [Complex, Complex]];

export type NetworkSolution = {
  input: Complex;
  gamma: Complex;
  stages: Complex[];
  magnitude: number;
  vswr: number;
  returnLoss: number;
};

export type MatchProposal = {
  id: string;
  components: RFComponent[];
  magnitude: number;
  vswr: number;
  returnLoss: number;
  improvement: number;
  summary: string;
};

export const Z0 = 50;
export const EPS = 1e-14;
export const OPEN: Complex = Object.freeze({ re: Number.POSITIVE_INFINITY, im: 0 });

export const COMPONENT_SPECS: Record<ComponentKind, ComponentSpec> = {
  series_l: {
    name: "串联电感",
    shortName: "串 L",
    description: "增加串联感抗，沿恒阻圆移动",
    tone: "amber",
    parameters: [
      { key: "value", name: "电感量", symbol: "L", unit: "nH", min: 0.1, max: 100, defaultValue: 5, logarithmic: true, decimals: 3 },
    ],
  },
  shunt_l: {
    name: "并联电感",
    shortName: "并 L",
    description: "增加负电纳，沿恒导圆移动",
    tone: "amber",
    parameters: [
      { key: "value", name: "电感量", symbol: "L", unit: "nH", min: 0.1, max: 100, defaultValue: 5, logarithmic: true, decimals: 3 },
    ],
  },
  series_c: {
    name: "串联电容",
    shortName: "串 C",
    description: "增加串联容抗，沿恒阻圆移动",
    tone: "cyan",
    parameters: [
      { key: "value", name: "电容量", symbol: "C", unit: "pF", min: 0.1, max: 20, defaultValue: 2, logarithmic: true, decimals: 3 },
    ],
  },
  shunt_c: {
    name: "并联电容",
    shortName: "并 C",
    description: "增加正电纳，沿恒导圆移动",
    tone: "cyan",
    parameters: [
      { key: "value", name: "电容量", symbol: "C", unit: "pF", min: 0.1, max: 20, defaultValue: 2, logarithmic: true, decimals: 3 },
    ],
  },
  series_r: {
    name: "串联电阻",
    shortName: "串 R",
    description: "加入串联损耗或阻尼",
    tone: "rose",
    parameters: [
      { key: "value", name: "电阻值", symbol: "R", unit: "Ω", min: 0, max: 200, defaultValue: 10, logarithmic: false, decimals: 2 },
    ],
  },
  shunt_r: {
    name: "并联电阻",
    shortName: "并 R",
    description: "加入并联损耗或终端阻尼",
    tone: "violet",
    parameters: [
      { key: "value", name: "电阻值", symbol: "R", unit: "Ω", min: 1, max: 1000, defaultValue: 100, logarithmic: true, decimals: 2 },
    ],
  },
  tline: {
    name: "理想传输线",
    shortName: "传输线",
    description: "按特性阻抗和电长度旋转阻抗",
    tone: "green",
    parameters: [
      { key: "zc", name: "特性阻抗", symbol: "Zc", unit: "Ω", min: 5, max: 200, defaultValue: 50, logarithmic: false, decimals: 2 },
      { key: "theta", name: "电长度", symbol: "θ", unit: "°", min: 0, max: 360, defaultValue: 45, logarithmic: false, decimals: 2 },
    ],
  },
};

let componentSequence = 0;

export function createComponent(
  kind: ComponentKind,
  overrides: Partial<Record<ParameterKey, number>> = {},
  id?: string,
): RFComponent {
  const values: Partial<Record<ParameterKey, number>> = {};
  for (const parameter of COMPONENT_SPECS[kind].parameters) {
    values[parameter.key] = overrides[parameter.key] ?? parameter.defaultValue;
  }
  componentSequence += 1;
  return { id: id ?? `rf-${Date.now().toString(36)}-${componentSequence}`, kind, values };
}

export const complex = (re = 0, im = 0): Complex => ({ re, im });
export const add = (a: Complex, b: Complex): Complex => complex(a.re + b.re, a.im + b.im);
export const multiply = (a: Complex, b: Complex): Complex =>
  complex(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
export const scale = (a: Complex, scalar: number): Complex => complex(a.re * scalar, a.im * scalar);
export const magnitude = (a: Complex): number => Math.hypot(a.re, a.im);
export const isOpen = (a: Complex): boolean => !Number.isFinite(a.re) || !Number.isFinite(a.im);

export function divide(a: Complex, b: Complex): Complex {
  const denominator = b.re * b.re + b.im * b.im;
  if (denominator < EPS * EPS || !Number.isFinite(denominator)) return OPEN;
  return complex(
    (a.re * b.re + a.im * b.im) / denominator,
    (a.im * b.re - a.re * b.im) / denominator,
  );
}

export function parseImpedance(raw: string): Complex {
  let source = raw
    .trim()
    .toLowerCase()
    .replaceAll("Ω", "")
    .replaceAll("欧姆", "")
    .replaceAll("ohm", "")
    .replaceAll("−", "-")
    .replaceAll(" ", "")
    .replaceAll("i", "j");

  if (["open", "oc", "开路", "inf", "infinity", "∞"].includes(source)) return OPEN;
  if (["short", "sc", "短路"].includes(source)) return complex(0);
  if (!source) throw new Error("负载阻抗不能为空");

  source = source.replace(
    /([+-]?)j(\d+(?:\.\d*)?(?:e[+-]?\d+)?)/g,
    (_, sign: string, value: string) => `${sign || "+"}${value}j`,
  );
  source = source.replace(/([+-])j(?![\d.])/g, (_, sign: string) => `${sign}1j`);
  if (source === "j" || source === "+j") source = "1j";
  if (source === "-j") source = "-1j";

  if (!source.includes("j")) {
    const real = Number(source);
    if (!Number.isFinite(real)) throw new Error("无法识别负载阻抗");
    return complex(real);
  }
  if (!source.endsWith("j") || source.indexOf("j") !== source.length - 1) {
    throw new Error("格式示例：15-j20、75+j10、50、open、short");
  }

  const body = source.slice(0, -1);
  let separator = -1;
  for (let index = 1; index < body.length; index += 1) {
    if ((body[index] === "+" || body[index] === "-") && body[index - 1]?.toLowerCase() !== "e") {
      separator = index;
    }
  }
  const realText = separator >= 0 ? body.slice(0, separator) : "0";
  let imaginaryText = separator >= 0 ? body.slice(separator) : body;
  if (imaginaryText === "" || imaginaryText === "+") imaginaryText = "1";
  if (imaginaryText === "-") imaginaryText = "-1";
  const real = Number(realText);
  const imaginary = Number(imaginaryText);
  if (!Number.isFinite(real) || !Number.isFinite(imaginary)) {
    throw new Error("格式示例：15-j20、75+j10、50、open、short");
  }
  return complex(real, imaginary);
}

export function identityMatrix(): Matrix2 {
  return [[complex(1), complex(0)], [complex(0), complex(1)]];
}

export function multiplyMatrices(left: Matrix2, right: Matrix2): Matrix2 {
  return [
    [
      add(multiply(left[0][0], right[0][0]), multiply(left[0][1], right[1][0])),
      add(multiply(left[0][0], right[0][1]), multiply(left[0][1], right[1][1])),
    ],
    [
      add(multiply(left[1][0], right[0][0]), multiply(left[1][1], right[1][0])),
      add(multiply(left[1][0], right[0][1]), multiply(left[1][1], right[1][1])),
    ],
  ];
}

export function componentABCD(component: RFComponent, frequencyHz: number): Matrix2 {
  if (!(frequencyHz > 0) || !Number.isFinite(frequencyHz)) throw new Error("频率必须为有限正数");
  const omega = 2 * Math.PI * frequencyHz;
  const value = component.values.value ?? 0;

  if (component.kind === "series_l") {
    return [[complex(1), complex(0, omega * value * 1e-9)], [complex(0), complex(1)]];
  }
  if (component.kind === "series_c") {
    const impedance = divide(complex(1), complex(0, omega * Math.max(value * 1e-12, EPS)));
    return [[complex(1), impedance], [complex(0), complex(1)]];
  }
  if (component.kind === "series_r") {
    return [[complex(1), complex(Math.max(value, 0))], [complex(0), complex(1)]];
  }
  if (component.kind === "shunt_l") {
    const admittance = divide(complex(1), complex(0, omega * Math.max(value * 1e-9, EPS)));
    return [[complex(1), complex(0)], [admittance, complex(1)]];
  }
  if (component.kind === "shunt_c") {
    return [[complex(1), complex(0)], [complex(0, omega * value * 1e-12), complex(1)]];
  }
  if (component.kind === "shunt_r") {
    return [[complex(1), complex(0)], [complex(1 / Math.max(value, EPS)), complex(1)]];
  }

  const zc = Math.max(component.values.zc ?? 50, EPS);
  const theta = ((component.values.theta ?? 0) * Math.PI) / 180;
  const cosine = Math.cos(theta);
  const sine = Math.sin(theta);
  return [
    [complex(cosine), complex(0, zc * sine)],
    [complex(0, sine / zc), complex(cosine)],
  ];
}

export function cascadeABCD(components: RFComponent[], frequencyHz: number): Matrix2 {
  return components.reduce(
    (total, component) => multiplyMatrices(total, componentABCD(component, frequencyHz)),
    identityMatrix(),
  );
}

export function transformImpedance(matrix: Matrix2, load: Complex): Complex {
  const [[a, b], [cValue, d]] = matrix;
  if (isOpen(load)) return magnitude(cValue) < EPS ? OPEN : divide(a, cValue);
  const numerator = add(multiply(a, load), b);
  const denominator = add(multiply(cValue, load), d);
  if (magnitude(denominator) < EPS) return OPEN;
  return divide(numerator, denominator);
}

export function impedanceToGamma(impedance: Complex): Complex {
  if (isOpen(impedance)) return complex(1);
  return divide(add(impedance, complex(-Z0)), add(impedance, complex(Z0)));
}

export function gammaToImpedance(gamma: Complex): Complex {
  return scale(divide(add(complex(1), gamma), add(complex(1), scale(gamma, -1))), Z0);
}

export function solveNetwork(
  components: RFComponent[],
  load: Complex,
  frequencyHz: number,
): NetworkSolution {
  const input = transformImpedance(cascadeABCD(components, frequencyHz), load);
  const stages: Complex[] = [load];
  let stage = load;
  for (let index = components.length - 1; index >= 0; index -= 1) {
    stage = transformImpedance(componentABCD(components[index], frequencyHz), stage);
    stages.push(stage);
  }
  const gamma = impedanceToGamma(input);
  const gammaMagnitude = magnitude(gamma);
  const vswr = gammaMagnitude < 1 - 1e-12
    ? (1 + gammaMagnitude) / (1 - gammaMagnitude)
    : Number.POSITIVE_INFINITY;
  const returnLoss = gammaMagnitude < EPS
    ? Number.POSITIVE_INFINITY
    : -20 * Math.log10(gammaMagnitude);
  return { input, gamma, stages, magnitude: gammaMagnitude, vswr, returnLoss };
}

export function sliderToValue(position: number, spec: ParameterSpec): number {
  const ratio = position / 1000;
  return spec.logarithmic
    ? 10 ** (Math.log10(spec.min) + ratio * (Math.log10(spec.max) - Math.log10(spec.min)))
    : spec.min + ratio * (spec.max - spec.min);
}

export function valueToSlider(value: number, spec: ParameterSpec): number {
  const bounded = Math.max(spec.min, Math.min(spec.max, value));
  const ratio = spec.logarithmic
    ? (Math.log10(bounded) - Math.log10(spec.min)) / (Math.log10(spec.max) - Math.log10(spec.min))
    : (bounded - spec.min) / (spec.max - spec.min);
  return Math.round(ratio * 1000);
}

export function buildTrajectory(
  components: RFComponent[],
  load: Complex,
  frequencyHz: number,
  active: { componentId: string; parameter: ParameterKey } | null,
  sampleCount = 161,
): Complex[] {
  if (!active) return [];
  const activeIndex = components.findIndex((component) => component.id === active.componentId);
  if (activeIndex < 0) return [];
  const component = components[activeIndex];
  const parameter = COMPONENT_SPECS[component.kind].parameters.find((item) => item.key === active.parameter);
  if (!parameter) return [];

  const prefix = cascadeABCD(components.slice(0, activeIndex), frequencyHz);
  const suffix = cascadeABCD(components.slice(activeIndex + 1), frequencyHz);
  const original = component.values[active.parameter] ?? parameter.defaultValue;
  const clone = { ...component, values: { ...component.values } };
  const trajectory: Complex[] = [];

  for (let index = 0; index < sampleCount; index += 1) {
    const ratio = index / (sampleCount - 1);
    clone.values[active.parameter] = parameter.logarithmic
      ? 10 ** (Math.log10(parameter.min) + ratio * (Math.log10(parameter.max) - Math.log10(parameter.min)))
      : parameter.min + ratio * (parameter.max - parameter.min);
    const total = multiplyMatrices(multiplyMatrices(prefix, componentABCD(clone, frequencyHz)), suffix);
    trajectory.push(transformImpedance(total, load));
  }
  clone.values[active.parameter] = original;
  return trajectory;
}

function searchValues(spec: ParameterSpec, count: number, min = spec.min, max = spec.max): number[] {
  const values: number[] = [];
  const safeMin = Math.max(spec.min, min);
  const safeMax = Math.min(spec.max, max);
  for (let index = 0; index < count; index += 1) {
    const ratio = index / Math.max(1, count - 1);
    values.push(spec.logarithmic
      ? 10 ** (Math.log10(safeMin) + ratio * (Math.log10(safeMax) - Math.log10(safeMin)))
      : safeMin + ratio * (safeMax - safeMin));
  }
  return values;
}

export function optimizeTwoElementMatch(
  existing: RFComponent[],
  load: Complex,
  frequencyHz: number,
): MatchProposal | null {
  const baseline = solveNetwork(existing, load, frequencyHz);
  const topologies: [ComponentKind, ComponentKind][] = [
    ["series_l", "shunt_l"],
    ["series_l", "shunt_c"],
    ["series_c", "shunt_l"],
    ["series_c", "shunt_c"],
    ["shunt_l", "series_l"],
    ["shunt_l", "series_c"],
    ["shunt_c", "series_l"],
    ["shunt_c", "series_c"],
  ];

  let best: { kinds: [ComponentKind, ComponentKind]; first: number; second: number; score: number } | null = null;
  for (const kinds of topologies) {
    const firstSpec = COMPONENT_SPECS[kinds[0]].parameters[0];
    const secondSpec = COMPONENT_SPECS[kinds[1]].parameters[0];
    const firstValues = searchValues(firstSpec, 28);
    const secondValues = searchValues(secondSpec, 28);
    for (const first of firstValues) {
      for (const second of secondValues) {
        const candidates: RFComponent[] = [
          createComponent(kinds[0], { value: first }, "proposal-a"),
          createComponent(kinds[1], { value: second }, "proposal-b"),
        ];
        const score: number = solveNetwork([...candidates, ...existing], load, frequencyHz).magnitude;
        if (!best || score < best.score) best = { kinds, first, second, score };
      }
    }
  }
  if (!best) return null;

  for (let pass = 0; pass < 3; pass += 1) {
    const firstSpec = COMPONENT_SPECS[best.kinds[0]].parameters[0];
    const secondSpec = COMPONENT_SPECS[best.kinds[1]].parameters[0];
    const radius = 10 ** (0.55 / (pass + 1));
    const firstValues = searchValues(firstSpec, 17, best.first / radius, best.first * radius);
    const secondValues = searchValues(secondSpec, 17, best.second / radius, best.second * radius);
    for (const first of firstValues) {
      for (const second of secondValues) {
        const candidates: RFComponent[] = [
          createComponent(best.kinds[0], { value: first }, "proposal-a"),
          createComponent(best.kinds[1], { value: second }, "proposal-b"),
        ];
        const score: number = solveNetwork([...candidates, ...existing], load, frequencyHz).magnitude;
        if (score < best.score) best = { ...best, first, second, score };
      }
    }
  }

  const proposalComponents = [
    createComponent(best.kinds[0], { value: best.first }, "proposal-a"),
    createComponent(best.kinds[1], { value: best.second }, "proposal-b"),
  ];
  const result = solveNetwork([...proposalComponents, ...existing], load, frequencyHz);
  const firstText = formatComponentValue(proposalComponents[0]);
  const secondText = formatComponentValue(proposalComponents[1]);
  return {
    id: `${best.kinds.join("-")}-${best.first.toPrecision(4)}-${best.second.toPrecision(4)}`,
    components: proposalComponents,
    magnitude: result.magnitude,
    vswr: result.vswr,
    returnLoss: result.returnLoss,
    improvement: baseline.magnitude - result.magnitude,
    summary: `${firstText} → ${secondText}`,
  };
}

export function formatNumber(value: number, digits = 5): string {
  if (!Number.isFinite(value)) return "∞";
  if (Math.abs(value) < 1e-12) return "0";
  return Number(value.toPrecision(digits)).toString();
}

export function formatComplex(value: Complex, unit = " Ω"): string {
  if (isOpen(value)) return `∞${unit}`;
  return `${formatNumber(value.re)} ${value.im >= 0 ? "+" : "−"} j${formatNumber(Math.abs(value.im))}${unit}`;
}

export function formatComponentValue(component: RFComponent): string {
  const spec = COMPONENT_SPECS[component.kind];
  return `${spec.shortName} ${spec.parameters.map((parameter) =>
    `${parameter.symbol}=${formatNumber(component.values[parameter.key] ?? parameter.defaultValue, 4)} ${parameter.unit}`,
  ).join(" · ")}`;
}

export function makeContextualTips(
  solution: NetworkSolution,
  components: RFComponent[],
  frequencyHz: number,
): { level: "info" | "warning" | "success"; title: string; body: string }[] {
  const tips: { level: "info" | "warning" | "success"; title: string; body: string }[] = [];
  if (solution.magnitude <= 0.05) {
    tips.push({ level: "success", title: "匹配已经很好", body: "当前回波损耗已达到可用水平。下一步应加入器件 Q 值、封装寄生和 PCB 走线进行容差验证。" });
  } else if (solution.input.im > 1) {
    const capacitance = 1 / (2 * Math.PI * frequencyHz * solution.input.im) * 1e12;
    tips.push({ level: "info", title: "输入呈感性", body: `可先尝试约 ${formatNumber(capacitance, 4)} pF 的串联电容抵消正电抗，再处理实部偏差。` });
  } else if (solution.input.im < -1) {
    const inductance = -solution.input.im / (2 * Math.PI * frequencyHz) * 1e9;
    tips.push({ level: "info", title: "输入呈容性", body: `可先尝试约 ${formatNumber(inductance, 4)} nH 的串联电感抵消负电抗，再处理实部偏差。` });
  } else {
    tips.push({ level: "info", title: "电抗已接近抵消", body: "当前主要误差来自电阻偏离 50 Ω。建议使用一组串并联无源器件完成阻抗变换。" });
  }

  if (solution.vswr > 10) {
    tips.push({ level: "warning", title: "驻波比过高", body: "高反射可能导致功放保护、器件电压峰值升高或测量不稳定。上电测试前请限制功率。" });
  }
  if (components.length > 6) {
    tips.push({ level: "warning", title: "网络阶数偏高", body: "器件越多，寄生和容差越难控制。建议先运行智能方案，比较能否用两级无功器件简化网络。" });
  }
  const edgeComponent = components.find((component) => COMPONENT_SPECS[component.kind].parameters.some((parameter) => {
    const value = component.values[parameter.key] ?? parameter.defaultValue;
    const position = valueToSlider(value, parameter) / 1000;
    return position < 0.025 || position > 0.975;
  }));
  if (edgeComponent) {
    tips.push({ level: "warning", title: "参数接近滑块边界", body: `${COMPONENT_SPECS[edgeComponent.kind].name} 已接近允许范围边界，可能表示拓扑并不理想或需要扩展器件选型范围。` });
  }
  return tips.slice(0, 3);
}

export function serializeDesign(
  components: RFComponent[],
  frequencyHz: number,
  loadText: string,
  solution: NetworkSolution,
) {
  return {
    tool: "RF Matching Master",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    referenceImpedanceOhm: Z0,
    frequencyHz,
    loadImpedance: loadText,
    result: {
      inputImpedance: solution.input,
      reflectionCoefficient: solution.gamma,
      magnitude: solution.magnitude,
      vswr: solution.vswr,
      returnLossDb: solution.returnLoss,
    },
    components: components.map((component, index) => ({
      orderFromSource: index + 1,
      type: component.kind,
      name: COMPONENT_SPECS[component.kind].name,
      values: component.values,
    })),
  };
}
