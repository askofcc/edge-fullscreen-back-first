# 全屏右键：返回优先

Edge / Chrome 全屏时，空白处右键会把「退出全屏」顶到第一位，容易误触。

这个油猴脚本会在全屏下把右键菜单改成：

1. 返回
2. 前进
3. 重新加载
4. 退出全屏（垫底）

图片、链接、输入框等非空白处，仍走浏览器原生菜单。

## 安装

1. 安装 [Tampermonkey](https://microsoftedge.microsoft.com/addons/detail/tampermonkey/iikmkjmpaadaobahmlepeloendndfphd)
2. 打开脚本 Raw 地址安装：

[点我安装](https://raw.githubusercontent.com/askofcc/edge-fullscreen-back-first/main/edge-fullscreen-back-first.user.js)

3. 页面硬刷新后，全屏空白处右键即可

## 说明

- 适用：Microsoft Edge / Chromium 系浏览器 + 油猴
- 场景：窗口全屏或页面全屏时，空白区域右键
- 权限：无特殊 `@grant`，只改当前页面右键菜单

## 版本

当前：`1.4.0`
