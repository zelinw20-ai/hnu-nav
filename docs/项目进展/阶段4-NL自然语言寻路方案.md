# 阶段4 — NL 自然语言寻路方案（附关键技术名词解释）

> 状态：方案定稿（2026-10-26）
> 核心决策：**一个 API + 手写 function-calling 循环，不引入 LangChain**
> 角色：用户写代码，PM 定方案 + review

---

## 0. 一句话定位

给导航加一个「自然语言入口」：用户说「从图书馆去一食堂怎么走」，系统理解意图 → 调用已有的 search / route / building-info 三个确定性接口 → 返回路径 + 一句话回复。

**这不是硬凑 AI 热度**：LLM 只做它擅长的「模糊意图 → 结构化调用」，路径计算仍是 A*，楼名解析仍走确定性 search。LLM 是「解释层」，不是「计算层」。

---

## 1. 核心决策

### 1.1 只接一个 API 够不够？—— 够

完整闭环四步：

1. 后端加 `/api/chat`：收自然语言文本
2. 调一个 OpenAI 兼容的 chat completions（带 `tools` 参数）
3. 模型返回要调哪个 tool → 你执行对应确定性接口（search_poi / get_route / get_building_info）
4. 结构化结果 + 自然语言回复一起还给前端

**不需要任何框架。** 国内 DeepSeek / Qwen / Kimi / 智谱 都兼容 OpenAI 的 chat completions + tools 格式。

### 1.2 手写 vs LangChain（关键决策）

**LangChain 能 100% 做到，但它帮你做的部分，恰好是这个 feature 里最没含金量的 20%。**

| | LangChain 能帮你 | LangChain 帮不了你 |
|---|---|---|
| 内容 | 工具调用循环样板、跨 provider 切换、结构化输出解析 | grounding 防幻觉、tool schema 设计、编排判断 |
| 含金量 | 低（机械、人人都有） | 高（这才是「懂 LLM 落地」） |

**决策：手写。** 三维度理由：

| 维度 | 手写 | 用 LangChain |
|---|---|---|
| 学习 | 看得到 tools 数组 / tool_calls 响应 / 循环怎么跑 | 全藏在框架抽象后，学的是 LangChain API，不是 LLM 工程 |
| 面试信号 | 「手写并讲清 grounding」= 强信号 | 「我用 LangChain」= 零信号（默认操作） |
| 工程 | ~50 行，零依赖 | 单 feature 塞进重依赖 + LangChain 出了名的 API churn |

**进阶玩法（可选）**：以后想证明「不是不会 LangChain，是知道何时不该用」，再拿一个小 feature 用 LangChain 做一版写对比——「会选型」是更强的信号。

---

## 2. 关键技术名词解释（重点）

### 2.1 Function Calling / Tool Use（函数调用 / 工具调用）

**是什么**：让 LLM 不直接吐一段文字，而是输出一个「要调哪个函数 + 传什么参数」的结构化请求。

- 你在请求里带一个 `tools` 数组，声明你有哪些函数、每个函数收什么参数。
- 模型回复里带 `tool_calls`：指定调哪个函数、参数是什么。
- **你的代码**执行这个函数，把执行结果再喂回模型，模型据此组织最终回复。

**为什么重要**：这是「让 LLM 从聊天机器人变成能干活的执行器」的关键。LLM 自己不查库、不算路，它只负责判断「用户想要什么」→ 调用你的接口。

**本项目例子**：
```
用户：「从图书馆去一食堂」
模型返回 tool_calls = [{ name: "search_poi", arguments: { name: "图书馆" } }]
你的代码执行 search_poi("图书馆") → 拿到真实 osmId → 把结果喂回模型
```

### 2.2 Tool Schema（工具定义 / 工具契约）

**是什么**：用 JSON Schema 描述每个函数的参数类型、是否必填、含义。模型靠它知道怎么正确调用。

**为什么重要**：schema 写得好不好，直接决定模型会不会「瞎调」（参数名错、漏必填、该调不调）。这是这个 feature 里**权重最高**的 craft。

**要点**：每个 tool 的 description 要写清「什么时候该调它」；参数的 description 要写清语义，别只给个名字。

### 2.3 Grounding（防幻觉 / 落地）

**是什么**：确保 LLM 的回答锚定在真实数据上，**不给它任何机会编造**。做法是逼它通过工具去查，而不是让它自由生成 ID / 名称。

**为什么是命门**：LLM 的坏习惯——你问「图书馆的 osmId 是多少」，它会**一本正经地编一个**。所以绝不能让 ID / 名称由模型自由输出。

**本项目例子**：
- **糟糕**：让模型直接吐 osmId → 它一定瞎编。
- **正确**：tool schema 里 `search_poi` 参数是 `name`，模型**必须**先 `search_poi('图书馆')` 拿真实 osmId、`search_poi('一食堂')` 拿另一个、最后 `get_route(这两个 id)`。名字→id 永远走确定性 search。

### 2.4 Orchestration Loop（编排循环 / 单轮 vs 多轮）

**是什么**：一个任务往往需要模型**多次调用工具**。循环 = 调模型 → 看有没有 tool_calls → 执行 → 把结果喂回 → 再调模型 → 直到没有 tool_calls。

- **单轮**：只调一次模型，适合「意图一步到位」。
- **多轮**：循环多次，适合「模型要先查 A 再查 B 再算路」。

**本项目例子**：「从图书馆去一食堂」天然多步 = search_poi(图书馆) → search_poi(一食堂) → get_route。所以至少要支持多轮循环，且要有**结束条件**（模型不再返回 tool_calls 就停，防死循环）。

### 2.5 Provider-agnostic（模型无关 / 供应商无关）

