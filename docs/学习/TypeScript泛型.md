# TypeScript 泛型（Generics）学习

> 面向：已经能写基础 TS 类型、但泛型还没吃透的前端。结合你在 campus-nav 项目里已经用到的实例，把泛型讲明白。

## 一、先看问题：没有泛型的痛苦

假设你要写一个"原样返回"的函数：

```ts
function echo(value: number): number { return value }
```

但你想让 echo 也能接收 string、boolean、对象……没有泛型，只能：

```ts
function echo(value: any): any { return value }  // 坏：丢了类型
const n = echo(123)   // n 是 any，后续 n.xxx 不报错，隐患
```

用 `any` 虽然能跑，但**类型信息全丢了**——返回值不知道是什么类型，IDE 也不会提示。

泛型就是解决这个：**既复用逻辑，又不丢类型**。

## 二、泛型是什么：用 `<T>` 占位"待定类型"

```ts
function echo<T>(value: T): T {
  return value
}

const n = echo(123)        // T 自动推断为 number，n: number
const s = echo('hello')    // T 推断为 string，s: string
```

- `<T>` 里的 `T` 是一个**类型参数**（占位符），调用时才确定具体类型。
- `T` 只是习惯命名，可以是任意名字（`<Type>`、`<T>`、`<U>`）。

## 三、泛型用在哪些地方

### 1. 泛型函数
```ts
function identity<T>(value: T): T { return value }

// 箭头函数写法：
const identity = <T>(value: T): T => value
```

### 2. 泛型接口 / 类型别名
```ts
interface Box<T> {
  content: T
}
const numBox: Box<number> = { content: 1 }
const strBox: Box<string> = { content: 'a' }
```

### 3. 泛型类
```ts
class Stack<T> {
  private items: T[] = []
  push(item: T) { this.items.push(item) }
  pop(): T | undefined { return this.items.pop() }
}
const s = new Stack<number>()
```

### 4. 泛型数组（你天天在写）
`Array<T>` 就是泛型接口，`string[]` 是 `Array<string>` 的简写。`Map<string, Node>`、`Promise<T>` 同理。

## 四、泛型约束：`<T extends ...>`

泛型不是万能的——有时候你要限制 T 必须有某些属性：

```ts
// 约束 T 必须有个 length 属性
function longest<T extends { length: number }>(a: T, b: T): T {
  return a.length >= b.length ? a : b
}

longest('ab', 'abc')   // ✅ string 有 length
longest([1], [1, 2])   // ✅ array 有 length
longest(1, 2)          // ❌ number 没有 length，编译报错
```

`extends` 在这里是"T 必须是某类型的子类型 / 满足某形状"的意思。

## 五、泛型默认值：`<T = ...>`

```ts
function create<T = string>(): T[] {
  return [] as T[]
}
create()          // T 默认 string
create<number>()  // T 显式 number
```

## 六、必学的内置工具类型（都是泛型）

这些是 TS 自带的、用泛型写好的工具，很常用：

| 工具 | 作用 | 例子 |
|---|---|---|
| `Partial<T>` | 所有属性变可选 | `Partial<Building>` |
| `Required<T>` | 所有属性变必填 | `Required<Options>` |
| `Readonly<T>` | 所有属性只读 | `Readonly<Config>` |
| `Pick<T, K>` | 只挑几个属性 | `Pick<Building, 'name' \| 'osmId'>` |
| `Omit<T, K>` | 去掉几个属性 | `Omit<Building, 'vertices'>` |
| `Record<K, V>` | 造一个 key→value 映射 | `Record<string, number>` |
| `ReturnType<F>` | 取函数返回类型 | `ReturnType<typeof fn>` |
| `Awaited<T>` | 取 Promise 解包后的类型 | `Awaited<Promise<number>>` → number |

## 七、你在项目里其实已经在用泛型

翻你自己的代码，泛型到处都是，只是没意识到：

```ts
// CanvasView.vue —— ref 是泛型函数
const startBuilding = ref<Building | null>(null)

// CanvasView.vue —— reactive 泛型
const startToEnd = reactive<{ start: number[]; end: number[] }>({ ... })

// BuildingDetailDialog.vue —— defineProps 泛型
const props = defineProps<{
  buildingDetail: BuildingDetail | null
  isSetStart: boolean
}>()

// 后端 Type.ts —— Map 是泛型接口
nodes: Map<string, Node>
adjacency: Map<string, Array<{ to: string; dist: number }>>
```

所以泛型不是新东西，你一直在用它，只是现在知道 `<...>` 背后的含义了。

## 八、一个会踩的坑：泛型函数的两种写法

箭头函数里，`<T>` 在 `.tsx` 文件里会被当成 JSX 标签，要加 `extends` 或写逗号：

```ts
// .ts 文件里没问题
const f = <T>(x: T) => x

// .tsx 文件里 <T> 会被误认为 JSX，写 <T,> 或 <T extends unknown>
const f = <T,>(x: T) => x
```

你的项目是 `.ts` / `.vue`，一般不会遇到这个坑，知道就行。
