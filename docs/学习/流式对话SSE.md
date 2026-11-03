# 流式对话 SSE 学习文档（零基础）

> 对着方案文档 `阶段4.5-流式对话方案.md` 看这篇。这篇不讲「怎么做」，讲「为什么长这样」，每个概念都配一段能读懂的代码。

## 0. 先搞懂：流式到底「流」的是什么

你现在（非流式）的流程：

```
前端发消息 → 后端问 LLM → 等 LLM 全部生成完（可能 20 秒）→ 一次性返回完整 JSON → 前端一次性渲染
```

问题在于中间那个「等 20 秒」——前端啥也拿不到，只能显示「思考中…」。

流式要的是：**LLM 每吐一个字，就立刻送一个字给前端**，前端边收边渲染。

---

## 1. 最小例子：非流式 vs 流式，肉眼看出区别

### 非流式（你现在这样）

```js
// 后端
app.post('/api/chat', async (req, res) => {
  const answer = await askLLM(req.body.messages)   // ① 这里干等 20 秒
  res.json({ reply: answer })                      // ② 一次性发整个答案
})

// 前端
const data = await fetch('/api/chat', {method:'POST', body}).then(r => r.json())
// ③ 20 秒后才走到这，data.reply 是完整答案
```

### 流式

```js
// 后端：拿到一个「流」，来一个字写一个字
app.post('/api/chat/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream')   // ① 声明这是 SSE 流
  const stream = await askLLMStream(req.body.messages) // ② 拿到 LLM 的流
  for await (const token of stream) {
    res.write(`data: ${JSON.stringify({delta: token})}\n\n`)  // ③ 每来一个 token 就写一帧
  }
  res.write(`data: ${JSON.stringify({type:'done'})}\n\n`)     // ④ 结束帧
  res.end()                                                  // ⑤ 关闭连接
})

// 前端：拿到一个「读流」，边读边渲染
const res = await fetch('/api/chat/stream', {method:'POST', body})
const reader = res.body.getReader()   // ⑥ 拿到 reader，可以一口一口读
while (true) {
  const {done, value} = await reader.read()  // ⑦ 读一小块
  if (done) break
  // ⑧ value 就是刚吐出来的新字，立刻渲染！
}
```

**核心对比**：非流式是「等整锅饭做好再上桌」，流式是「炒好一勺上一勺」。关键就在 `res.write()` 多次 + `res.end()` 收尾，以及前端 `reader.read()` 多次。

---

## 2. SSE 帧长什么样（这是协议，得死记）

SSE 就是**纯文本**，每个「事件」格式是：

```
data: <一行 JSON>

data: <下一行 JSON>

```

要点：
- 每帧以 `data: ` 开头（注意**有空格**）。
- 帧和帧之间用**一个空行**（`\n\n`）隔开。
- `Content-Type` 是 `text/event-stream`。

所以后端发「图书馆」三个字，线上实际流动的字节是：

```
data: {"type":"delta","content":"图"}

data: {"type":"delta","content":"书"}

data: {"type":"delta","content":"馆"}

data: {"type":"done","structured":null}

```

前端就是按 `\n\n` 切块、剥掉 `data: ` 前缀、剩下的是 JSON。

---

## 3. 前端怎么读流（这套代码要背下来，是核心套路）

