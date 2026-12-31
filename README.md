# Surge 模块

每个模块都有独立的说明、测试和发布文件。复制下表的模块链接，在 Surge 的「模块」中选择通过 URL 安装，启用模块和脚本后，用经过 Surge 的浏览器打开对应入口。

| 模块 | 类型 | 用途 | 安装链接 | 浏览器入口 |
| --- | --- | --- | --- | --- |
| [TUF 家长控制](./tuf-parents/) | 路由器管理 | 管理华硕 TUF-BE6500 的上网时段、设备和临时封锁 | [TUF-Parents.sgmodule](https://raw.githubusercontent.com/ieeeee/surge-module/main/tuf-parents/TUF-Parents.sgmodule) | [tuf.surge](http://tuf.surge/) |
| [XD4PRO 家长控制](./xd4-parents/) | 路由器管理 | 管理华硕灵耀 AX 魔方 Pro 的上网时段、设备和临时封锁 | [XD4-Parents.sgmodule](https://raw.githubusercontent.com/ieeeee/surge-module/main/xd4-parents/XD4-Parents.sgmodule) | [xd4.surge](http://xd4.surge/) |
| [Sony BRAVIA 遥控器](./sony-bravia/) | 电视遥控 | 切换电视、遥控、输入文字和投放全屏消息 | [Sony-Bravia.sgmodule](https://raw.githubusercontent.com/ieeeee/surge-module/main/sony-bravia/Sony-Bravia.sgmodule) | [sony-bravia.surge](http://sony-bravia.surge/) |

这些模块都通过 Surge 的 HTTP 请求脚本（`http-request`）在本地提供网页控制面板，无需安装证书或启用 MITM。请在可信的局域网内使用。

两款家长控制模块可以同时启用。首次使用时，请分别把 `router` 设为对应路由器的内网地址。TUF 使用蓝色面板，XD4PRO 使用绿色面板，两者的管理员会话和访问码分别管理。面板访问码 `panel_key` 可选，默认 `off`，仅设置后才需要输入。

## 开发与兼容性

在仓库根目录用 Node.js 执行以下命令即可构建并运行全部离线测试，无需安装第三方依赖。

```sh
node build.mjs
node --test
```

如只需要一个模块，可在相应目录执行同样的命令。家长控制模块共用 [网页界面、会话管理和构建逻辑](./shared/asus-parents/)，各自适配不同的路由器登录页。构建时请保留完整仓库，安装时只需要对应模块和脚本。修改后请一起提交重新生成的发布文件。

为了让已安装的 Sony BRAVIA 模块继续更新，构建时会同步生成根目录的 `Sony-Bravia.sgmodule`、`sony-bravia.js` 及 `docs/index.html`。新安装请用表中的链接。维护 Sony 模块请修改 [sony-bravia/](./sony-bravia/) 中的文件。
