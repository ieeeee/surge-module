# Surge 模块

每个模块的说明、源码、测试和发布文件都放在各自目录。复制下表的模块链接，在 Surge 的「模块」中选择通过 URL 安装，启用模块和脚本后，用经过 Surge 的浏览器打开对应入口。

| 模块 | 类型 | 用途 | 安装链接 | 浏览器入口 |
| --- | --- | --- | --- | --- |
| [TUF 家长控制](./tuf-parents/) | 路由器管理 | 管理华硕 TUF-BE6500 的上网时段、设备和临时封锁 | [TUF-Parents.sgmodule](https://raw.githubusercontent.com/ieeeee/surge-module/main/tuf-parents/TUF-Parents.sgmodule) | [tuf.surge](http://tuf.surge/) |
| [Sony BRAVIA 遥控器](./sony-bravia/) | 电视遥控 | 切换电视、遥控、输入文字和投放全屏消息 | [Sony-Bravia.sgmodule](https://raw.githubusercontent.com/ieeeee/surge-module/main/sony-bravia/Sony-Bravia.sgmodule) | [sony-bravia.surge](http://sony-bravia.surge/) |

两款模块都通过 Surge 的 HTTP 请求脚本（`http-request`）在本地提供网页控制面板，无需安装证书或启用 MITM。请在可信的局域网内使用。TUF 模块首次使用时需将 `router` 设为自己的路由器内网地址。

## 开发与兼容性

在仓库根目录用 Node.js 执行以下命令即可构建并运行全部离线测试，无需安装第三方依赖。

```sh
node build.mjs
node --test
```

如只需要一个模块，可在相应目录执行同样的命令。修改后请一起提交重新生成的发布文件。

为了让已安装的 Sony BRAVIA 模块继续更新，构建时会同步生成根目录的 `Sony-Bravia.sgmodule`、`sony-bravia.js` 及 `docs/index.html`。新安装请用表中的链接。维护 Sony 模块请修改 [sony-bravia/](./sony-bravia/) 中的文件。
