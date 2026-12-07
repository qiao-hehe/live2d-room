# Live2D Room · 沉浸式角色展厅

纯静态、零构建依赖的 **Live2D 角色展示与互动小站**，支持直接托管在 GitHub Pages 上，同时兼容 **Cubism 2（`.model.json`）** 与 **Cubism 3 / 4（`.model3.json`）** 模型。

## 核心功能

- **开箱即玩**：内置 3 个 Live2D 官方免费示例模型（`Mao`、`Haru`、`Hiyori`），包含表情切换、魔法特效动作、语音与口型同步。
- **本地离线拖拽预览**：直接把电脑里收藏的任意游戏 Live2D 文件夹或 `.zip` 压缩包拖进网页即可 60fps 渲染互动，文件完全在本地浏览器内存解析，不上传任何服务器。
- **自由舞台控制**：眼神/头部追踪、滚轮缩放、左键拖移站位、水平翻转、HitArea 点击热区可视化、7 套预设背景 + 自定义背景图上传。
- **沉浸模式与高清截图**：按 `H` 键一键隐藏全部 UI，支持一键保存「舞台截图」和「透明底 PNG 抠图」。

## 如何添加自己的游戏 Live2D 模型到展柜

### 方式一：本地随时拖入预览（最省事，不进仓库）
打开网页后，直接把本地包含 `.model3.json`（或 `.model.json`）的**文件夹或 ZIP 压缩包**拖到窗口里，或者点击左侧「导入文件夹 / 导入 ZIP」按钮即可预览。

### 方式二：长期放进网站展柜（推上 GitHub）
1. 将角色模型文件夹放进本项目的 `models/` 目录，例如：`models/MyCharacter/`。
2. 打开 `models/models.json`，在 `"models"` 数组里新增一项：

```json
{
  "id": "my-char",
  "name": "角色名称",
  "subtitle": "来自某某游戏 · 皮肤名",
  "version": "Cubism 4",
  "path": "models/MyCharacter/MyCharacter.model3.json",
  "accent": "#c084fc",
  "scale": 1.0,
  "offsetY": 0.04,
  "tags": ["自定义", "Live2D"],
  "greetings": ["欢迎回来！"],
  "credit": "仅供个人欣赏展示"
}
```

3. 提交并推送到 GitHub：

```bash
git add .
git commit -m "feat: add new live2d model"
git push
```

等待约 30～60 秒，GitHub Pages 就会自动更新上线。

## 快捷键

- `H`：切换沉浸模式（隐藏/显示全部界面）
- `Space`：随机触发动作与表情
- `R` / 双击画布：复位缩放与站位
- `L` / `K`：展开或收起左右面板

## 致谢与声明

- 渲染基于 [PixiJS](https://pixijs.com/) 与 [pixi-live2d-display](https://github.com/guansss/pixi-live2d-display)。
- 默认展示的 `Mao`、`Haru`、`Hiyori` 为 Live2D Inc. 提供的官方免费示例模型（来自 `Live2D/CubismWebSamples`），仅供非商业学习与个人展示使用。
