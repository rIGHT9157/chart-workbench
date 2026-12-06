# 更新与修复记录

## 2026-12-06

### 新增与升级

- **Pine Script v5/v6 独立编译与运行引擎**（`static/pine_engine.js`）：
  - 支持缩进块级控制流（`if / else if / else` 语句与表达式、`for ... to ... by`、`for ... in`、`while`、`switch`、`break / continue`）。
  - 支持用户自定义函数（单行/多行、默认参数、命名参数、隐式返回）、`var / varip` 跨 K 线持久化、复合赋值（`:=`、`+=`、`-=`、`*=`、`/=`、`%=`）、元组解构与类型声明。
  - 支持完整 `input.*` 参数（含 `input.color` 原生取色器、`options` 下拉与无类型 `input(...)` 自动推断），以及 `ta.*`、`math.*`、`str.*`、`array.*`（含 `array.new<T>` 与点语法）、`matrix.*`、`map.*`、`color.*`、`line.*`、`label.*`、`box.*`、`linefill.*`、`table.*`、`position.*`、`font.*`、`chart.*`、`polyline.*`、`bgcolor` 等常用命名空间。
  - 支持无 `plot()` 的纯绘图脚本（自动挂载隐藏占位序列）。
- **高 DPI 绘图叠加层**（`PineDrawingOverlay`）：
  - 基于 Charting Library `timeScale` 与 `priceScale` 实时对齐，在 Canvas 叠加层渲染 `bgcolor`、`box`、`line`、`label` 与 9 锚点 `table`，兼容多图布局与 K 线回放视图。
- **脚本文件导入**（`static/pine_editor.js`）：
  - 编辑器「更多」菜单新增导入 `.pine` / `.txt` / `.js` 文件（上限 `2 MB`），自动提取 `indicator` / `study` / `strategy` 标题。
- **图表指标持久化强化**（`static/index.html`、`static/pine_editor.js`）：
  - 添加指标时严格先保存脚本定义（`/api/pine/scripts`），再等待图表布局保存完成（`/api/chart/layout`），并在冲突或失败时给出明确提示。
  - 订阅 `study_event` 与 `study_properties_changed` 事件，在界面中增删、隐藏指标或修改参数后立即保存布局。
- **服务端错误日志与安全加固**（`app/server.py`）：
  - 仅记录 HTTP `4xx / 5xx` 与 `{"s": "error"}` 响应日志，减少正常运行时的磁盘与 journald 占用。
  - 禁用静态目录浏览（返回 `404`），为持久化 JSON 接口增加 `16 MB` 请求体上限（超限返回 `413`）。

### 问题修复

- 修复分钟/秒级小周期下大回溯窗口 Pine 脚本（如循环动态索引 `src[j]` 或大数值周期 `input` 参数）因初始拉取 K 线根数不足导致不绘制的问题：`pine_engine.js` 现会自动追踪动态历史索引与数值输入默认窗口，并在 `init()` 与 `main()` 阶段调用 `ctx.setMinimumAdditionalDepth(...)` 通知图表库自动补足历史 K 线。
- 修复 `ta.crossover` / `ta.crossunder` / `ta.change` / `ta.mom` 在首根 K 线深度探测时因短路求值导致 `"not enough depth"` 报错的问题。
- 修复 `color.new` / `color.rgb` / `color.from_gradient` 传入命名参数（如 `transp = 0`）解析失败，以及无类型 `input(false, ...)` 被误判为整数参数的问题。
- 修复多图/切周期及实时 K 线跳动下绘图叠加层坐标异常（`firstValue` 为 `NaN` 未回退主序列、`timePointToIndex` 越界、实时 K 线重复生成标签、脚本另存后 `metainfo.id` 闭包过旧）。
- 修复 `PineDrawingOverlay` 仅查询首个 `iframe` 导致 K 线回放弹窗中 Pine 绘图不显示的问题。
- 修复 PineJS 模式省略 `plots` 字段时触发 `TypeError` 的问题，并清理 `static/pine_editor.js` 迁移后残留的旧编译器死代码。
- 修复后台标签页触发 `saveChartLayout(0)` 时依赖 `requestAnimationFrame` 可能挂起的问题。
- 修复初始化报错提示直接拼接 `e.message` 到 `innerHTML` 的风险，改为 `textContent` 安全渲染。
- 修复移除或删除指标时未校验 `tvChartPersistence.save()` 返回结果导致冲突/失败仍提示成功的问题。

## 2026-11-30

- **绘图工具与模板**：补齐 55 个工具栏按需加载资源，支持绘图样式保存为模板并在刷新后重新套用。
- **价格警报**：支持向上/向下穿越目标价监测、持久化存储与最近 100 条触发记录查看。
- **K 线回放**：支持选择历史起点逐根或倍速（0.5× / 1× / 2× / 4×）回放已收盘 K 线，退出后恢复原布局。
