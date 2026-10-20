# engine 模块化拆分方案

> 目标：把 `src/engine/engine.ts` 从 644 行的 god class 拆成 ~150 行的「薄门面」，其余按职责拆到独立模块。这是《架构-业务逻辑解耦重构方案》的前置——先模块化，再上 RenderPort 依赖倒置。
>
> 适用范围：仅 `engine.ts` 的拆分。数据加载（dataClean/roadData/waterData/treeData）、样式（buildingStyle）、坐标（geo）、后处理（bloomRenderer）已独立，不在本方案内。

## 一、现状：engine.ts 的 7 个职责

| # | 职责 | 对应代码 |
|---|---|---|
| 1 | 场景装配（相机/灯光/地面/雾/controls/bloom/label） | 构造器 |
| 2 | 渲染循环（bloom + label + 淡入 + 飞行 + HUD） | `setAnimationLoop` |
| 3 | 数据加载 + 编排 | `buildingCampus` |
| 4 | 楼栋渲染（校内 extrude + 校外分片实例化） | `splitBuildings` / `buildChunks` / `renderCampus` / `renderOutsideChunks` / `buildBuildingGeometry` |
| 5 | 路/水/树渲染 | `buildingCampus` 里的三段 |
| 6 | 交互（拾取 + 高亮/着色） | `pickBuilding` / `highlightBuilding` / `tintBuilding` / `untintBuilding` |
| 7 | 导航（飞行 + 路径） | `flyTo` / `resetView` / `getViewState` / `drawPath` / `clearPath` |

## 二、三条拆分原则

1. **纯逻辑 vs 副作用分离**：能算的（bbox / 矩阵 / 分类 / 坐标转换）抽成**纯函数**（不碰 scene，可单测）；只有「往 scene 塞东西」的才叫 render。
2. **build 与 render 分离**：`buildXxx` 算数据，`renderXxx` 塞场景，两步分开。
3. **单向依赖**：renderer / manager **不认识 Engine**，只认「参数 + 上下文」；只有 Engine 认识它们。除入口和 bridge 命令层外，谁都不准 `import Engine`。

## 三、目标目录结构

```
src/engine/
  engine.ts                 ← 薄门面（装配 + 渲染循环 + 公开 API 委托）
  Type.ts / geo.ts / buildingStyle.ts / dataClean.ts /
  roadData.ts / waterData.ts / treeData.ts / bloomRenderer.ts   ← 不动
  renderers/
    buildingRenderer.ts     ← 楼栋渲染（最大头，~110 行）
    roadRenderer.ts         ← 路（~15 行）
    waterRenderer.ts        ← 水面（~15 行）
    treeRenderer.ts         ← 树（~20 行）
  interaction/
    picker.ts               ← 拾取
    highlightManager.ts     ← 高亮/着色覆盖层
  navigation/
    cameraController.ts     ← 相机飞行
    pathRenderer.ts         ← 路径
```

## 四、模块职责明细

| 新模块 | 搬走的方法/字段 | 依赖（参数，不 import Engine） |
|---|---|---|
| `renderers/buildingRenderer.ts` | `splitBuildings` `buildChunks` `buildBuildingGeometry` `renderCampus` `renderOutsideChunks` | `center` + `scene` + `getMaterial` + `BuildingIndex` |
| `renderers/roadRenderer.ts` | 路那段循环 | `roads` + `center` + `scene` |
| `renderers/waterRenderer.ts` | 水面那段 | `waters` + `center` + `scene` |
| `renderers/treeRenderer.ts` | 树那段 | `trees` + `center` + `scene` |
| `interaction/picker.ts` | `pickBuilding` | 射线 + `BuildingIndex.aabbArr` |
| `interaction/highlightManager.ts` | `highlightBuilding` `tintBuilding` `untintBuilding` + `selectLayer/startLayer/endLayer/fadingMat/fadeTarget/fadeSpeed` | `scene` + `getMaterial` + `buildBuildingGeometry` |
| `navigation/cameraController.ts` | `flyTo` `resetView` `getViewState` + `flyState/isFly` | `camera` + `controls` |
| `navigation/pathRenderer.ts` | `drawPath` `clearPath` + `pathLine` | `scene` + `center` |

