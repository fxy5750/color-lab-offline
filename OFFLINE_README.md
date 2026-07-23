# 色研所离线版

项目中的 Noto Sans SC 和 DM Mono 已改为本地字体，构建后的页面不会请求 Google Fonts 或其他在线字体服务。

## 运行离线成品

1. 安装 Node.js 22 或更高版本。
2. 双击 `start-offline.cmd`。
3. 打开终端中显示的 `http://127.0.0.1:4173/`。
4. 按 `Ctrl+C` 停止服务。

也可以在项目目录运行：

```powershell
node offline-server.mjs
```

离线成品位于 `dist/`，本地字体及许可文件位于 `dist/fonts/`。

## 使用 HBuilder

请在 HBuilder 中运行 `dist/index.html`，不要运行项目根目录的 `index.html`。根目录入口需要 Vite 编译 `src/main.tsx`，作为普通静态页面运行会白屏；`dist/index.html` 已经完成构建，并使用可在子目录中加载的相对资源路径。

## 继续开发

源码、锁文件和配置均保留在压缩包中。已有依赖时运行 `pnpm dev`；重新安装依赖需要可用的 pnpm 软件包缓存或网络连接。
