# 阶段2 前端：导航交互与起终点 UI 标记

> 目标：点楼 → 设起点 → 点楼 → 设终点 → 自动出路径，全程用「绿=起点、红=终点」清晰区分。
> 本文只做**设计与拆分**，代码用户自己敲。

## 一、状态机（固定 起点 → 终点）

```
阶段① 选起点    start=null, end=null     弹窗按钮 =「设为起点」
阶段② 选终点    start≠null, end=null     弹窗按钮 =「设为终点」
阶段③ 导航完成  start≠null, end≠null     路径已画，可「重置」回到阶段①
```

颜色约定（业界通用）：**起点绿 `0x4caf50`、终点红 `0xf44336`**。

## 二、三种 UI 手段（MVP 做 ①②，③ 留后面）

| 手段 | 效果 | 是否 MVP |
|---|---|---|
| ① 楼体着色 | 起/终点楼 emissive 发光绿/红，持续显示 | ✅ |
| ② 顶部状态栏 | 文字 "🟢xxx → 🔴xxx" + 重置按钮 | ✅ |
| ③ 悬浮标记 | 楼顶上方小球/图钉，绿/红 | 进阶 |

## 三、细拆①：楼体着色（Engine 只加通用原语，业务语义放命令层）

> ⚠️ 别把 `markStart`/`markEnd` 塞进 Engine——那会让内核懂"起点/终点"业务，又变胖。正确拆法：**Engine 只懂"给楼上色"，命令层决定"起点=绿、终点=红"。**

### 3.1 Engine 加两个通用原语（不懂业务）

| 方法 | 干嘛 |
|---|---|
| `tintBuilding(b: Building, color: number)` | 把 b 楼持续上色（emissive 发光，固定 intensity，不淡入） |
| `untintBuilding(b: Building)` | 还原 b 楼的原始材质 |

### 3.2 命令层加三个命令（业务语义在这）

| 命令 | 编排 |
|---|---|
| `MarkStartCommand(building)` | `tintBuilding(building, 0x4caf50)` 绿 |
| `MarkEndCommand(building)` | `tintBuilding(building, 0xf44336)` 红 |
| `ClearNavigationCommand()` | 还原起点/终点楼颜色 + `clearPath` |

颜色常量 `START_COLOR = 0x4caf50`、`END_COLOR = 0xf44336` 放 `bridge/domain.ts`（或命令文件里），**不进 Engine**。

### 3.3 实现要点（复用现有 highlightBuilding 机制，但三点不同）

现有 `highlightBuilding` 是"克隆材质 + 改 emissive + 淡入"。`tintBuilding` 是同一套，但：

1. **颜色由参数传入**（绿/红），不是写死橙色 `0xff8800`。
2. **不淡入**：`emissiveIntensity` 直接设固定值（如 `0.6`），**不**走 `fadingMat` 动画。
3. **还原**：`untintBuilding(b)` 用 `getMaterial(building.building)` 找回原材质赋回去（跟 `highlightBuilding` 还原同一个套路）。

### 3.4 谁记"哪些楼被标了"

Engine 不记起点/终点状态。**命令层（CanvasView 的 startBuilding/endBuilding ref）记**，`ClearNavigationCommand` 拿到这两栋楼去 `untintBuilding`。冲突处理：设起点前先 `highlightBuilding(null)` 清掉橙色选中态，再上绿。

## 四、细拆②：顶部状态栏（新增 `NavigationBar.vue`）

### 4.1 新组件 `src/ui/NavigationBar.vue`

职责：显示当前导航状态 + 放「重置」按钮。**不参与计算，纯展示 + 转发事件**。

```
props:  startName: string   // 起点楼名，空 = 未选
        endName: string     // 终点楼名，空 = 未选
emits:  reset               // 点重置按钮
```

文案逻辑（根据 props 判断，三阶段）：

| 阶段 | 显示 |
|---|---|
| 都没选 | `🟢 请选择起点` |
| 只选了起点 | `🟢 {startName} → 🔴 请选择终点` |
| 都选了 | `🟢 {startName} → 🔴 {endName}` |

样式：玻璃拟态（复用你 `docs/设计规范-玻璃拟态.md` 的规范），顶部居左或居右，跟 SearchBar 并排不打架。

### 4.2 CanvasView 里引用

- import NavigationBar，放 `<SearchBar>` 旁边。
- 传 `:start-name="startBuilding?.name ?? ''"`、`:end-name="endBuilding?.name ?? ''"`。
- 监听 `@reset` → 调下面第六节的 `resetNavigation()`。

## 五、细拆③：悬浮标记（进阶，跑通再加）

`engine.ts` 加 `addMarker(position: Vector3, color: number)`：在楼中心正上方 `y = 楼高 + 30米` 放一个小球（或锥形图钉），绿/红。定位用 `getBuildingCenter` 的 x/z + 楼高。

好处：鸟瞰视角比楼体着色更醒目。**MVP 先不做**。

## 六、配套底层改动（这些是前提，都还没写）

### 6.1 `domain.ts` 加 `getBuildingCenterLonLat`

```
输入 building: Building
输出 [lon, lat]   // 轮廓顶点经纬度取平均
```

