# 交接：把本项目（heyta）AI 助手的「流式输出 / Agent 对话框」对齐 WeKnora

> 状态：**待接手**（2026-12-09）｜本项目分支：main｜本轮 **heyta 零改动**

## 1. 目标与范围
产品负责人的原话（两次）：
1. 「我们的**流式输出**的各种 Agent 输出，就是 **Agent 对话框**，需要跟 WeKnora 一比一像素级对齐。」
2. 纠正：「**我的流式输出不是游戏输出**。」（我第一次把「流式输出」误读成「游戏输出」）

范围口径（按用户当场确认）：**本项目 = heyta，就是我所在的仓库**。要改的是 heyta 自己的 AI 助手界面，参照 WeKnora 前端，做到 DOM + CSS 一比一像素级复刻。**不是**别的项目、**不是**跨项目会话。

## 2. 已完成（本轮）
- **无**（本轮没有在 heyta 做任何代码改动）。
- 本轮实际把工作误做在了另一个仓库 `foundu` 上（见 §5 风险与 §5.1 误改清单），已停。

## 3. 当前状态（heyta 现状，供接手定位）
本项目 AI 界面就在本仓，已有两处相关实现，**具体改哪一处需用户确认**：
- **Web 端助手对话框**：`apps/web/src/features/ai/AssistantPanel.tsx`（约 91 KB，主对话面板）、`AiToolRun.tsx`（工具运行步骤，约 37 KB）、`MarkdownMessage.tsx`、`Attachment.tsx`、`attachments.ts`、`assistant-cards.ts`（`packages/app-host`）。这是 web 上的「Agent 对话框」最可能的主战场。
- **移动端 AI 页**：`apps/mobile/src/ai/{suggestion-grid,chain-of-thought,task-attachment,session-list}.tsx`；上一轮交接见 [`ai-chat-ui-handoff-2026-11-20.md`](ai-chat-ui-handoff-2026-11-20.md)。
- 关联：`packages/ai/src/{wire,provider}.ts`、`packages/app-host/src/{assistant-cards,assistant-compaction}.ts`。
- 本仓相关门禁/规范见 `docs/agents/design-system.md`（禁裸值）、`docs/agents/ui-acceptance.md`（界面验收必须真跑+真看截图）。

## 4. 事实 vs 推测（必须分清）
**事实（可复跑核对）**
- 当前工作目录 = `…/01_PROJECTS/heyta`；DSH 会话 workspace 也是 heyta。
- 本轮 heyta `git status` 无我方改动。
- heyta 的 AI 界面文件确实存在于上列路径（`ls apps/web/src/features/ai` 可复验）。

**推测（尚未经用户确认，不要当结论）**
- 「我们的流式输出 / Agent 对话框」具体指 **web 的 `AssistantPanel`** 还是 **移动端的 `apps/mobile/src/ai`**，未确认。
- 「WeKnora 参照源码」在本仓内**未找到明确引用**（`grep -ri weknora` 无有效命中）。参照源码路径/版本需用户给出，**不要从别的项目或旧会话臆测**。

## 5. 阻塞 / 风险
- **参照源不明**：WeKnora 前端源码位置、版本（哪个 commit/页面）需用户指定，否则「一比一」无基准。
- **改哪一端不明**：web 还是 mobile，需用户一句话确认。
- 不改不可逆层（`packages/shared-schema` 等，见 `AGENTS.md` §3）。UI 改动要过设计系统门禁、UI 验收（真截图）。

### 5.1 本轮在 `foundu` 仓库的误改（需 owner 复核/回滚）
> ⚠️ 这些改动在 **另一个仓库**（`01_PROJECTS/foundu/talent-fe`），不属于 heyta。该检出**同时有另一个 Agent 在并行改**（`api.ts`、`schedule/*`、`interview*` 等），所以**不要整仓回滚**，只按下列文件逐一判断：
- 新增：`src/components/ai/ChatTimelineIcon.tsx`、`ApprovalCard.tsx`、`src/styles/weknora-chat.css`、根/`src` 下 `ai-preview*.html|tsx`（若干预览页）。
- 修改：`src/components/ai/{StepTimeline,AssistantMessage,UserMessage,References,MemoryStep,ArtifactPanel,AiComposer,useAiChat}.tsx`、`src/styles/ai-chat.css`（`.ai-shell` 改 `position:absolute`）、**`src/routes.tsx`（把 `/agent` 挂到了 `AiChatPage`，属行为变更，务必回滚或确认）**。
- `src/lib/api.ts:1787` 仅补了一个缺失换行（修的是别人的语法错，非我方逻辑）。
- 这些是否清理，按用户裁决（用户提到「这个归他来做」）。见反思文档。

## 6. 下一步（有序，先确认再动手）
1. **确认两点**：① 改 web `AssistantPanel` 还是 mobile `apps/mobile/src/ai`；② WeKnora 参照源码路径/版本。
2. 读 WeKnora 对应组件（对话流/工具步/思考块/Markdown/输入区）的**模板结构 + 样式值**，建「像素清单」。
3. 在 heyta 对应文件按清单改（结构 + CSS 变量，遵守 design-system 禁裸值）。
4. 本地渲染 + 截图核验（`docs/agents/ui-acceptance.md` 要求真跑真看），逐组件对齐。
5. 过门禁：`pnpm typecheck` / 相关 `verify:*` / `check:*`。

## 7. 相关文件 / 复跑命令
```
# 定位
ls apps/web/src/features/ai
ls apps/mobile/src/ai
grep -rn "weknora" --include=*.ts --include=*.tsx --include=*.md . | head
# 门禁（按 docs/agents/commands.md）
pnpm typecheck
```

## 8. 死胡同 / 注意（本轮实测）
- 🔴 **不要**读 `~/.dsh/storages/session_projcache/` 里**别的项目**的会话来推断本任务——我就是这么跑偏到 foundu 的。只认当前工作目录所在仓库。
- 「流式输出」≠「游戏输出」（用户当场更正过一次）。
- `foundu` 检出是**多 Agent 共享**：动它极易撞车/互相打断（本轮已发生 `api.ts` 语法错挡住构建）。
