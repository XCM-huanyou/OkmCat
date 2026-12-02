# OkmCat 演奏中心（WordPress 插件）

为官网个人中心增加 **音乐演奏** 页面（`/user/?action=music`），配合 OK猫桌面宠物「演奏模式」的 💾 保存按钮使用：

1. 在 OK猫 里开启演奏模式（右键菜单 → 🎹 键盘演奏），录制一段演奏，点面板上的 **💾** 按钮
2. 自动打开官网 → 未登录会先到登录页，登录后跳回音乐页（演奏数据全程跟随，不丢失）
3. 在页面上**输入演奏名 → 保存到个人中心**，列表即时更新，可在线试听、删除

## 安装

1. 把 `okmcat-music` 文件夹打包成 zip（或直接上传到服务器）
2. 放到 WordPress 的 `wp-content/plugins/okmcat-music/okmcat-music.php`
3. 后台「插件」里启用 **OkmCat 演奏中心**

无需任何配置，启用即生效。要求 WordPress ≥ 5.8、PHP ≥ 7.4。

## 实现要点

- 页面拦截在 `template_redirect`（优先级 5），比主题渲染更早接管 `/user/?action=music`，与所用主题（Modown 等）无关
- 未登录访问会 `wp_login_url()` 跳登录页，`redirect_to` 带回完整 URL（含演奏数据参数），登录后自动回到音乐页
- 数据存于用户元数据 `okmcat_musics`（每人最多 50 条，每条最多 300 音符），不建表
- REST 接口（需登录 cookie + nonce，页面已自动携带）：
  - `POST /wp-json/okmcat-music/v1/save` — 入参 `{name, data}`，data 为 app 传来的 base64url 演奏数据
  - `GET /wp-json/okmcat-music/v1/list` — 返回当前用户的演奏列表（含解码后的音符数组）
  - `POST /wp-json/okmcat-music/v1/delete` — 入参 `{id}`
- 演奏数据二进制格式（base64url 编码后放在 URL 的 `okmcat` 参数）：
  `u8 版本(=1) | u8 保留 | u16 音符数 | 每音符 u8 midi + u16 开始(10ms) + u16 时长(10ms)`，小端
- 页面播放器为 WebAudio 合成音色，与 app 端 `src/pianoAudio.ts` 同系简化版

## 自定义

- 想改入口链接：app 端常量 `MUSIC_SITE_URL` / `MUSIC_PAGE_PATH`（`src/performanceMode.ts`）
- 想改存储上限：插件内 `MAX_ITEMS`（条数）/ `MAX_NOTES`（每条的音符数），两者需与 app 端 `MAX_REC_NOTES` 保持一致