```js
async function chatStream(messages, { onDelta, onDone }) {
  const res = await fetch('/api/llm/chat/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(messages),
  })

  const reader = res.body.getReader()      // ① reader：把「响应体」当成流来读
  const decoder = new TextDecoder()         // ② 解码器：字节 → 字符串
  let buffer = ''                           // ③ 缓冲区：拼半个帧用的

  while (true) {
    const { done, value } = await reader.read()  // ④ 读一块，value 是 Uint8Array
    if (done) break                              // ⑤ done=true 表示流结束了

    // ⑥ 解码。stream:true 很重要：告诉解码器「后面还有字节」，
    //    这样中文（UTF-8 一个汉字 3 字节）被劈成两半时不会乱码
    buffer += decoder.decode(value, { stream: true })

    // ⑦ 按 \n\n 切帧。为什么要有 buffer？
    //    因为网络分块不保证正好在 \n\n 处断开，可能一帧被劈成两半。
    let sep
    while ((sep = buffer.indexOf('\n\n')) !== -1) {
      const frame = buffer.slice(0, sep)   // 取出完整的一帧
      buffer = buffer.slice(sep + 2)       // 剩下的塞回 buffer 等下一块

      const json = frame.replace(/^data: /, '')  // ⑧ 剥掉 "data: " 前缀
      const event = JSON.parse(json)             // ⑨ 剩下是 JSON

      if (event.type === 'delta') onDelta(event.content)        // ⑩ 正文增量
      else if (event.type === 'done') onDone(event.structured)  // ⑪ 结束
    }
  }
}
```

**逐行拆解关键点：**

| 行 | 是什么 | 为什么 |
|---|---|---|
| ① `getReader()` | 流式读取的入口 | 不用 `res.json()`（那会等全部读完），改成一口一口读 |
| ② `TextDecoder` | 字节转字符串 | 网络传的是字节（`Uint8Array`），不是字符串 |
| ③ `buffer` | 缓冲区 | 分块可能把一帧劈两半，先攒着 |
| ⑥ `{stream:true}` | 流式解码 | 防止中文字符被劈一半时乱码，**这是经典坑** |
| ⑦ `indexOf('\n\n')` | 找帧边界 | SSE 用空行分隔帧 |
| ⑧ `replace(/^data: /)` | 剥前缀 | SSE 帧前面有个 `data: ` |

这套「**fetch → reader → decoder → buffer → 按分隔符切 → 解析**」的套路，**后端读 LLM 流也是这一套**，一模一样，看下一节。

---

## 4. 后端怎么读 LLM 的流（和前端同一套套路）

LLM 接口（DeepSeek）开 `stream:true` 后，返回的也是 SSE，长这样：

```
data: {"choices":[{"delta":{"content":"图"}}]}

data: {"choices":[{"delta":{"content":"书"}}]}

data: [DONE]
```

后端读它，跟前端读自己的流**完全同一个套路**：

```js
async function callLLMStream(messages, onDelta) {
  const res = await fetch(LLM_URL + '/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model, messages, stream: true }),  // ① stream:true 是开关
  })

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let content = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    let sep
    while ((sep = buffer.indexOf('\n\n')) !== -1) {
      const frame = buffer.slice(0, sep).trim()
      buffer = buffer.slice(sep + 2)
      if (!frame.startsWith('data:')) continue      // ② 跳过非 data 行

      const payload = frame.slice(5).trim()
      if (payload === '[DONE]') continue            // ③ 结束标记，跳过

      const obj = JSON.parse(payload)
      const delta = obj.choices?.[0]?.delta          // ④ 取 delta
      if (delta?.content) {
        content += delta.content
        onDelta(delta.content)   // ⑤ 转发给前端（这就是后端到前端的桥）
      }
      // 这里省略 tool_calls 的累积（见第 5 节）
    }
  }
  return { content }
}
```

**注意两个不同点：**

1. LLM 的 SSE 帧里，JSON 结构是 `choices[0].delta.content`，不是你的 `type:'delta'`——所以要**解析 LLM 的格式，再转成你自己的格式**（第 ④⑤ 行）。
2. `[DONE]` 是 LLM 流的结束标记，要跳过（第 ③ 行）。

**核心思想：后端是「翻译官」——吃 LLM 的 SSE，吐你自己的 SSE。** 两边格式不一样，中间要转换。

---

## 5. 最难的点：FC 多轮 × 流式怎么结合

### 先回顾：FC 是多轮的

你问「从图书馆到食堂」，LLM 不是一口气答完，而是：

