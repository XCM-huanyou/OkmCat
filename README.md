# 💙 OK猫(OkmCat)

<p align="center">
  <strong>🇨🇳 简体中文</strong> &nbsp;|&nbsp;
  <a href="./README.en.md">🇺🇸 English</a> &nbsp;|&nbsp;
</p>

一只住进你屏幕右下角的 **OK蓝猫** 桌面打字宠物:你敲键盘它挥爪拍键,你动鼠标它转头盯梢,空闲时眯着眼睛微笑,快速晃动鼠标它会好奇地睁开大眼睛。

基于 **Tauri v2(Rust 全局键鼠钩子)+ Three.js 3D / Canvas 2D 双引擎** 打造,透明置顶、轻量低耗,支持 Windows / macOS / Linux / Android。

## ✨ 特性

- **💙 OK蓝猫默认形象**:标志性的 ∩ 形闭眼笑、弧线眉毛、额头斑纹与双圆点;好奇或生气时会睁开"眼白 + 蓝瞳"的卡通大眼
- **✨ 3D / 🎨 2D 双渲染引擎**:3D 体积光影手办质感与 2D 经典手绘风,右键菜单一键切换
- **⌨️ 科技蓝键盘与鼠标**:65% 紧凑 / 108 全尺寸配列、面向猫咪 / 面向观众双朝向、按键下沉动画与按压高亮
- **🐾 尾巴拍键**:智能第三只手 / 自定义选键 / 边缘区 / 仅摆动四种模式,可在键盘上直接点选尾巴负责的按键
- **🙈 密码防偷窥**:自动检测系统密码输入框,立即闭眼并隐藏全部键帽与气泡
- **📺 OBS 透明直播源**:`obs.html` 原生透明背景,URL 参数即可控制渲染模式、皮肤、配列与缩放
- **🖱️ 桌面体验**:始终置顶、鼠标穿透锁定(Alt 临时解锁)、20%–150% 无级缩放、开机自启、应用内检查更新、Win7 逐像素透明兼容渲染

## 🚀 开发

环境要求:Node.js 18+;构建桌面端另需 Rust 工具链(rustup)。

```bash
npm install
npm run dev          # 浏览器预览 http://localhost:1420(直接用页面内键盘鼠标与猫互动)
npm run tauri:dev    # 桌面应用(全局键鼠钩子、透明置顶窗口、托盘菜单)
npm run tauri:build  # 打包安装包
```

其他入口:

- `obs.html` — OBS 浏览器源,支持 `?mode=2d|3d&breed=okcat&layout=65|108&orient=cat|viewer&scale=0.2-2.0` 等参数
- `menu.html` — 独立设置菜单窗口
- `website/` — 产品网站(`npx vite --config vite.web.config.ts` 本地预览)

## 🎨 品牌图标

- 图标主图:`src-tauri/icons/source-artwork.png`(OK猫敲键盘,由 `icon-render.html` 调用应用自身引擎渲染生成)
- 重新生成全套图标(桌面 / 网站 / 安卓启动图标):

```bash
python scripts/build-brand-assets.py
```

## 🗂 项目结构

```
src/            前端引擎与页面(catEngine 2D、catEngine3d 3D、键盘布局、皮肤系统)
src-tauri/      Rust 后端(全局输入钩子、窗口管理、托盘、MCP 服务、自动更新)
android/        安卓配套应用(无障碍服务驱动的打字伴侣)
website/        产品网站与在线试玩
scripts/        品牌图标与构建辅助脚本
```

## 📄 许可

[MIT License](./LICENSE)
