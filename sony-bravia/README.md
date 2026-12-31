# Sony BRAVIA 遥控器 · Surge 模块

**模块类型**　电视遥控 · 网页遥控器（`http-request`）

在使用 Surge 代理的浏览器里打开 [http://sony-bravia.surge/](http://sony-bravia.surge/)。浏览器通过 Surge 的 HTTP 请求脚本获取网页，Surge 直接访问电视。无需独立 Web 服务器、外部域名解析、证书或 MITM。

## 在手机上安装

1. 在 Surge 的模块管理页面选择通过 URL 安装，粘贴下方模块地址。
2. 启用「Sony BRAVIA」模块和脚本功能，等待 Surge 下载 [sony-bravia.js](https://raw.githubusercontent.com/ieeeee/surge-module/main/sony-bravia/sony-bravia.js)。
3. 让手机连接电视所在的局域网，在 Safari 打开 [http://sony-bravia.surge/](http://sony-bravia.surge/)。

```text
https://raw.githubusercontent.com/ieeeee/surge-module/main/sony-bravia/Sony-Bravia.sgmodule
```

远程安装要求手机能匿名下载模块和脚本。若仓库为私有或链接返回 404，可在已登录 GitHub 的设备上下载仓库，将模块内的 `script-path` 改为 `sony-bravia.js`，再把模块和 JS 一起放到 Surge 当前配置文件所在目录，启用本地模块。请勿在模块 URL 中写入 GitHub 访问令牌。

建议使用 Surge iOS 5.9 或 Surge Mac 5.5 及以上版本，以支持关闭自动跳转和 Cookie 处理。已在 Surge Mac 6.13.0 上验证页面服务。

## 连接电视

1. 让运行 Surge 的设备和电视接入同一可信局域网。首次连接先打开电视，在网络设置中查看电视的 IPv4 地址。
2. 在电视的「设置 → 网络和互联网 → 本地网络设置 → IP 控制」中，选择支持预共享密钥的认证方式，设置预共享密钥（PSK）。在「远程设备设置」中启用远程控制。菜单随型号、地区和固件变化，详见 [Sony 官方设置指南](https://pro-bravia.sony.net/zhs/remote-display-control/rest-api/guide/)。
3. 打开控制页，填写电视名称（选填）、IP 和 PSK，点「连接电视」。只填 IP，无需协议、端口或路径。没有电视时可选择「体验演示模式」，电视操作均在页面内模拟，联网图标仍会按需加载。
4. 点击刷新可重新读取电视状态和当前列表。实体遥控器改变电视状态后也可手动刷新。键盘方向键、回车和 Esc 可用于导航、确认和返回，焦点在输入框时保留原有输入行为。

## 多台电视与快速切换

- 首次连接时可按房间命名，例如「客厅」或「主卧」。勾选在此浏览器明文保存后，下次打开网页会显示「我的电视」，点名称即可连接。上次使用的已保存电视排在最前。旧版已保存的单台电视会自动出现在列表中。
- 连接后，点遥控页左上角的电视名称打开「切换电视」。点另一台电视即可切换，或点「添加电视」录入新设备。新设备连接失败时保持原连接。各台电视使用各自的 IP 和 PSK，网址收藏共用。
- 列表中的铅笔按钮可编辑名称、IP 和密钥。更改 IP 后需要重新输入密钥。点「更新并连接」验证后生效。点「移除此电视」可删除本机保存的连接信息，不影响其他电视和收藏。
- 未勾选保存的设备标为「临时」，可以在当前页面切换。刷新或断开连接后清除所有临时设备。演示模式使用单独的模拟电视。

## 向电视输入框发送文字

1. 在电视上选中搜索框等输入位置，调出系统软键盘。
2. 在遥控页方向键上方点「键盘」。弹窗会检测电视键盘状态，点右上方的状态文字可以重新检测。
3. 输入或粘贴文字，点「发送到输入框」。电脑也可按 Ctrl 或 Command 加回车发送。发送后请在电视上确认是否搜索或提交。

这项功能使用 [Sony setTextForm](https://pro-bravia.sony.net/zhs/remote-display-control/rest-api/reference/#article-86475)，与「＋ → 文字提示」的全屏网页相互独立，无需部署网页模板。电视型号、地区、固件和输入法都可能影响支持情况。部分应用使用自绘键盘，不接受系统键盘输入。状态未知时仍可尝试发送。

单次最多 1024 个字符。失败时保留输入以便修改，关闭弹窗或发送成功后清空。「清空」只清除手机草稿。模块不读取电视输入框的现有内容，不保存输入历史。文字使用明文 HTTP 传输，请勿输入密码、验证码等敏感信息。

## 推送网址到电视

连接已开机的电视后，点快捷栏左侧的「＋」，在弹窗中粘贴完整的 HTTP 或 HTTPS 网址，点「推送到电视」。电视接收请求后弹窗自动收起，发送失败时保留网址供修改或重试。可用 `https://example.com/` 测试。

模块通过 `POST /sony/appControl` 调用 [Sony 的 setActiveApp 1.0](https://pro-bravia.sony.net/zhs/remote-display-control/rest-api/reference/)。它把完整网址编码后拼到 `localapp://webappruntime?url=` 后面，保留原链接的查询参数和片段。请直接粘贴原始网址，无需手动编码。模块不保存网址历史。

电视需要支持 Web App Runtime 并能自行访问目标网站。手机上的登录状态和代理设置不会传给电视。推送视频链接时，播放能力取决于电视网页运行环境和网站要求。电视控制接口使用明文 HTTP，请避免发送带有敏感令牌的链接。

电视返回 41400 表示上一个请求仍在处理中，41401 表示启动失败，可尝试关闭当前应用后重试。41402 表示已接收请求但无法确认启动结果，请查看电视屏幕。模块不会自动重复推送。

## 全屏文字提示

在支持 Web App Runtime 的电视上，遥控器通过 [Sony setActiveApp](https://pro-bravia.sony.net/zhs/remote-display-control/rest-api/reference/) 打开自托管的 HTML 提示页。**电视会切走当前画面**，无法在原视频上叠加系统通知。提示页没有自动退出倒计时，查看后可按主页或切回原输入源。

### 从 1.6.0 升级

请同时更新自托管的 HTML 文件。用新版 [docs/index.html](https://raw.githubusercontent.com/ieeeee/surge-module/main/sony-bravia/docs/index.html) 覆盖原有网页，保留原文件名和地址。仅更新 Surge 脚本无法修复电视端旧页面的字号。若电视仍缓存旧文件，可在模板地址末尾加 `?v=1.6.1` 后保存。

### 首次设置

1. [下载 index.html](https://raw.githubusercontent.com/ieeeee/surge-module/main/sony-bravia/docs/index.html)，也可在控制页「＋ → 文字提示 → 设置模板页地址」中点「下载模板」。四种样式、图形和脚本都在同一文件里。
2. 将文件原样放到电视可访问的网站，例如 `https://example.org/tv/index.html`。可自行改文件名。请让服务器按 `text/html; charset=utf-8` 返回，不要改写内联脚本或注入统计代码。GitHub Raw 仅用于下载文件。部署时可参考 [Sony HTML5 应用启动说明](https://pro-bravia.sony.net/zhs/software-solutions/building-html5-apps/running/)。
3. 用浏览器访问该地址，确认显示「请从遥控页发送提示文字」。在地址末尾加上 `#night/Hello` 应看到星夜背景和 Hello。
4. 在控制页点「＋ → 文字提示」，展开「设置模板页地址」，填写不含 `#` 的完整网页地址并保存。地址保存在当前浏览器，各电视共用。清空后再点「保存」即可删除。演示模式无需部署即可预览。

### 推送

选择暖阳、星夜、清新或醒目，输入提示文字并检查预览和电视名称，点「推送到电视」。最多 120 个字符、6 行，支持中文、标点和手动换行，按屏幕自动调整字号。发送成功只表示电视接收了请求，实际显示取决于电视是否支持网页运行环境并能访问该地址。

模板名和文字放在网址的片段中，例如 `#sun/Hello`。浏览器请求模板时不把片段发给网页服务器。模板仅将内容作为纯文本显示，模块不会把提示加入网址收藏或写入浏览器的本地存储。电视控制请求仍会明文携带完整链接，电视也可能记录访问过的网址，请使用可信网站并避免发送敏感信息。

## 收藏和快速推送

- 点「＋」并粘贴网址，选择「加入收藏」，填写名称后保存。名称留空时使用域名。也可以先推送，再点「＋」选择「收藏上次推送」。
- 左右滑动查看收藏，点圆形图标即可直接推送。关闭弹窗后，未发送的链接会保留在本次连接中，断开连接或刷新页面后清空。
- 点击「管理」可按名称或网址搜索。点图标或名称推送，点向上箭头移到首位。点「编辑」修改名称、网址和图标或删除收藏。
- 新建或编辑时，点「选择图标」搜索 [Surge Icons 图标集](https://github.com/ieeeee/quan/blob/main/Icons/surge_icons.json)。切到「自定义」可粘贴 HTTP 或 HTTPS 图片直链，也可从设备选择图片。选好后在编辑页点「保存」。原有收藏、未指定图片或图片加载失败时会显示本地生成的默认图标。

收藏名称、完整网址和图标信息明文保存在当前浏览器的 localStorage 中，不随模块或设备同步，与是否保存电视密钥无关。清除站点数据会移除收藏。请避免收藏包含密码、令牌或临时授权参数的网址。

打开图标集时，浏览器会访问 GitHub Raw 和图标托管站点。使用远程图片时，浏览器会请求对应图片地址。选取设备图片时，浏览器只在本地居中裁剪并保存 96 × 96 的 PNG 缩略图，不上传原图。

## 域名与规则

从 1.6.2 起，脚本访问电视时由 Surge 选择出站策略。更新模块和远程脚本 `sony-bravia.js` 后刷新控制页即可生效。本次更新无需替换电视端的提示模板。

跨网访问时请使用规则模式，把电视 IP 或所在网段的规则放在通用 LAN 直连规则之前。策略组可按当前 Wi-Fi 选择本地直连或可信的 WireGuard、Ponte 通道。排查时，在「最近请求」中检查发往电视 IP 的 `/sony/` 请求及其匹配规则。电视自行加载网页和模板的流量仍由电视所在网络路由。

模块只为 `sony-bravia.surge` 注册 HTTP 脚本，并为同一域名添加 REJECT 兜底规则。脚本先于规则匹配返回页面和 API 响应，脚本关闭时可阻止常规规则将请求转发到外部。请使用 HTTP 地址，确认浏览器流量确实由 Surge 接管。停用时在模块列表关闭「Sony BRAVIA」即可。

## 功能与兼容性

| 功能 | Sony 接口 |
| --- | --- |
| 电源状态、开机、待机 | system · getPowerStatus / setPowerStatus |
| 型号、遥控按键 | system · getInterfaceInformation / getRemoteControllerInfo |
| 扬声器音量和静音 | audio · getVolumeInformation / setAudioVolume / setAudioMute |
| 当前画面和输入源 | avContent · getPlayingContentInfo / getCurrentExternalInputsStatus / setPlayContent |
| 应用列表、启动应用、推送网址 | appControl · getApplicationList / setActiveApp |
| 电视键盘状态、向输入框发送文字 | appControl · getApplicationStatusList / setTextForm |
| 方向、确认、主页、返回、菜单、媒体按键 | IRCC-IP · X_SendIRCC |

[REST API 参考](https://pro-bravia.sony.net/zhs/remote-display-control/rest-api/reference/)中的调用默认使用 1.0 版。仅当电视对 setTextForm 明确返回版本不支持（错误码 14）时，改用 1.1 版再试一次。输入源和应用直接使用设备返回的 URI。[IRCC-IP](https://pro-bravia.sony.net/zhs/remote-display-control/ircc-ip/) 按键使用电视报告的遥控码。各机型支持范围不同，未返回的按键会变灰。应用或输入源加载失败时，可单独点击对应标签重试。

- 若电视在待机时仍提供 HTTP 服务，可以直接开机。若已进入深度待机，先用实体遥控器唤醒，再重新连接。模块未实现 Wake-on-LAN。
- 若状态可读取但控制失败，请检查 PSK 和认证方式。部分只读接口允许匿名读取。连接时会尝试读取当前画面以识别认证失败。
- 如果使用外接音响，扬声器音量接口可能不可用。电视连接失败时，请检查访客网络隔离、局域网访问权限和 IP 是否变化。

## 隐私

- 电视端使用 HTTP 80 端口，PSK 随请求明文传输。仅在可信网络使用，避免抓包或将代理暴露给不可信设备。
- 仅接受 10.0.0.0/8、172.16.0.0/12 或 192.168.0.0/16 范围内的 IPv4 地址。脚本只调用预设的 Sony 操作，禁用自动重定向和 Cookie。请确保所选策略可信，避免把含 PSK 的请求交给不可信的代理。
- 勾选保存后，浏览器会将电视名称、IP 和 PSK 明文写入此站点的 localStorage，不跨设备同步。可通过「移除此电视」删除单台电视，或取消勾选后点「更新并连接」改为临时使用。共用设备上请勿保存。

## 开发

在 `sony-bravia/` 目录运行 `node build.mjs`，也可在仓库根目录运行 `node sony-bravia/build.mjs`。构建会生成本目录的 `sony-bravia.js` 和独立的 `docs/index.html`，并将这两个文件和 `Sony-Bravia.sgmodule` 同步到仓库根目录的对应位置，供旧安装继续更新。请在本目录维护模块和源码，根目录的兼容副本会在每次构建时被覆盖。

在 `sony-bravia/` 目录运行 `node --test` 检查接口映射、请求校验、错误处理和页面内容安全策略。构建与单元测试只使用 Node.js 内置模块。修改网页样式或脚本后需重新构建以更新内容安全策略中的哈希值。

自动化接口测试使用模拟电视响应。文字提示另在 KD-43X8500F 的 Web App Runtime（Chromium 71，1920 × 1080）上验证过排版，涵盖四个主题、长文和手动换行。