**是什么**：代码不绑定某一家模型厂商。DeepSeek / Qwen / Kimi / 智谱 / OpenAI 现在**都兼容** OpenAI 的 chat completions + tools 格式。

**为什么重要**：不被锁定 + 能切便宜的国内模型。落地 = 换模型只改 baseURL + key，代码不动。

### 2.6 API Key 安全 / 后端代理

**是什么**：LLM 的 key **绝不放前端**（前端代码任何人能看、能抓包），必须放后端 `.env`，前端请求走后端代理转发。

**为什么重要**：这是早就定的「藏 key」需求（和 DB 密码脱敏是同一件事）。前端永远只调 `/api/chat`，拿不到 key。

### 2.7 System Prompt / few-shot（「熔炼 skills」的正解）

**是什么**：
- **System Prompt**：给模型定人设 + 规则的初始指令（「你是海大校园导航助手，只通过工具查数据，不许编造」）。
- **few-shot**：给几个输入→输出示例，教模型怎么处理。

**为什么重要**：这就是你说的「调 prompt 熔炼 skills」。但要清醒——prompt 是**必要但最浅**的一层，权重远低于 2.1~2.3。正确顺序：先 schema + grounding + 循环跑通，再回头调 prompt。

### 2.8 RAG（检索增强生成）—— 这里不需要

**是什么**：把非结构化文档切块存向量库，提问时先检索相关片段再喂 LLM，解决「LLM 不知道你的私有文档」。

**为什么不需要**：楼栋是**结构化数据库**（名字/坐标/分类），直接 search 接口查就行，不是非结构化文档，用不上向量检索。别为了「用过 RAG」硬上。

### 2.9 Streaming（流式输出）—— 前端侧重点

**是什么**：LLM 回复不是一次性返回，而是 token 逐字流出，前端边收边渲染（打字机效果）。

**为什么重要**：这是这个 feature 里**真正属于前端手艺**的部分——流式 chat UI。后端代理要支持 SSE/流式转发，前端接流渲染。

---

## 3. 完整闭环流程

```
用户：「从图书馆去一食堂怎么走」
  ↓
前端 POST /api/chat  { message: "从图书馆去一食堂怎么走" }
  ↓
后端：调 LLM（system prompt + tools 数组）
  ↓
LLM → tool_calls: search_poi("图书馆")
  ↓
后端执行 search_poi → 真实 osmId_1（喂回模型）
  ↓
LLM → tool_calls: search_poi("一食堂")
  ↓
后端执行 search_poi → 真实 osmId_2（喂回模型）
  ↓
LLM → tool_calls: get_route(osmId_1, osmId_2)
  ↓
后端执行 get_route → 路径坐标（喂回模型）
  ↓
LLM → 最终自然语言回复（"从图书馆出发，向东…"）
  ↓
后端返回 { structured: {起点,终点,path}, reply: "..." }
  ↓
前端：拿 structured 走现有 MarkStart/MarkEnd/DrawPath 命令链画路径 + 展示 reply
```

**关键**：前端画路径**复用现有命令层**（MarkStart / MarkEnd / DrawPath）——这正是架构里「click / search / agent 三来源走同一条命令链」的兑现，NL 是第三个来源。

---

## 4. 含金量排序（什么值钱、什么不值钱）

| 环节 | 含金量 | 说明 |
|---|---|---|
| 手写 function-calling 循环 | 高 | 面试官最怕「只会套框架」 |
| tool schema + grounding | 高 | 能讲清「逼模型搜楼名」是防幻觉，是真本事 |
| 前端流式 UI + 复用命令层 | 高 | 属于你的前端手艺 |
| API key 藏后端 | 中 | 全栈安全常识 |
| provider 无关 | 中 | 换模型零成本 |
| prompt 调优 | 中低 | 必要但浅，别恋战 |

---

## 5. 验收标准

1. 自然语言输入「从 A 到 B」能正确返回路径并在前端画出来（走命令层）。
2. **grounding 生效**：模型不会编造楼名/ID，楼名解析必走 search_poi。
3. 多轮循环能结束（模型不再返回 tool_calls 时停止，防死循环）。
4. API key 只在后端 `.env`，前端代码/网络请求里看不到。
5. 换一个 provider（只改 baseURL+key）功能不变。

---

## 6. 任务拆解（你动手，按序）

1. 后端：定义 3 个 tool schema（search_poi / get_route / get_building_info），写成 JSON Schema。
2. 后端：写 `/api/chat`——收文本 → 调 LLM(tools) → 循环执行 tool_calls → 返回 {structured, reply}。
3. 后端：key 进 `.env`（ConfigModule 已就位，加 LLM 相关键）。
4. 前端：NL 输入框 → `/api/chat` → 拿 structured 走 MarkStart/MarkEnd/DrawPath。
5. （进阶）流式输出：后端 SSE + 前端打字机渲染。
6. 测试 grounding：故意输入模糊/不存在楼名，看模型是否走 search_poi 且不编造。

---

## 附：名词速查表

| 名词 | 一句话 |
|---|---|
| Function Calling / Tool Use | LLM 输出「调哪个函数 + 参数」，你的代码执行后喂回 |
| Tool Schema | 用 JSON Schema 描述函数参数，决定模型会不会瞎调 |
| Grounding | 逼模型走工具查真实数据，不给它编造的机会 |
| Orchestration Loop | 调模型→执行工具→喂回→再调，直到不再调工具 |
| Provider-agnostic | 不绑模型厂商，换模型只改 baseURL + key |
| API Key 代理 | key 藏后端，前端走后端转发 |
| System Prompt / few-shot | 人设规则 + 示例（prompt 工程） |
| RAG | 文档切块向量检索喂 LLM（结构化数据不需要） |
| Streaming | 回复逐字流出，前端打字机渲染 |
