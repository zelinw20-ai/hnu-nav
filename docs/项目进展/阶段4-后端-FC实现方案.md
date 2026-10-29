# 阶段4 — 后端 function-calling 实现方案

> 状态：方案定稿（2026-10-27）
> 角色：用户写代码，PM 定方案 + review
> 关联：`阶段4-NL自然语言寻路方案.md`（总方案，先读那份）

---

## 0. 现状（你已写的那版，先对一下）

你已经起了 `src/llm/` 模块，方向对，但有 **3 个点要改**：

| 文件 | 现状 | 问题 | 改法 |
|---|---|---|---|
| `llm.controller.ts` | 入参 `{ messages: ChatMessage[] }` | ❌ **前端不该把 raw messages 传给后端**。system prompt（grounding 规则）、消息拼装都该由后端掌控；前端传 raw messages 意味着前端能注入 `role:system`，也把「黑盒」拆穿了 | 入参改成 `{ message: string }`（只收用户一句话），system prompt 在后端 service 里固定 |
| `Type.ts` | `Tool = { name, description }` | ❌ **缺 `parameters`**（input_schema），这是 function calling 的命门，没它模型不知道传什么参数 | 补齐成完整 JSON Schema（见 §3） |
| `llm.controller.ts` | `@Controller('llm')` → `POST /api/llm/chat` | ⚠️ 总方案里写的是 `POST /api/chat`，前端要对着写 | 二选一：改成 `@Controller('chat')` 对齐总方案，或前端按 `/api/llm/chat` 调。建议对齐 `/api/chat` |

另外两个小点：

- `temperature: 0.5` 对 FC 偏高了，建议 `0 ~ 0.3`——温度越低调工具越稳，减少乱调。
- 你用的是 **raw `fetch`**（没引 `openai` SDK），这个保留没问题，省一个依赖，"简易"够用。下面 §5 就按 raw fetch 写。

---

## 1. 文件结构（对齐你现有的 llm 模块）

```
src/llm/
  llm.module.ts      # 注册 controller/service；import BuildingsModule、RouteModule（执行 tool 要用）
  llm.controller.ts  # POST /api/chat（收 {message}，返 {structured, reply}）
  llm.service.ts     # FC 循环（核心）+ 拼 system prompt + 调 LLM
  tools.ts           # tool schema 数组 + 执行器映射
  Type.ts            # 类型定义（补全）
```

`llm.module.ts` 要加 `imports: [BuildingsModule, RouteModule]`，否则拿不到它们的 service。

---

## 2. `.env` 加 3 个键（你已用了 ConfigService，接着加）

```
LLM_BASE_URL=https://api.deepseek.com/v1   # 或 qwen/kimi/智谱，换 provider 只改这里
LLM_API_KEY=...
LLM_MODEL=deepseek-chat
```

读法沿用你现有的 `this.configService.get('LLM_BASE_URL')`，别硬编码。

---

## 3. tool schema（命门在 description + parameters）

OpenAI 兼容格式：`tools` 是数组，每项 `{ type: 'function', function: { name, description, parameters } }`。注意是 `parameters`，不是 Anthropic 的 `input_schema`。

三个 tool：

```json
[
  {
    "type": "function",
    "function": {
      "name": "search_poi",
      "description": "按楼名/地点名模糊搜索，返回真实 osmId 和坐标。用户要找某栋楼或某个地点时调用。绝不自己编 osmId。",
      "parameters": {
        "type": "object",
        "properties": {
          "name": { "type": "string", "description": "楼名或地点名，例如'图书馆'" }
        },
        "required": ["name"]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_route",
      "description": "给定起点和终点的 osmId，计算最短路径，返回路径坐标点序列。必须先通过 search_poi 拿到两端的真实 osmId 再调用。",
      "parameters": {
        "type": "object",
        "properties": {
          "start": { "type": "string", "description": "起点楼栋的 osmId" },
          "end":   { "type": "string", "description": "终点楼栋的 osmId" }
        },
        "required": ["start", "end"]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_building_info",
      "description": "按 osmId 查询某栋楼的详细信息（名称/坐标/描述）。",
      "parameters": {
        "type": "object",
        "properties": {
          "osmId": { "type": "string", "description": "楼栋的 osmId" }
        },
        "required": ["osmId"]
      }
    }
  }
]
```

**要点**：`description` 写清「什么时候该调它」+ 每个参数语义。`get_route` 的 description 里那句「先 search_poi 拿 osmId」就是 grounding 的第一道闸。

---

## 4. 执行器：tool 名 → 复用已有 service

```ts
// tools.ts —— name → 执行函数的映射，直接调 service，别走 HTTP 绕一圈
const executors = {
  search_poi:        (args) => buildingsService.search(args.name),          // 已有 GET /buildings/search 的逻辑
  get_route:         (args) => routeService.getRoute(args.start, args.end), // 已有 POST /route 的逻辑
  get_building_info: (args) => buildingsService.findOne(args.osmId),
}
```

