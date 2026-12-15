[![简体中文](https://img.shields.io/badge/%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-0969da?style=for-the-badge)](./README.zh-CN.md)

<div align="center">

# RF Matching Master

### Interactive 50 Ω impedance matching and Smith chart workbench

A local web app for RF engineers, hardware developers, and microwave engineering students.  
Build a network, watch the impedance move in real time, and find a match that minimizes reflection.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=081018)](https://react.dev/)
[![Vinext](https://img.shields.io/badge/Vinext-1.0_beta-7C3AED)](https://github.com/cloudflare/vinext)
[![Node](https://img.shields.io/badge/Node.js-%3E%3D22.13-5FA04E?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Tests](https://img.shields.io/badge/RF_math_tests-passing-22C55E)](#tests-and-build)

[Features](#features) · [Quick start](#quick-start) · [Mathematical model](#mathematical-model) · [Project structure](#project-structure) · [Hardware considerations](#hardware-considerations)

</div>

> [!NOTE]
> All calculations run in your browser. Designs are saved in `localStorage` by default. Files and circuit data stay on your device.

## Why RF Matching Master?

Explore networks beyond fixed L, π, and T topologies. The app cascades ABCD matrices for a chain of series, shunt, and distributed elements so you can see how each stage transforms the load.

| Capability | What you can do |
| --- | --- |
| Flexible topology | Add, remove, and drag components into any order |
| Live Smith chart | Watch the trace, intermediate nodes, and input point move as you adjust sliders |
| Metrics | Track input impedance, reflection coefficient, VSWR, return loss, and match score |
| Matching assistant | Search two-element passive LC networks and check parameter limits and high VSWR warnings |
| Local storage | Autosave designs, import or export JSON, and copy results |
| Reproducible outputs | Export node data as CSV, charts as PNG, and designs as JSON |

## Features

### Component chain

Choose from these ideal elements.

- Series inductor `0.1–100 nH`
- Shunt inductor `0.1–100 nH`
- Series capacitor `0.1–20 pF`
- Shunt capacitor `0.1–20 pF`
- Series resistor `0–200 Ω`
- Shunt resistor `1–1000 Ω`
- Ideal transmission line with `Zc = 5–200 Ω` and electrical length `0–360°`

Each element has a slider and a numeric input for precise adjustments. Reordering the chain updates the calculations and chart automatically.

### Smith chart rendering

- Grids for constant resistance, reactance, conductance, and susceptance
- High-DPI Canvas rendering
- Separate static grid and dynamic trace layers to reduce redraws
- Hover readouts for normalized impedance, actual impedance, and reflection coefficient
- Linked highlighting of cascade nodes, the endpoint, and parameter sweeps
- Independent visibility controls for grids, nodes, and traces, plus PNG export

### Matching assistant

The optimizer searches common two-element series and shunt LC combinations, refines candidates locally, and ranks them by reflection coefficient magnitude. The interface also offers guidance based on the current design.

- VSWR and return loss targets
- Tuning direction for capacitive and inductive loads
- Warnings near slider limits
- Power risks at high VSWR
- Component Q, SRF, PCB parasitics, and VNA verification

## Quick start

### Windows launcher

1. Install [Node.js 22](https://nodejs.org/) or later.
2. Download or clone this repository.
3. Double-click `start-rf-matching-master.bat`.

The launcher checks your environment, installs dependencies on first use, and opens the browser when the local server is ready. Leave the window open. Press `Ctrl+C` to stop the server.

### Command line

```bash
git clone <your-repository-url>
cd rf-matching-master
pnpm install
pnpm dev
```

Open <http://localhost:3000/> in your browser.

### Production build

```bash
pnpm build
pnpm start
```

## Designing a match

1. Enter the operating frequency, such as `2.4 GHz`.
2. Enter the load impedance, such as `15-j20 Ω`.
3. Add series elements, shunt elements, or transmission lines from the library.
4. Adjust the sliders and watch the Smith chart and live metrics.
5. Move the endpoint toward the center or choose **智能生成两级匹配方案** to generate a two-element match.
6. Export JSON, CSV, or PNG to save the design and results.

## Mathematical model

The system uses a fixed reference impedance.

$$Z_0 = 50\ \Omega$$

The input reflection coefficient is

$$\Gamma = \frac{Z_{in}-Z_0}{Z_{in}+Z_0}$$

VSWR and return loss follow from the reflection coefficient.

$$VSWR = \frac{1+|\Gamma|}{1-|\Gamma|}$$

$$RL = -20\log_{10}|\Gamma|$$

The calculation proceeds from load to source. The following ABCD matrices represent series impedance, shunt admittance, and an ideal transmission line, respectively.

$$
M_{series}=\begin{bmatrix}1 & Z\\0 & 1\end{bmatrix},\qquad
M_{shunt}=\begin{bmatrix}1 & 0\\Y & 1\end{bmatrix}
$$

$$
M_{line}=\begin{bmatrix}
\cos\theta & jZ_c\sin\theta\\
j\frac{\sin\theta}{Z_c} & \cos\theta
\end{bmatrix}
$$

For a cascade $M=M_1M_2\cdots M_n$, the input impedance is

$$Z_{in}=\frac{AZ_L+B}{CZ_L+D}$$

The implementation handles open and short circuits, near-zero denominators, nonfinite values, and cases near $|\Gamma|=1$ to keep the interface responsive.

## Technology

- **TypeScript 5.9** for RF calculations and typed UI state
- **React 19** for interactive components
- **Vinext + Vite** for development and production builds
- **Canvas 2D** for high-DPI Smith charts and traces
- **CSS** for the responsive dashboard
- **Node Test Runner** for math and rendering tests

## Project structure

```text
rf-matching-master/
├─ app/
│  ├─ components/
│  │  ├─ RFWorkbench.tsx       # Workbench and state management
│  │  ├─ SmithChart.tsx        # Two-layer Canvas chart
│  │  ├─ ComponentChain.tsx    # Component chain and controls
│  │  └─ AdvisorPanel.tsx      # Scoring, optimization, and tips
│  ├─ lib/rf.ts                # Complex numbers, ABCD, cascades, optimization
│  ├─ globals.css              # Global styles and responsive layout
│  ├─ layout.tsx               # Page metadata
│  └─ page.tsx                 # Application entry point
├─ public/                     # Icons and social previews
├─ scripts/wait-and-open.ps1   # Windows launcher helper
├─ tests/                      # RF math and SSR tests
├─ start-rf-matching-master.bat
└─ package.json
```

## Tests and build

Run the full validation suite.

```bash
pnpm test
```

The suite covers the following cases.

- Complex impedance string parsing
- ABCD calculations for series elements and transmission lines
- Smith chart center and boundary mapping
- Measured improvement from two-element optimization
- Server-rendered content and accessibility labels
- Production build integrity

## Import and export

| Format | Purpose |
| --- | --- |
| JSON | Save and reload frequency, load, component chain, and results |
| CSV | Analyze impedance at each cascade node in a spreadsheet |
| PNG | Capture the chart, trace, and final match |
| Clipboard | Copy structured results |

## Hardware considerations

The model uses ideal lumped elements and lossless transmission lines. Use it to compare topologies, estimate starting values, teach matching, and discuss designs. For hardware, account for the following factors.

- Inductor and capacitor Q, self-resonant frequency, and tolerances
- Package, pad, via, and ground return parasitics
- PCB permittivity, loss tangent, trace width, and copper thickness
- Voltage, current, and thermal limits of power devices
- Bias networks, stability, and bandwidth targets
- EM simulation, de-embedding, and calibrated VNA measurements

> [!WARNING]
> Avoid connecting a high-power amplifier directly to a high-VSWR load. Reduce output power first and check voltage ratings, peak currents, and load stability.

## Contributing

Issues and pull requests are welcome. Before submitting, run the following checks.

```bash
pnpm test
pnpm lint
```

When changing the RF math, include numerical and boundary tests for the affected cases.

---

<div align="center">

Built to make 50 Ω impedance matching easier to visualize.

</div>
