# 全屏右键：返回优先

Edge / Chrome 全屏时，空白处右键会把「退出全屏」顶到第一位，容易误触。

这个油猴脚本会在**全屏 + 空白处**拦截原生菜单，换成接近原生的页面菜单，并把「退出全屏」挪到底。

## 菜单顺序

1. 返回
2. 前进
3. 重新加载
4. 另存为…
5. 打印…
6. 复制页面地址
7. 全选
8. 查看网页源代码
9. **退出全屏（垫底）**

图片、链接、选中文字、输入框等非空白处，仍走浏览器原生菜单。

## 安装

1. 安装 [Tampermonkey](https://microsoftedge.microsoft.com/addons/detail/tampermonkey/iikmkjmpaadaobahmlepeloendndfphd)
2. 打开脚本 Raw 地址安装：

[点我安装](https://raw.githubusercontent.com/askofcc/edge-fullscreen-back-first/main/edge-fullscreen-back-first.user.js)

3. 页面硬刷新后，全屏空白处右键即可

## 说明

- 适用：Microsoft Edge / Chromium 系浏览器 + 油猴
- 场景：窗口全屏或页面全屏时，空白区域右键
- 权限：无特殊 `@grant`，只改当前页面右键菜单
- 限制：油猴**无法**真正改原生菜单顺序，只能替换成自定义菜单；投射 / 发送到设备 / 翻译 / 检查 等浏览器内置项调不到
- 另存为：尽量保存当前页面 DOM 为 HTML，不是浏览器原生完整「网页，全部」

## 版本

当前：`1.5.0`
