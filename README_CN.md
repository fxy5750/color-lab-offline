# 色研所 Color Lab

[English](README.md) | **简体中文**

色研所是一个用于查询颜色名称、观察数字色彩参数与探索配色关系的静态网页工具。用户可以通过选色板、色轮、HEX 输入或颜色名称搜索定位颜色，并查看日常通用名称、接近的中国传统色和感知色差。

在线地址：[https://fxy5750.github.io/color-lab-offline/](https://fxy5750.github.io/color-lab-offline/)

> 颜色名称采用感知近似匹配，不代表唯一或权威的颜色命名标准；显示结果也可能受到屏幕、色彩配置和资料来源影响。

## 主要功能

- HSV / HSB、HSL 和色轮三种选色方式。
- 支持输入 HEX，或搜索“蓝色”“金色”“黛蓝”等中英文颜色名称。
- 展示色相、饱和度、明度及 RGB 数值。
- 使用 Lab 色彩空间和 CIEDE2000 计算感知色差。
- 对低饱和度颜色进行中性色保护，减少暖灰与紫灰等跨色相误判。
- 中文模式同时展示日常通用名和接近的中国传统色名。
- 提供类似色、互补色、分裂互补、三角色等配色关系。
- 数字色彩理论区域支持点击中心色块调用系统拾色器。
- Noto Sans SC 与 DM Mono 字体已本地化，构建成品可离线使用。

## 环境要求

- Node.js 22 或更高版本
- pnpm 10 或兼容版本

## 本地开发

```powershell
pnpm install
pnpm dev
```

启动后访问终端显示的本地地址，默认通常为：

```text
http://localhost:5173/
```

## 构建与检查

```powershell
pnpm test
```

该命令会执行颜色准确性回归测试、TypeScript 类型检查和 Vite 生产构建，生成结果位于 `dist/`。

也可以只运行生产构建：

```powershell
pnpm build
```

## 离线使用

项目中的网页资源、颜色数据库和字体均已保存在本地。完成构建后，可以双击：

```text
start-offline.cmd
```

或者运行：

```powershell
node offline-server.mjs
```

然后访问：

```text
http://127.0.0.1:4173/
```

按 `Ctrl+C` 可以停止离线服务器。字体和对应许可文件位于 `public/fonts/`，构建时会复制到 `dist/fonts/`。

### 使用 HBuilder 运行

HBuilder 只能直接运行已经构建好的静态文件，不能直接编译项目根目录中的 React / TypeScript 源码。

1. 先确认项目中存在 `dist/index.html`；如果没有，运行 `pnpm build`。
2. 在 HBuilder 中运行 `dist/index.html`，不要运行项目根目录的 `index.html`。
3. 本地构建使用相对资源路径，因此即使 HBuilder 将 `dist/` 放在子目录地址下，JS、CSS 和字体也可以正常加载。

项目根目录的 `index.html` 是 Vite 开发入口，其中包含 `src/main.tsx`，只能通过 `pnpm dev` 启动，作为普通静态页面运行会出现白屏。

## GitHub Pages 部署

本项目部署在仓库子路径 `/color-lab-offline/`。`vite.config.ts` 会在 GitHub Pages 构建时使用该基础路径，本地和离线构建则使用相对路径 `./`。

1. 将项目提交到 `color-lab-offline` 仓库的 `main` 分支。
2. 打开仓库的 `Settings → Pages`。
3. 在 `Build and deployment → Source` 中选择 `GitHub Actions`。
4. 推送代码后，等待 `Deploy Color Lab to GitHub Pages` 工作流完成。
5. 访问 [https://fxy5750.github.io/color-lab-offline/](https://fxy5750.github.io/color-lab-offline/)。

部署工作流位于 `.github/workflows/deploy-pages.yml`，会自动安装依赖、构建 `dist` 并发布 Pages。它不会覆盖 `https://fxy5750.github.io/` 根地址上的 Hexo 博客。

## 修改颜色名称数据

日常通用色名配置位于：

```text
src/data/common-color-names.json
```

主要字段：

- `exactColors`：精确 HEX 与名称映射，可配置搜索别名，例如 `#FFD700 → 金色`。
- `priorityRanges`：需要优先识别的色相、最低饱和度和最低明度范围。
- `hueFamilies`：通用色相名称、搜索别名、参考色相与区间。

其中 `hueRange` 和 `range` 使用 0–360° 色相角；`minSaturation`、`minValue` 使用 0–1 数值。

中国传统色数据库位于：

```text
src/data/chinese-traditional-colors.json
```

数据库当前包含 742 个中国传统色名。修改 JSON 后运行 `pnpm test`，确认类型检查和构建均通过。

## 项目结构

```text
src/App.tsx                              主界面、颜色匹配与交互逻辑
src/color.ts                             色彩转换、色名查询与配色计算
src/styles.css                           页面样式与本地字体声明
src/data/common-color-names.json         日常通用颜色名称配置
src/data/chinese-traditional-colors.json 中国传统色数据库
public/fonts/                            本地字体及许可文件
.github/workflows/deploy-pages.yml       GitHub Pages 自动部署
offline-server.mjs                       离线静态服务器
dist/                                    生产构建结果
```

卡片分开显示当前 HEX 和候选色样，每个候选附有 CIEDE2000 色差（`ΔE00`）。色差越小，候选色越接近当前色。色相区间表示通用色系，精确色值和优先规则可进一步细化日常名称。

## 引用声明

### 建站初衷

色研所希望把抽象的色彩参数变成可操作、可观察的学习体验，帮助使用者理解色相、饱和度、明度与亮度的区别，并从颜色名称和配色关系中建立更直观的色彩认知。

本站是色彩学习与探索工具，不是权威色彩标准。颜色名称采用感知近似匹配，不同资料、算法或显示设备可能产生不同结果。

### 使用的开源项目与数据

- [React](https://react.dev/)：界面与交互，MIT License。
- [Vite](https://vite.dev/)：本地开发与构建，MIT License。
- [TypeScript](https://www.typescriptlang.org/)：类型系统，Apache License 2.0。
- [Culori](https://culorijs.org/)：色彩空间转换与 CIEDE2000，MIT License。
- [Color Name List](https://github.com/meodai/color-names)：国际颜色名称数据，MIT License。
- [Chinese Traditional Colors DB](https://github.com/nevertoday/zhongguo-traditional-colors)：中国传统色名数据，MIT License。项目内许可文件为 `src/data/chinese-traditional-colors.LICENSE.txt`。
- [Google Fonts](https://fonts.google.com/)：Noto Sans SC 与 DM Mono，SIL Open Font License 1.1。许可文件位于 `public/fonts/`。

第三方项目、数据和字体分别遵循其原始许可。本仓库若需要为自身代码声明统一的公开使用许可，应另外添加项目级 `LICENSE` 文件。

## 意见反馈

发现颜色名称、区间或交互问题，欢迎发送邮件：

[fxy5750@163.com](mailto:fxy5750@163.com?subject=%E8%89%B2%E7%A0%94%E6%89%80%E6%84%8F%E8%A7%81%E5%8F%8D%E9%A6%88)