**关键**：纯函数（`splitBuildings` / `buildChunks` / `buildBuildingGeometry`）签名里**没有 scene**，只吃数据 + `center`，天然可单测；只有 `render*` 才碰 scene。

## 五、共享状态：BuildingIndex

`aabbArr` / `buildingsMap` / `chunksMap` 是「楼栋渲染写、拾取/反查读」的共享索引。抽成一个小对象，由 Engine 持有、在读写方之间传引用：

```ts
type BuildingIndex = {
  aabbArr:      { building: Building; aabb: THREE.Box3 }[]
  buildingsMap: Map<string, Building>
  chunksMap:    Map<string, ChunkEntry[]>
}
```

- `buildingRenderer.renderCampus` 写 `aabbArr` / `buildingsMap`；
- `buildingRenderer.renderOutsideChunks` 写 `chunksMap`；
- `picker` 读 `aabbArr`，`findBuildingByOsmId` 读 `buildingsMap`。

这样 `picker` 依赖的是 `BuildingIndex` 而非 Engine，解耦成立。

## 六、拆完后 Engine 的形态（薄门面）

```ts
class Engine {
  // 只持有「渲染后端」和「装配状态」
  screen / camera / renderer / controls / labelRenderer / bloomRenderer
  materialMap（材质缓存，作为 getMaterial 传出去）
  allBuildingsCenter / disposed / timer / loadTime / sceneReady
  buildingIndex: BuildingIndex

  constructor()          // 装配：灯光/地面/controls/bloom + setAnimationLoop
  buildingCampus()       // 编排：load 数据 → 调各个 renderer（不亲自画任何东西）
  dispose()

  // 公开 API 全部变成「委托一行」
  pickBuilding(...)        → picker.pick(...)
  highlightBuilding(...)   → highlightManager.highlight(...)
  findBuildingByOsmId(...) → buildingIndex.buildingsMap.get(...)
  flyTo(...)               → cameraController.flyTo(...)
  drawPath(...)            → pathRenderer.draw(...)
  // ...
}
```

渲染循环里的 fade / fly / HUD 也拆：飞行进度给 `cameraController.tick(delta)`，淡入给 `highlightManager.tick()`，HUD 统计留在 loop 里。

## 七、依赖方向

```
bridge/commands ──→ engine.ts（公开 API）
                      │
        ┌─────────────┼──────────────────┐
        ▼             ▼                  ▼
   renderers/*    interaction/*      navigation/*
   （不认识 Engine，只收参数 + BuildingIndex + center + scene）
```

**规则：箭头只能朝下。** renderers / interaction / navigation 三组之间也不互相 import，只靠 Engine 传参和共享索引通信。

## 八、分步落地（每步跑起来验证，别一口气全拆）

1. **拆渲染器**（先楼栋，再路/水/树）——纯搬移，不改逻辑。验证：画面一模一样、loadTime 不变、calls 不变。
2. **拆 picker + highlight**——把 `pickBuilding` 改成「最近命中」、`highlight` 搬走。验证：点楼高亮/飞行正常。
3. **拆 cameraController + pathRenderer**。验证：飞行、起终点寻路正常。
4. **Engine 瘦成门面**——删掉搬走的字段和方法，只留委托。验证：`engine.ts` 掉到 ~150 行。

每步一个 commit，任何一步画面/行为变了就回退那一步。

## 九、验收标准

- `engine.ts` ≤ 200 行，且只剩「装配 + 编排 + 委托」；
- 所有 renderer / manager 不 `import Engine`；
- `splitBuildings` / `buildChunks` / `buildBuildingGeometry` 为纯函数，可用 vitest 直接测（不起 WebGL）；
- 拆分前后：画面、loadTime、calls、交互（点选/高亮/寻路）全部一致。

## 十、与《架构-业务逻辑解耦重构方案》的关系

本方案是**前置**：先模块化（本方案），再上 RenderPort 依赖倒置（那份文档）。模块化之后，每个 renderer 背后都容易挂一个 Port，热插拔渲染后端才落得了地。
