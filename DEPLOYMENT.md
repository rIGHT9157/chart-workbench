# Chart Workbench 部署指南

服务使用 Python 3.10 或更高版本的标准库。图表、Monaco 编辑器和数据接口所需的前端文件已随项目提供，可以离线启动，可部署wsl。

## 1. 获取项目

使用有权访问该私有仓库的 GitHub 账号下载 ZIP 并解压，或在已经配置好 GitHub 身份的机器上执行：

```sh
git clone https://github.com/rIGHT9157/chart-workbench.git
cd chart-workbench
```

使用 ZIP 时进入包含 `app/`、`static/` 和本文件的目录，再执行下面的命令。

## 2. 首次启动

Linux：

```sh
python3 --version
python3 app/server.py
```

Windows PowerShell：

```powershell
python --version
python app/server.py
```

保持终端运行，用同一台机器的浏览器访问 <http://127.0.0.1:5000>。按 `Ctrl+C` 可停止服务。首页显示「尚未连接数据源」时，表示空行情接口工作正常。此时可以切换主题、设置图表周期、编辑和保存脚本。

### 从局域网访问 

要从另一台电脑访问，在容器内绑定网络接口：

```sh
TV_HOST=0.0.0.0 TV_PORT=5000 python3 app/server.py
```

在浏览器地址栏输入 `http://<ip>:5000`，工作台使用一套共享的服务端布局、设置和脚本，提供写入接口，未内置用户登录。将局域网访问限于可信设备。

## 3. 在 Linux 开机自启

以下示例适用于使用 systemd 的 Debian 或 Ubuntu 。以 root 操作，从已解压或克隆的项目根目录执行。请使用新的安装目录，并先停止占用目标端口的本项目前台进程。若已有其他服务使用 5000，可在服务文件中指定另一个空闲端口。

```sh
id chartworkbench >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin chartworkbench
install -d -m 0755 /opt/chart-workbench
cp -R app static /opt/chart-workbench/
install -d -m 0750 -o chartworkbench -g "$(id -gn chartworkbench)" /opt/chart-workbench/data
```

将以下内容保存为 `/etc/systemd/system/chart-workbench.service`。示例使用局域网地址提供访问；仅本机使用时将 `TV_HOST` 改为 `127.0.0.1`。

```ini
[Unit]
Description=Chart Workbench
After=network.target

[Service]
Type=simple
User=chartworkbench
WorkingDirectory=/opt/chart-workbench
ExecStart=/usr/bin/python3 /opt/chart-workbench/app/server.py
Environment=TV_HOST=0.0.0.0
Environment=TV_PORT=5000
Restart=on-failure
RestartSec=3

[Install]
WantedBy=multi-user.target
```

启动服务并查看状态：

```sh
systemctl daemon-reload
systemctl enable --now chart-workbench
systemctl status chart-workbench --no-pager
journalctl -u chart-workbench -n 30 --no-pager
```

## 4. 验证安装

在提供服务的机器上打开以下路径。使用自定义端口时替换地址中的 5000。

| 地址 | 新安装的预期结果 |
| --- | --- |
| `http://127.0.0.1:5000/` | 图表加载，右侧 Pine 编辑器可以打开；顶部「指标」旁有「警报」和「回放」 |
| `http://127.0.0.1:5000/udf/config` | `supports_search` 为 `true`，`exchanges` 为空数组 |
| `http://127.0.0.1:5000/udf/search?query=TEST&limit=10` | `[]` |
| `http://127.0.0.1:5000/udf/history?symbol=NO_DATA&resolution=1&from=0&to=60` | `{"s":"no_data"}` |
| `http://127.0.0.1:5000/api/pine/scripts` | 首次启动时 `scripts` 为空数组 |
| `http://127.0.0.1:5000/api/alerts` | 新安装时 `alerts` 和 `events` 均为空数组，`pollInterval` 为 10 秒 |

切换主题，保存一份脚本，然后重启服务并重新打开网页。主题和脚本应恢复。真实品种搜索、报价和 K 线需要自行在 `app/server.py` 的 `udf_response()` 中接入行情源。

### 接入行情后验证警报与回放

| UDF 接口 | 用途和数据要求 |
| --- | --- |
| `symbols` | 返回品种信息、交易时段、时区和支持的周期。用稳定且唯一的 `ticker` 标识品种。 |
| `quotes` | 警报读取 `d` 中与请求品种匹配的报价行，使用 `n` 标识品种、`v.lp` 提供最新价。可选的 `v.lp_time` 是 Unix 秒，用于识别乱序报价。 |
| `history` | 回放需要支持按起止时间及 `countback` 查询历史，返回对齐的 `t/o/h/l/c` 数组及可选成交量 `v`。时间戳使用 Unix 秒。没有历史时返回 `{"s":"no_data"}`。 |
| `time` | 回放以此接口返回的 Unix 秒确定可展示的已收盘行情。默认实现取服务器时间，拥有交易所时钟的行情源可在此接入校时。 |

在有报价的图表上选择「警报」，输入目标价格和方向。创建时的报价作为起点，随后价格从目标一侧穿到另一侧才触发。页面打开时会显示提醒，离开页面期间的触发情况可回到「触发记录」查看。

选择「回放」，输入有历史数据的日期和时间，从「下一根」开始检查行情。多图模式回放当前选中的图表。跨品种、跨周期指标以及行情源未提供的自定义多日周期暂不支持。

## 5. 运行数据与备份

服务启动时会在数据目录创建 `price_alerts.sqlite3`，保存警报规则和触发记录。图表设置与绘图模板写入 `chart_settings.json`，布局写入 `chart_layout.json`，Pine 脚本写入 `pine_scripts.json`。备份时停止服务并复制整个数据目录，若有单独指定的文件路径也一并备份。恢复时放回原位置，确保运行账号可读写，然后启动服务。升级时保留数据目录，替换应用代码与静态文件后重启服务并刷新页面。

| 环境变量 | 默认值 | 用途 |
| --- | --- | --- |
| `TV_HOST` | `127.0.0.1` | 监听地址 |
| `TV_PORT` | `5000` | 监听端口 |
| `TV_STATIC_DIR` | 项目下的 `static/` | 静态资源目录 |
| `TV_DATA_DIR` | 项目下的 `data/` | 运行数据目录 |
| `TV_LAYOUT_FILE` | 数据目录下的 `chart_layout.json` | 布局文件 |
| `TV_SETTINGS_FILE` | 数据目录下的 `chart_settings.json` | 图表设置与绘图模板 |
| `TV_PINE_FILE` | 数据目录下的 `pine_scripts.json` | 脚本文件 |
| `TV_ALERTS_DB` | 数据目录下的 `price_alerts.sqlite3` | 警报规则与触发记录 |

自定义文件位置时建议填写绝对路径。若页面能打开但保存失败，检查运行账号对数据目录的写权限。若局域网内无法打开页面，先在容器内访问首页，再检查监听地址、容器 IP 及 TCP 端口的防火墙设置。