就是 `getBuildingCenter` 里 `sumlon/n, sumlat/n`，**别转 scene**。

### 6.2 `engine.ts` 加 `drawPath` / `clearPath`

- `drawPath(points: THREE.Vector3[])`：用 Line2 + LineMaterial（橙色 `0xff6600`、linewidth 8~10、`y=0.4`、设 resolution）画路径折线，存引用。
- `clearPath()`：移除/释放上一条路径线。

### 6.3 `routeApi.ts` 修正字段名

`request.post('/route', { start, end })` → **`{ from, to }`**（对齐后端契约）。

## 七、CanvasView 里的完整状态与数据流

### 7.1 新增 ref

```
startBuilding   : Building | null    // 起点楼
endBuilding     : Building | null    // 终点楼
currentBuilding : Building | null    // 弹窗当前显示的那栋（点楼时存，带 vertices）
```

### 7.2 关键：currentBuilding 是 `pickBuilding` 的 Building，不是弹窗的 BuildingDetail

弹窗里现在是 `BuildingDetail`（后端查的，**没有坐标**）。设起点/终点要的坐标来自 `pickBuilding` 返回的 `Building`（有 `vertices`）。所以点楼时把 `Building` 存进 `currentBuilding`。

### 7.3 事件流

```
点楼 → pickBuilding → currentBuilding = building
     → SelectBuildingCommand（高亮+飞行）
     → fetch BuildingDetail 给弹窗显示名字/描述
     → 弹窗按钮文案 = 根据 start/end 状态算「设为起点/终点」

点「设为起点」→ startBuilding = currentBuilding → dispatcher.execute(new MarkStartCommand(它)) → 关弹窗
点「设为终点」→ endBuilding = currentBuilding → dispatcher.execute(new MarkEndCommand(它)) → 关弹窗
             → 导航：getBuildingCenterLonLat(start) → [lon,lat]
                     getBuildingCenterLonLat(end)   → [lon,lat]
                     routeApi({from, to}) → path
                     path 转 scene 坐标 → dispatcher.execute(new DrawPathCommand(points))

点「重置」→ startBuilding = endBuilding = null
          → dispatcher.execute(new ClearNavigationCommand())   // 还原颜色 + clearPath
```

### 7.4 弹窗按钮的接入

`BuildingDetailDialog` 加一个 prop `actionLabel: string`（"设为起点"/"设为终点"/空）+ emit `action`。CanvasView 算好 `actionLabel` 传进去，监听 `@action` 按阶段决定设起点还是终点。

### 7.5 边界

- 设终点时 `if (endBuilding === startBuilding)` 提示"起点终点不能相同"，不设。
- 起点/终点楼高亮是持续绿/红，点击新楼选中是瞬态橙，两者互不覆盖（设起点先清橙再标绿）。

## 八、文件清单总表

| 文件 | 改动 |
|---|---|
| `src/engine/engine.ts` | 加通用原语 `tintBuilding`/`untintBuilding`/`drawPath`/`clearPath`（**不懂业务**） |
| `src/bridge/domain.ts` | 加 `getBuildingCenterLonLat` + `START_COLOR`/`END_COLOR` 常量 |
| `src/bridge/commands/DrawPathCommand.ts` | 新增：纯命令，调 `engine.drawPath` |
| `src/bridge/commands/MarkStartCommand.ts` | 新增：调 `tintBuilding(b, START_COLOR)` |
| `src/bridge/commands/MarkEndCommand.ts` | 新增：调 `tintBuilding(b, END_COLOR)` |
| `src/bridge/commands/ClearNavigationCommand.ts` | 新增：`untintBuilding` 起终点 + `clearPath` |
| `src/api/routeApi.ts` | 改字段名 `start/end` → `from/to` |
| `src/ui/NavigationBar.vue` | 新增：状态栏 + 重置按钮 |
| `src/ui/BuildingDetailDialog.vue` | 加 `actionLabel` prop + `action` emit（按钮） |
| `src/ui/CanvasView.vue` | 加 start/end/current 三个 ref + 事件流 + 引 NavigationBar |

## 九、实现顺序（每步可验证）

1. `domain.ts` 加 `getBuildingCenterLonLat`（纯函数，先做，好测）。
2. `engine.ts` 加 `drawPath`/`clearPath`（临时硬编码一条折线，看渲染对不对）。
3. `engine.ts` 加 `markStart`/`markEnd`/`clearMarks`（点楼标绿/红，看颜色对不对）。
4. `routeApi.ts` 改 `from/to`。
5. `BuildingDetailDialog` 加按钮 + `NavigationBar.vue` 状态栏。
6. `CanvasView` 串起状态机 + 事件流。
7. 全链路验收。

## 十、验收标准

- 点第一栋楼 → 弹窗按钮「设为起点」，点它楼变绿、状态栏显示"🟢 楼名"。
- 点第二栋楼 → 弹窗按钮「设为终点」，点它楼变红、出路径。
- 状态栏实时反映三阶段文案。
- 「重置」→ 起终点标记消失、路径清空、回到选起点。
- 起终点为同一栋楼时给出提示、不导航。
