# Chart Workbench

中文图表工作台，支持图表布局保存、主题切换、自定义周期和右侧 Pine 编辑器。编辑器在浏览器本地执行支持的 Pine 语法。图表与编辑器的前端资源随项目提供。

本版本使用同源的空行情接口。首次打开会显示「尚未连接数据源」，品种搜索和 K 线均为空。图表设置、布局和自行保存的脚本会写入本机的 `data/` 目录。

在项目根目录用 Python 3.10 或更高版本运行：

```sh
python app/server.py
```

在浏览器访问 <http://127.0.0.1:5000>。Linux 若只有 `python3` 命令，请使用 `python3 app/server.py`。

局域网访问、PVE LXC 开机自启、备份和安装验证见[中文部署指南](DEPLOYMENT.md)。

TradingView 图表库的使用和分发受其授权条款约束。Monaco Editor 的许可证与第三方声明随源码保存在 `static/monaco/`。
