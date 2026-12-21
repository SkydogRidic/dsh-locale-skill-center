# dsh-locale-skill-center

[English](README.md) | 中文 · [GitHub](https://github.com/SkydogRidic/dsh-locale-skill-center)

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![CI](https://github.com/SkydogRidic/dsh-locale-skill-center/actions/workflows/ci.yml/badge.svg)](https://github.com/SkydogRidic/dsh-locale-skill-center/actions/workflows/ci.yml)

一个从零实现的 DeepSeek Harness（DSH）技能中心。它把本机可用的技能集中到一个原生页面，用与 DSH 语言一致的**本地化简称、稳定英文全名和本地化简介**展示，并提供完整、安全、可恢复的技能管理。

![技能中心列表界面示意（示例数据）](docs/images/skill-center-list.zh.png)

![技能中心深色模式示意（示例数据）](docs/images/skill-center-list.zh-dark.png)

> 截图来自本地 UI 验证环境，使用示例技能数据和 DSH 0.3.0-rc.4 的内置主题 token；实际页面使用 DSH 自己的布局、登录会话与语言设置。

## 功能

- 原生中栏页面：侧栏入口「技能中心」打开一个 DSH 原生页面，而不是 iframe 或第二个 Web 应用。
- 技能目录：合并 DSH 全局技能层与所有存活 Agent 作用域的技能目录；按来源分组，支持搜索、来源/状态/权限筛选、分组折叠、工作区切换，视图偏好保存在 `localStorage`。
- 三元展示：每条技能显示本地化简称、`SKILL.md` 里的稳定英文 `name` 和本地化简介；详情面板保留原始 `description`、`whenToUse`、来源、文件路径与调用状态。
- 八种语言：`zh`、`en`、`ja`、`es`、`fr`、`de`、`ru`、`pt`。界面文字、技能简称和简介都跟随 DSH 的当前语言即时更新，不需要刷新页面。
- 翻译分层：作者写入旁车文件的简称/简介优先；缺少时由 DSH 默认模型根据技能名称和原始 `description` 生成并缓存；不可用时回退原文。
- 完整的技能编辑与生命周期：新建、复制为模板、修改完整 `SKILL.md`、启停、完整目录导入、完整目录回收站、恢复和永久清空。
- 可展开的全屏编辑器：源码、Markdown 预览、手动全文翻译预览；全文译文只读、绝不写回 `SKILL.md`。
- Agent 工具：`skill_center` 覆盖列表、读取、新建、编辑、启停、本地化、全文翻译、目录/ZIP 导入、回收站/恢复/清空。面板和 Agent 工具调用同一个 `SkillCenterService`。
- 去除遥测：不发送安装心跳，不调用 `dsh-market.com`。
- 安全边界：沿用 DSH 自己的访问与登录策略，不新增匿名管理接口。

## 安装与开发

要求运行中的 DSH 版本满足 `>=0.3.0-rc.4`；当前在 `0.3.0-rc.4`（Desktop profile）上验证。

### 从源码安装

```sh
git clone https://github.com/SkydogRidic/dsh-locale-skill-center.git
cd dsh-locale-skill-center
pnpm install
pnpm run check       # typecheck + 单元/集成测试 + build
```

构建产物是 `lib/index.js` 和 `lib/client.js`，入口与元数据由 `package.json` 和 `cordis.patch.yml` 声明。构建完成后，在 DSH 的 **Plugins → Add plugin** 中选择这个本地目录（或用 DSH CLI 将其链接到 profile）。安装后，侧栏出现「技能中心」入口；DSH 的插件详情中会显示本地化的插件标题和简介。

### 预构建包

[v0.1.0 Release](https://github.com/SkydogRidic/dsh-locale-skill-center/releases/tag/v0.1.0) 附带 `dsh-locale-skill-center-0.1.0.tgz`。下载并解压后，把解压出的 `package` 目录通过 **Plugins → Add plugin** 添加即可，不需要在本地重新构建。

## 使用

### 界面、主题与层级

- 浅色 / 深色模式完全由 DSH 的 `--dsw-alias-*` 令牌及其透明混色驱动，不写死主题色值；随 DSH 的主题切换即时变化。
- 四种来源淡色：用户/共享用户为蓝色、项目为绿色、自定义目录为琥珀色、运行时/内置为淡紫色。颜色贯穿分组标题带、技能卡片强调线和状态标签。
- 技能卡片、来源分组、输入框、下拉、按钮、图标按钮、抽屉与弹层都有明确实线边框；关键交互控件的边界对比度约为 3:1，并保留 DSH 的焦点环。
- 编辑器、详情抽屉和弹窗通过 DSH 的标准 `useDocumentPortal` 挂到 `document.body`，不再受中栏层叠上下文影响；遵循 `--dsh-frame-chrome-top` / `--dsh-frame-overlay-top` 的 Windows、macOS 与原生全屏安全区，避免和「DeepSeek Harness」品牌行或窗口标题栏重合。
- 技能中心普通页面也按 `--dsh-frame-top-clearance` 为顶部窗口区域留出空间。

### 技能页

- 搜索会匹配本地化简称、英文全名、原始描述和所有已生成的翻译。
- 来源、启用状态、可写性筛选可同时叠加；清除搜索和筛选后可恢复完整列表。
- 只有 `fileState: "writable"` 的技能会提供编辑、启停、作者译文和删除操作；`readonly` / `virtual` 技能只提供查看、复制为模板与自动翻译。
- 详情面板中的「全名」始终是 `SKILL.md` 的 `name`，不会被翻译，也不会被生成译文覆盖。
- 所有会改动文件的写操作都会重新解析当前技能目录；陈旧页面不能靠路径或同名技能误改其他文件。

![技能详情抽屉示意](docs/images/skill-center-detail.zh.png)

### 编辑器与翻译

点击「编辑 SKILL.md」会进入覆盖整个工作区的沉浸式编辑器：

- **源码**：直接编辑完整 `SKILL.md`，包括 frontmatter；未知字段（例如其他工具的元数据、`license`）原样保留。`name` 与文件位置不能在编辑器里修改。
- **预览**：以只读 Markdown 渲染当前正文。
- **译文预览**：用户手动点击「翻译全文」后，把**已保存的**正文按 Markdown 结构翻译成目标语言并以只读方式渲染。未保存的修改不会参与翻译；保存后旧译文自动失效。
- 目标语言可以单独选择，默认跟随当前 DSH 语言。
- 翻译期间会把代码围栏、行内代码、链接/图片、HTML 标签、URL、引用定义和 HTML 实体的占位符保护起来；如果模型丢失或重复了占位符，本次翻译失败，不会产生半截结果。
- 全文正文按约 3600 字符分块，不写死 `maxTokens`（交给 DSH 适配器选模型的正确输出上限），并在模型支持时使用较低的推理强度。某一分块若仍因 `max-tokens` 截断，会自动拆成更小的片段重试（最多 4 层），而不是直接报错。
- 全文翻译只处理 Markdown 正文，不处理 frontmatter；它只存在插件缓存，不回写技能文件，也不影响模型看到的技能指令。

![只读全文译文预览示意](docs/images/skill-center-translation.zh.png)

简介自动翻译默认跟随 DSH 的默认模型，只把技能**名称与 description** 发给模型；只有用户点击「翻译全文」时才发送正文。首次生成简介时为每条技能发起一次小组调用，结果按 `(语言, 名称+description 的 SHA-256)` 缓存。可在插件配置中覆盖模型。

### 创建与导入

「新建技能」会生成标准 `SKILL.md`。可以写入：

| 目标 | 位置 |
| --- | --- |
| `user` | `$DSH_HOME/skills/<name>/SKILL.md` |
| `shared` | `$DSH_AGENTS_HOME/skills/<name>/SKILL.md`（默认 `~/.agents/skills`） |
| `project` | 最近有 `.git` 的项目根下 `.dsh/skills/<name>/SKILL.md` |

导入支持：

- 宿主机上的一个技能文件夹（包含 `SKILL.md`），或一个目录下一层的多个技能文件夹和扁平 `.md` 技能；
- 浏览器选择的 `.zip`，其中可包含任意深度的多个 `SKILL.md` 技能文件夹。

导入保留技能文件夹中的脚本、`references`、`assets` 与其他普通资源。符号链接不会跟随；越界路径、绝对路径、目录穿越和超限内容被拒绝。已有同名技能不会被覆盖，而是报告为 skipped。

当前的导入上限：

- ZIP 压缩包：24 MiB
- 单个文件：32 MiB
- 技能目录展开总量：128 MiB
- 文件数量：5000
- 单个 `SKILL.md`：512 KiB
- 作者旁车文件：256 KiB

### 回收站

「移到回收站」会把整个技能目录（或扁平技能及其 `.i18n.json` 旁车）移动到插件数据目录，而不是只留下一个残缺的 `SKILL.md`。回收站页面可恢复到原位置或永久清理；若原位置已被占用，恢复会拒绝而不是覆盖。

数据默认位于：

```text
$DSH_HOME/dsh-locale-skill-center/
  cache/translations.json
  trash/<entry-id>/
```

## 作者本地化旁车

作者手写的简称和简介放在技能旁的固定 JSON 文件中，随技能目录一起复制、导入、删除与移动；它不会污染 `SKILL.md`，其他宿主会直接忽略该文件：

- 目录技能：`<skill>/SKILL.i18n.json`
- 扁平技能：`<skill>.i18n.json`

格式：

```json
{
  "schemaVersion": 1,
  "locales": {
    "zh": {
      "name": "科研 PPT",
      "summary": "用于制作和检查有证据支撑的科研演示文稿。"
    },
    "en": {
      "name": "Research slides",
      "summary": "Build and review evidence-dense research presentations."
    }
  }
}
```

详情面板的「编辑作者译文」可维护当前语言。作者译文优先于自动译文；把名称和简介都清空后可回退到自动翻译或原文。只读技能没有可写旁车，只能使用自动缓存或原文。

## 配置

在 DSH profile 的 `cordis.patch.yml` 中覆盖该插件行，例如：

```yaml
- id: locale-skill-center
  name: dsh-locale-skill-center
  config:
    translationEnabled: true
    translationProvider: qwen-token-plan-individual-cn
    translationModel: deepseek-v4.1-flash-1214
```

可用的插件配置项：

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| `enabled` | `true` | `false` 时整个插件不注册路由、工具和客户端入口 |
| `translationEnabled` | `true` | `false` 时不再调用任何翻译模型，列表显示原文 |
| `translationProvider` | 未设置 | 覆盖用于翻译的 DSH provider |
| `translationModel` | 未设置 | 覆盖用于翻译的模型 id |
| `dataDir` | `$DSH_HOME/dsh-locale-skill-center` | 缓存与回收站位置 |
| `dshHome` | `$DSH_HOME` 或 `~/.dsh` | 用户技能根与数据根 |
| `agentsHome` | `$DSH_AGENTS_HOME` 或 `~/.agents` | 共享技能根 |

`translationProvider` 和 `translationModel` 可只覆盖其中一个，另一个仍跟随 DSH 默认选择。两者都没有设置时，使用 `agentDefaultModel.currentSelection()`。如果 provider 不可用、模型调用失败或没有默认模型，插件保留原文并显示可读错误，不会修改技能。

## Agent 工具

Agent 看到的工具名是 `skill_center`。所有 action 共用与面板相同的 Host 服务和校验，并直接受 DSH 自身的工具权限与审批策略约束：

| action | 用途 |
| --- | --- |
| `list` | 列出工作区（省略 `workspaceId` 时优先使用当前会话工作区）与技能 |
| `read` | 返回技能元数据、原文 `raw`、正文和 frontmatter |
| `create` | 新建技能，默认 `target: user` |
| `update` | 用完整 `raw` 替换；必须传 `expectedRevision`，名称不可修改 |
| `set_enabled` | 写入或移除 `disable-model-invocation` |
| `delete` | 把整个技能移到回收站 |
| `localize` | 为某语言生成/读取简称和简介 |
| `save_localization` | 写入或清空某语言的作者译文 |
| `translate_full` | 返回手动全文翻译的只读结果（缓存复用） |
| `import_directory` / `import_zip` | 完整目录导入；ZIP 用 base64 传输 |
| `trash_list` / `trash_restore` / `trash_purge` | 回收站操作 |

工具返回 JSON。列表结果会省略完整的翻译映射，只给出 `translationLocales` 以控制体积。

## 安全与隐私

- 管理路由通过 DSH 的 `webServer` 注册，使用默认的认证策略，不声明匿名路由；能访问 DSH 且通过其登录/远程访问验证的浏览器才能调用。
- 所有读、改、删、启停都先用当前 workspace/skill 视图重新解析不可伪造的 `id`；不存在或已消失的技能返回 404，过期编辑返回 409。
- 只会写入当前技能目录里的真实普通文件；`.asar` 内文件、符号链接、运行时/插件提供的虚拟技能都标为只读。
- 导入、解压和编辑有大小/数量上限；路径穿越、绝对路径、符号链接 ZIP 条目被拒绝。
- 不发送任何遥测或安装心跳。只有自动本地化和手动全文翻译会把对应文本交给用户配置的 DSH 模型。
- 编辑使用 `expectedRevision` 乐观并发控制；磁盘被外部改动后旧编辑器不能覆盖新内容。

## 与上游的取舍

本插件从零实现，不复制 `@linxin666/dsh-client-ui-skill-explorer` 的代码，也不是它的包名或 HTTP 路由兼容替代品。行为基线是 `0.4.33` 的用户可见技能管理，但以下行为是有意的改进：

- 移除每日匿名安装心跳；
- 对无法影响 DSH 实际加载结果的来源不显示假开关；
- 保留未知 frontmatter 与完整资源，而不是重写 `SKILL.md` 时丢字段；
- 导入保留整个技能目录，删除整个目录并可恢复；
- 增加本地化三元展示、作者旁车、全文只读翻译预览、Agent 工具和共享核心接口。

## 已知限制

- 当前只在 DSH `0.3.0-rc.4` 上验证；较旧版本未承诺。
- DSH 的技能提供方是作用域分层的。面板合并「全局层 + 当前所有存活 Agent 的目录」，因此是全局技能中心，不一定等于某一个特定 Agent 可见的目录；只存在于一个没有存活 Agent 的预设作用域里的技能无法被枚举。
- 自动翻译依赖已配置的 DSH 模型。译文质量取决于模型；失败时保留原文。
- 全文翻译不翻译 frontmatter；它在模型调用前保护 Markdown 代码、链接目标、URL 等。仅预览正文，不提供写回。
- 从一个目录导出的 ZIP 或宿主机目录不会自动识别任意嵌套的资源包；只按 `SKILL.md` 的发现规则识别技能。
- 被软链接引用的技能只读，不跟随链接执行修改或删除。
- 跨宿主的 Claude Code / Codex / Qoder 运行时适配不在本版本验收范围；已留下宿主无关核心、适配接口和接入文档，见 [docs/ADAPTERS.md](docs/ADAPTERS.md)。

## 架构

```text
src/core/    宿主无关核心：SKILL.md 解析、文件服务、翻译缓存、回收站、完整目录导入、翻译端口、SkillCenterService
src/host/    DSH Host：DshSkillAdapter、DshTranslationModel、认证路由、skill_center 工具
src/client/  DSH Client：原生中栏页面、详情抽屉、全屏编辑器、8 语词典与主题令牌样式
```

`SkillCenterService` 只依赖 `SkillHostAdapter` 和 `TranslationModel` 两个端口，不读取 DSH 的运行时对象。DSH 适配器负责发现、作用域合并、目标根与失效通知；其他宿主可以在不改核心和界面的前提下实现同一接口。

## License

MIT © 2026 SkydogRidic。详见 [LICENSE](LICENSE)。

贡献和安全问题报告方式见 [CONTRIBUTING.md](CONTRIBUTING.md) 与 [SECURITY.md](SECURITY.md)。
