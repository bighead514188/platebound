# 胡闹厨房 · 重返餐盘

**Platebound** 是一款双人分屏 3D 合作解谜 Demo。午餐高峰，一个新手厨师打翻托盘，把面包和挂面扫进垃圾桶。两位玩家从桶底出发，在同一张地图里爬上灶台、搭桥、钻管道、躲开扫帚，赶在出餐前回到餐盘。

![木锅铲机关的分屏实机画面](docs/spatula.jpg)

## 开始游戏

[下载同屏单文件版](https://github.com/bighead514188/platebound/releases/latest/download/Platebound.html) · [下载完整版与联机服务器](https://github.com/bighead514188/platebound/releases/latest/download/Platebound-Demo.zip) · [版本说明](https://github.com/bighead514188/platebound/releases/latest)

- **同屏双人** 适合两个人共用一台手机、平板或电脑。首次开局播放约 14 秒实时 3D 动画。点「跳过」或按空格可以跳过动画。
- **联机合作** 适合两台设备。双方打开同一台游戏服务器的网址。房主创建房间，另一人输入显示的六位房间码。两人到齐后直接从垃圾桶底开始。两端都能看到分屏和搭档的当前状态。
- **操作指南 → 观看通关演示** 会重放一套连续双人按键，包括全部谜题的解法。点暂停按钮或按 Esc 可暂停或退出。演示不会增加玩家存档进度。

请使用支持 WebGL 2 的新版浏览器并开启硬件加速。触屏设备默认流畅画质，其他设备默认自适应。可在设置中切换高清、自适应或流畅。流畅模式限制分辨率并关闭动态阴影与镜头后期。首次操作后开启配乐，菜单右上角可静音。

### 手机和平板

使用 Safari 或 Chrome 打开游戏服务网址。横屏左边是面包、右边是挂面，竖屏上面是面包、下面是挂面。在各自画面里拖动左侧摇杆移动，右手同时点「跳跃」或「互动」。点「变形」可以让面包折叠或卷曲，点「选段」可以改变挂面的受热部位。点右上角暂停可回溯存档。

同屏双人可以同时触控两组摇杆和按钮。联机时只显示自己角色的触控区。手机浏览器若仅预览下载的 HTML 文件，请改用游戏服务网址。

### 键盘

| 动作 | 左屏面包 | 右屏挂面 | 联机时每位玩家 |
| --- | --- | --- | --- |
| 移动 | WASD | 方向键 | WASD |
| 跳跃 | 空格 | J | 空格 |
| 互动 | E | K | E |
| 变形或选择部位 | Q | L | Q |
| 回到当前存档点 | R | R | R |
| 暂停 / 选择已抵达的存档点 | Esc | Esc | Esc |

面包按 Q 循环切换正常、折叠和卷曲。吸水会增重，滚轮可以挤水，烘烤和冷冻作用于整片。挂面按 L 循环选择前端、中段、后端和全身。留意头顶路标、两侧状态栏和屏幕下方的互动提示。向前移动即朝厨房深处走。跳上罐头时，按着前进键，每次落稳再起跳。

八个自动存档点分布在一张连续地图里。失足会把失误的角色送回落脚点，主动回溯会重置两人的机关进度。同屏模式将到过的最远存档点保存在浏览器中。联机房间把进度保存在进程内存里，离开房间或停服后不保留。

## 运行与部署

### 交付包

- 单文件版 `Platebound.html` 内嵌同屏游戏、演示、音频和纹理。使用桌面浏览器打开。若环境禁止打开文件网址，可通过普通静态服务器提供这个文件。
- 完整压缩包的 `Platebound/` 下包含源代码、`dist/` 前端产物、`node_modules/ws/` 运行时依赖、单文件版与中文文档。使用 Node.js 22.12+ 或 24，在解压目录运行 `node server.js` 即可启动联机版。

### 从源码构建

使用 Node.js 22.12+ 或 24 和 npm，按顺序运行以下命令。

```sh
npm ci
npm run build
npm start
```

默认监听 `0.0.0.0:3000`。本机浏览器访问 `http://localhost:3000/`。用环境变量 `PORT` 修改端口。开发时 `npm run dev` 启动 Vite。开发模式的联机请求代理至 3000 端口，需同时运行 Node 服务。修改模拟逻辑后重启 Node 服务。

| 使用场景 | 连接方式 |
| --- | --- |
| 局域网 | 双方打开房主服务器的局域网 IP 和端口，例如 `http://192.168.1.50:3000/`，需网络互通 |
| 公网 | 将项目放在能运行常驻 Node 进程并支持 WebSocket 的主机。构建命令为 `npm ci && npm run build`，启动命令为 `npm start`。双方打开同一个 HTTPS 域名 |
| 云端私有预览 | 供环境所有者验收。同一个账号可用两扇浏览器窗口试联机。外部搭档需要可共同访问的服务地址 |

公网部署需将站点根路径与 `/play` 的 WebSocket Upgrade 一并转发到同一个 Node 进程。HTTPS 页面自动连接 WSS。健康检查为 `GET /health`。仓库内的 `render.yaml` 提供单实例服务配置示例。静态托管可运行同屏版，房间依赖后端。此 Demo 用随机房间码分配座位，未提供账号、断线续房、跨实例同步或生产级反滥用服务。

## 开发与测试

| 命令 | 用途 |
| --- | --- |
| `npm test` | 角色几何、镜头构图、谜题、存档、回放和房间协议 |
| `npm run test:live` | 两个 WebSocket 客户端从桶底到餐盘，逐帧比对快照 |
| `npm run test:browser` | 在构建后用 Playwright 和两个 Chromium 进程验收同屏与联机 UI。设置 `CHROMIUM` 可指定浏览器路径 |
| `npm run test:touch` | 在构建后用 Chromium 模拟手机双指操作、横竖屏切换和技能按钮 |
| `npm run standalone` | 构建 `release/Platebound.html` |
| `npm run record` | 从测试路线重新录制 `src/duet.json`，然后运行 `npm test` 验证回放 |

渲染采用 Three.js 和 WebGL 2。双视口共享地图，分别跟踪角色，独立采样景深。面包使用可变形切片网格，挂面按身体部位曲线变形。机关和通道采用固定规则和轨迹。共享模拟每秒更新 60 次。联机时服务端处理按键和碰撞，每秒发送 20 次快照，客户端插值显示角色动作。

- `src/level.js` 和 `src/sim.js` 定义平台、角色状态、碰撞、机关和提示。
- `src/actors.js`、`src/kitchen.js`、`src/counters.js`、`src/finale.js` 构建角色和后厨。
- `src/intro.js`、`src/view.js`、`src/lens.js` 负责电影镜头、第三人称跟随和画面后期。
- `src/main.js`、`src/touch.js`、`src/sfx.js` 和 `server.js` 负责输入、触屏、菜单、音效和联机。

详见[谜题解法与验收说明](docs/QA.md)。实机截图包括[开场](docs/intro.jpg)、[垃圾桶](docs/bin.jpg)、[砧板](docs/board.jpg)和[出餐前的扫帚](docs/chefs.jpg)。

## 美术与声音

菜单主画面和材质图集为本项目生成。实机角色、厨具与动画由代码搭建。音乐为 Sound 生成的原创器乐，动作音效由 Web Audio 合成。中文标题使用 Ma Shan Zheng 子集，许可见 [OFL](public/OFL.txt)。Three.js 的 MIT 许可见 [THREE-LICENSE](public/THREE-LICENSE.txt)，ws 许可见 [WS-LICENSE](docs/WS-LICENSE.txt)。