---

## 5. FC 循环（核心，llm.service.ts）

先拆两步：**单轮（"简易"）** 跑通，再套 **多轮循环**。

### 5.1 先改现有 `chat()`：不止返回 text，要返回整个 message

现在 `llm.service.ts` 里 `chat()` 只返回 `data.choices[0].message.content`。FC 要判断有没有 `tool_calls`，所以让它返回**整个 message 对象**（含 `content` 和 `tool_calls`）：

```
调 fetch（body 里加 tools、tool_choice:'auto'，temperature 调 0.3）
返回 data.choices[0].message   // { content, tool_calls? }
```

### 5.2 循环骨架

```
system = "你是海大校园导航助手。只通过工具查数据，绝不编造楼名或 osmId，所有名字→id 都要先调 search_poi。"

messages = [
  { role:'system', content: system },
  { role:'user',   content: message }         // message = 前端传的那一句话
]

for (round = 0; round < MAX_ROUNDS; round++) {     // 硬上限，防死循环
  msg = 调 LLM(messages, tools)

  if (msg.tool_calls 为空) → 拿 msg.content 作为 reply，break    // 结束条件：不再调工具

  // 有 tool_calls：逐个执行
  toolResults = msg.tool_calls.map(tc => {
    args = JSON.parse(tc.function.arguments)             // 坑1：arguments 是 JSON 字符串
    result = executors[tc.function.name](args)
    return { role:'tool', tool_call_id: tc.id, content: JSON.stringify(result) }  // 坑2：id 必须配对
  })

  messages.push(
    { role:'assistant', content: msg.content, tool_calls: msg.tool_calls },
    ...toolResults                                       // 坑3：结果作为 role:'tool' 消息喂回
  )
}

return { structured, reply }
```

### 5.3 structured 怎么组装

循环结束前，从**最后几轮的 tool 结果里**把结构化数据提出来给前端：

```
structured = {
  from: 起点的 { osmId, name, lon, lat },   // 来自 search_poi / get_route 的结果
  to:   终点的 { osmId, name, lon, lat },
  path: get_route 返回的坐标点序列
}
```

**这一步要先跟前端 MarkStart/MarkEnd/DrawPath 三个命令的入参对一遍**，确定要 osmId 还是 lonlat、path 的坐标格式，再定字段。定死后前后端都按它来。

---

## 6. 契约（定死后前后端一致）

- **入参**：`POST /api/chat`，body `{ message: string }`
- **出参**：

```ts
{
  structured: {
    from: { osmId: string; name: string; lon: number; lat: number } | null,
    to:   { osmId: string; name: string; lon: number; lat: number } | null,
    path: Array<[number, number]> | null
  },
  reply: string
}
```

前端：拿 `structured` 走现有命令链画路径，`reply` 展示成一句话。

---

## 7. NestJS / ESM 坑（你后端特有的）

1. 后端是 **ESM**，import 一律带 `.js` 后缀（你已在用）
2. key 走 ConfigService，别硬编码
3. `llm.module.ts` 记得 `imports` 进 `BuildingsModule`/`RouteModule`
4. 前端 dev 走 Vite `/api` proxy（已指向 3000）；上线 nginx 反代，前端只认相对路径 `/api/chat`
5. `tool_calls` 里 `arguments` 一定是字符串，`JSON.parse` 后可能带尾换行，建议 `.trim()` 再 parse

---

## 8. 验收标准

1. 「图书馆在哪」→ 后端调 `search_poi` → 返回真实 osmId（不编造）
2. 「从图书馆去一食堂怎么走」→ 多轮循环能跑完（search 两端 → get_route → 最终 reply），循环能自然结束不卡死
3. 前端只调 `/api/chat`，拿 `structured` 画路径，拿 `reply` 展示
4. key 只在后端 `.env`，前端代码/网络请求里看不到
5. 换 provider（改 `LLM_BASE_URL` + `LLM_API_KEY` + `LLM_MODEL`）功能不变

---

## 附：实施顺序（你动手，按序）

1. 改入参 `{messages}` → `{message}`，补全 `Type.ts` 的 Tool 类型
2. 写 `tools.ts`（3 个 schema + 执行器映射）
3. `llm.module.ts` import 两个模块；`llm.service.ts` 改 chat() 返回完整 message
4. **单轮**：输入「图书馆在哪」→ 跑通 search_poi → 返回 osmId
5. 套多轮循环，跑通「从 A 到 B」完整链路
6. 组装 structured，和前端命令层对接
7. 测试 grounding：故意输入不存在/模糊楼名，看模型是否走 search_poi 且不编造