```
第 1 轮：LLM 说「我要调 search_poi(图书馆)、search_poi(食堂)、get_route(...)」  ← 没有正文！
         （后端执行这些工具，把结果塞回 messages）
第 2 轮：LLM 才说「好的，路线是……」  ← 这才有正文
```

所以**中间轮只有 tool_calls、没有正文**；只有最后一轮有正文。

### 流式怎么处理这个

关键洞察：**`onDelta` 只在有 `content` 的时候被调**。中间轮只有 tool_calls、没有 content，所以 `onDelta` 自然不会被触发，前端继续显示「思考中…」。最后一轮有 content，`onDelta` 才开始触发，正文流出去。

所以循环结构**几乎不用改**，只是把 `callLLM` 换成 `callLLMStream` + 传 `onDelta`：

```js
async function chatStream(messages, res) {
  const collected = new Map()
  let maxTry = 8

  while (maxTry > 0) {
    maxTry--

    // ① onDelta 只在有 content 时被调。中间轮不触发，最后一轮才触发
    const msg = await callLLMStream(messages, (token) => {
      res.write(`data: ${JSON.stringify({type:'delta', content: token})}\n\n`)
    })

    if (!msg.tool_calls) {
      // ② 最后一轮：正文已经通过 onDelta 流完了，现在补一个 done 帧收尾
      res.write(`data: ${JSON.stringify({type:'done', structured: 算出来})}\n\n`)
      res.end()
      return
    }

    // ③ 中间轮：有 tool_calls，静默执行工具（这一轮没流出任何东西）
    const results = await 执行工具(msg.tool_calls)
    collected.set(...)
    messages.push(assistant(tool_calls), ...results)
    // 继续循环 → 下一轮 LLM 才开始流正文
  }

  // 循环耗尽（出错）
  res.write(`data: ${JSON.stringify({type:'error', message:'抱歉'})}\n\n`)
  res.end()
}
```

**一句话总结**：流式的「流」只在最后一轮发生，中间轮自动静默——因为工具调用本来就没有正文可流。

---

## 6. structured（地图联动）怎么随流一起走

正文是逐字流的，但 `structured`（建筑/路线数据）是**最后一轮结束后**才有的（它来自 collected 收集的工具结果）。

所以协议里设计了一个 `done` 帧：

```
data: {"type":"delta","content":"图"}     ← 正文流
data: {"type":"delta","content":"书"}
data: {"type":"delta","content":"馆"}
data: {"type":"done","structured":{...}}   ← 正文流完，再补一个"结果"
```

前端在 `onDelta` 里渲染正文，在 `onDone` 里拿 structured 去做地图联动（高亮/画路径）。**这样正文和地图数据就分开了，互不干扰。**

---

## 7. 一张图串起全链路

```
LLM(DeepSeek)
   │  SSE: data:{choices:[{delta:{content}}]}
   ▼
后端 callLLMStream  ← 读 LLM 流（第4节套路）
   │  onDelta(token) 转发
   ▼
后端 chatStream  ← FC 循环，中间轮静默、最后轮流正文（第5节）
   │  res.write(data:{type:delta} / {type:done})
   ▼
前端 chatStream  ← 读后端流（第3节套路，同一套）
   │  onDelta 追加文字 / onDone 地图联动
   ▼
chatView 逐字渲染
```

**记住一件事**：整个链路里，**「读流」的套路只出现两次，而且一模一样**——后端读 LLM 流、前端读后端流，都是 `fetch → getReader → decoder → buffer → 按分隔符切 → 解析`。你把第 3 节那套代码背下来，两端都会了。

---

## 8. 三个最容易踩的坑（提前记）

1. **`TextDecoder.decode(value, {stream:true})`** —— 不加 `stream:true`，中文会被劈成乱码。
2. **`\n\n` vs `\r\n\r\n`** —— 有些环境用 `\r\n` 分隔，切帧时要兼容（可以 `buffer.replace(/\r\n/g, '\n')` 先归一化）。
3. **chunk 边界劈开一帧** —— 必须用 buffer 缓冲，不能假设一次 `read()` 正好读到一个完整帧。
