[![English](https://img.shields.io/badge/English-0969da?style=for-the-badge)](./README.md)

<div align="center">

# RF Matching Master

### 交互式 50 Ω 射频阻抗匹配与 Smith 圆图工程工作台

面向射频工程师、硬件开发者与微波课程学习者的现代化本地 Web 工具。  
自由构建设备链路，实时观察阻抗轨迹，并快速寻找低反射匹配方案。

[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=081018)](https://react.dev/)
[![Vinext](https://img.shields.io/badge/Vinext-1.0_beta-7C3AED)](https://github.com/cloudflare/vinext)
[![Node](https://img.shields.io/badge/Node.js-%3E%3D22.13-5FA04E?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Tests](https://img.shields.io/badge/RF_math_tests-passing-22C55E)](#测试与构建)

[功能概览](#功能概览) · [快速开始](#快速开始) · [数学模型](#数学模型) · [项目结构](#项目结构) · [工程注意事项](#工程注意事项)

</div>

> [!NOTE]
> 所有计算均在浏览器本地完成。设计参数默认保存在浏览器 `localStorage` 中，不会上传用户文件或电路数据。

## 为什么使用 RF Matching Master？

传统在线 Smith Chart 工具常被限制在固定的 L、π 或 T 型拓扑中。本项目使用动态器件链与 ABCD 矩阵级联，让用户可以自由组合串联、并联与分布参数器件，并立即看到每一级网络如何改变负载阻抗。

| 能力 | 说明 |
| --- | --- |
| 动态拓扑 | 自由添加、删除、拖拽重排器件，不局限于固定匹配结构 |
| 实时 Smith Chart | 滑块变化即时映射到阻抗轨迹、级联节点和最终输入点 |
| 工程指标 | 同步计算输入阻抗、反射系数、VSWR、回波损耗与匹配评分 |
| 智能建议 | 搜索两级无源 L/C 匹配方案，并提供参数边界与高驻波提示 |
| 本地数据 | 自动保存设计，支持 JSON 导入/导出及结果复制 |
| 可复现输出 | 导出节点 CSV、Smith Chart PNG 和完整设计 JSON |

## 功能概览

### 动态器件链

支持以下理想器件：

- 串联电感：`0.1–100 nH`
- 并联电感：`0.1–100 nH`
- 串联电容：`0.1–20 pF`
- 并联电容：`0.1–20 pF`
- 串联电阻：`0–200 Ω`
- 并联电阻：`1–1000 Ω`
- 理想传输线：`Zc = 5–200 Ω`，电长度 `0–360°`

每个器件都具有独立滑块和精确数值输入框。器件顺序改变后，计算结果和图形会自动更新。

### 高性能 Smith Chart

- 恒阻圆、恒抗圆、恒导圆与恒纳圆网格
- 高 DPI Canvas 渲染
- 静态网格层和动态轨迹层分离，减少交互重绘开销
- 鼠标悬停读取归一化阻抗、实际阻抗与反射系数
- 级联节点、当前终点和参数扫描轨迹联动高亮
- 支持隐藏网格、节点或轨迹，并可下载 PNG

### 匹配助手

内置优化器会遍历常见两级串/并联 L/C 组合，对候选值进行搜索与局部细化，并按照反射系数大小选择更优方案。界面还会根据当前状态提供：

- VSWR 和回波损耗目标提示
- 容性或感性负载的调参方向
- 参数接近滑块边界的警告
- 高驻波功率风险提示
- 器件 Q 值、SRF、PCB 寄生与 VNA 验证建议

## 快速开始

### Windows 一键启动

1. 安装 [Node.js 22](https://nodejs.org/) 或更高版本。
2. 下载或克隆本仓库。
3. 双击 `start-rf-matching-master.bat`。

启动器会自动检查运行环境、在首次启动时安装依赖，并在本地服务就绪后打开浏览器。保持启动窗口开启，按 `Ctrl+C` 可停止服务。

### 命令行启动

```bash
git clone <your-repository-url>
cd rf-matching-master
pnpm install
pnpm dev
```

浏览器访问：<http://localhost:3000/>

### 生产构建

```bash
pnpm build
pnpm start
```

## 使用流程

1. 输入工作频率，例如 `2.4 GHz`。
2. 输入负载阻抗，例如 `15-j20 Ω`。
3. 从器件库加入串联、并联或传输线器件。
4. 拖动参数滑块，观察 Smith Chart 轨迹和实时指标。
5. 将最终点调向圆心，或使用“智能生成两级匹配方案”。
6. 导出 JSON、CSV 或 PNG，保存设计与分析结果。

## 数学模型

系统参考阻抗固定为：

$$Z_0 = 50\ \Omega$$

输入反射系数为：

$$\Gamma = \frac{Z_{in}-Z_0}{Z_{in}+Z_0}$$

驻波比与回波损耗分别为：

$$VSWR = \frac{1+|\Gamma|}{1-|\Gamma|}$$

$$RL = -20\log_{10}|\Gamma|$$

网络从负载端向源端逐级回推。串联阻抗、并联导纳与理想传输线分别采用以下 ABCD 矩阵：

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

级联矩阵为 $M=M_1M_2\cdots M_n$，最终输入阻抗为：

$$Z_{in}=\frac{AZ_L+B}{CZ_L+D}$$

实现中对开路、短路、极小分母、非有限数值和接近 $|\Gamma|=1$ 的情况进行了保护，避免异常输入导致界面崩溃。

## 技术栈

- **TypeScript 5.9**：类型安全的 RF 数学核心与 UI 状态
- **React 19**：组件化交互界面
- **Vinext + Vite**：开发服务器与生产构建
- **Canvas 2D**：高 DPI Smith Chart 和轨迹绘制
- **CSS**：自适应专业工程仪表盘界面
- **Node Test Runner**：数学模型与渲染内容测试

## 项目结构

```text
rf-matching-master/
├─ app/
│  ├─ components/
│  │  ├─ RFWorkbench.tsx       # 主工作台与状态管理
│  │  ├─ SmithChart.tsx        # 双层 Canvas Smith Chart
│  │  ├─ ComponentChain.tsx    # 动态器件链与参数控制
│  │  └─ AdvisorPanel.tsx      # 匹配评分、优化与工程提示
│  ├─ lib/rf.ts                # 复数、ABCD、级联与优化算法
│  ├─ globals.css              # 全局设计系统与响应式布局
│  ├─ layout.tsx               # 页面元数据
│  └─ page.tsx                 # 应用入口
├─ public/                     # 图标与社交预览图
├─ scripts/wait-and-open.ps1   # Windows 启动辅助脚本
├─ tests/                      # RF 数学与 SSR 测试
├─ start-rf-matching-master.bat
└─ package.json
```

## 测试与构建

运行完整验证：

```bash
pnpm test
```

测试覆盖：

- 复阻抗字符串解析
- 串联器件与传输线 ABCD 计算
- Smith Chart 中心点与边界点映射
- 两级匹配优化器的实际改善效果
- 服务端渲染内容和无障碍标签
- 生产构建完整性

## 数据导入与导出

| 格式 | 用途 |
| --- | --- |
| JSON | 保存完整频率、负载、器件链与计算结果；也可再次导入 |
| CSV | 导出每一级级联节点的阻抗数据，便于表格分析 |
| PNG | 保存当前 Smith Chart、轨迹与最终匹配点 |
| Clipboard | 快速复制结构化计算结果 |

## 工程注意事项

本工具使用理想集总元件和理想无损传输线模型，适合拓扑探索、初值估算、教学演示和设计沟通。实际硬件中还需要考虑：

- 电感和电容的 Q 值、自谐振频率与容差
- 器件封装、焊盘、过孔与接地回路寄生
- PCB 介电常数、损耗角正切、线宽和铜厚
- 功率器件的电压、电流与热限制
- 偏置网络、稳定性和带宽目标
- EM 仿真、去嵌入与 VNA 实测校准

> [!WARNING]
> 高 VSWR 条件下请勿直接连接高功率功放。应先降低输出功率，并确认器件耐压、电流峰值和负载稳定性。

## 参与改进

欢迎提交 Issue 或 Pull Request。建议在提交前运行：

```bash
pnpm test
pnpm lint
```

如果修改了 RF 数学核心，请同时补充对应的边界条件和数值测试。

---

<div align="center">

为更直观的 50 Ω 阻抗匹配设计而构建。

</div>
