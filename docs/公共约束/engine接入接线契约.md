# engine 接入接线契约

> 前置：`engine模块化拆分方案.md`（先拆模块，再按本文接入）。
> 本文是「模块搬完 → engine 瘦成薄门面」的接线指南：字段留/增/删、构造器、buildingCampus、渲染循环、公开 API 委托，全部列成伪代码。
>
> 伪代码里类名用 PascalCase（`BuildingRenderer`），对应当前代码的小写类名（`buildingRenderer`），接的时候名字对上即可，建议顺手把类名改规范。

## 一、字段：留 / 增 / 删

**保留**（仍是 engine 自己的状态）：
```
el, screen, camera, renderer, labelRenderer, ground, controls
dirLight, ambLight, bloomRenderer, disposed, materialMap
timer, frameCount, fpsWindowStart, loadTime, sceneReady, firstFrameMarked
allBuildingsCenter
```

**新增**（模块实例 + 共享索引）：
```
buildingIndex: BuildingIndex          // { aabbArr:[], buildingsMap:new Map(), chunksMap:new Map() }
buildingRenderer: BuildingRenderer
roadRenderer: RoadRenderer
waterRenderer: WaterRenderer
treeRenderer: TreeRenderer
picker: Picker
highlightManager: HighlightManager
cameraController: CameraController
pathRenderer: PathRenderer
```

**删除**（被模块收走）：
```
labels, buildingsMesh, selectLayer, startLayer, endLayer
fadingMat, fadeTarget, fadeSpeed, flyState, isFly, pathLine
aabbArr, buildingsMap, chunksMap          // 合并成 buildingIndex 一个对象
```
> `buildingsMesh` 在当前 engine.ts 里只声明未使用（已死），确认后删。

## 二、构造器改动

```ts
constructor(el: HTMLDivElement, private onFrame?: (stats: FrameStats) => void) {
    // ……相机/渲染器/bloom/地面/controls/灯光/autoReset 这一段原样保留，不动……

    // ↓↓↓ 新增：构造不依赖数据的模块
    this.buildingIndex = { aabbArr: [], buildingsMap: new Map(), chunksMap: new Map() }

    this.buildingRenderer = new BuildingRenderer(
        this.buildingIndex,
        this.allBuildingsCenter,
        (b) => this.getMaterial(b),        // 箭头包一层，免 bind
        this.screen,
    )

    this.picker = new Picker(
        this.buildingIndex,
        this.renderer,
        this.camera,
    )

    this.highlightManager = new HighlightManager(
        this.screen,
        (b) => this.getMaterial(b),
        (b) => this.buildingRenderer.buildBuildingGeometry(b),  // 跨模块：几何在 buildingRenderer
        this.bloomRenderer,
    )

    this.cameraController = new CameraController(this.camera, this.controls)

    this.pathRenderer = new PathRenderer(this.screen, this.allBuildingsCenter, this.el)

    // setAnimationLoop —— 见第四节，换成新版
    // resize 监听 / appendChild / buildingCampus() —— 原样保留
}
```

**两个易错点**（三个雷的落点）：
1. `getMaterial` 用箭头 `(b) => this.getMaterial(b)`，别直接传 `this.getMaterial`（`this` 会丢）。
2. `buildBuildingGeometry` 同理：`(b) => this.buildingRenderer.buildBuildingGeometry(b)`，靠 `this.buildingRenderer` 调才对。

## 三、buildingCampus 改动

```ts
async buildingCampus() {
    performance.mark('startLoad')
    const buildings = await loadBuildings()
    performance.mark('endLoadBuildings')
    const roads    = await loadRoads()
    const waters   = await loadWater()
    const trees    = await loadTrees()
    if (this.disposed) return

    // ❌ 删掉这行：它把 allBuildingsCenter 换成新对象，
    //    会让构造器里已持有旧引用的 buildingRenderer/pathRenderer 拿到过期 center
    // this.allBuildingsCenter = { lon: 110.320480, lat: 20.054509 }

    performance.mark('startRenderBuildings')
    const { campus, outside } = this.buildingRenderer.splitBuildings(buildings)
    this.buildingRenderer.renderCampus(campus)
    this.buildingRenderer.buildChunks(outside)
    this.buildingRenderer.renderOutsideChunks(this.buildingIndex.chunksMap)
    performance.mark('endRenderBuildings')

    // 路/水/树：数据此刻才加载完，所以在 buildingCampus 里 new
    this.roadRenderer   = new RoadRenderer(roads, this.screen, this.allBuildingsCenter, this.el)
    this.roadRenderer.roadsRender()

    this.waterRenderer  = new WaterRenderer(this.screen, this.allBuildingsCenter, waters)
    this.waterRenderer.waterRender()

    this.treeRenderer   = new TreeRenderer(trees, this.allBuildingsCenter, this.screen)
    this.treeRenderer.treeRender()

    performance.mark('endLoad')
    this.sceneReady = true
}
```

> `renderOutsideChunks` 收的是 `chunksMap` 参数，传 `this.buildingIndex.chunksMap`，不是 `this.chunksMap`（字段已删）。

## 四、渲染循环改动

```ts
this.renderer.setAnimationLoop(() => {
    this.renderer.info.reset()          // 留
    this.timer.update()                 // 留
    this.controls.update()              // 留
    const delta = this.timer.getDelta() // 留

    // ↓↓↓ 新增：三个 tick 放这里（在 bloom.render() 之前，顺带消除原版一帧延迟）
    this.cameraController.flyCycle(delta)
    this.highlightManager.highlightCycle()
    this.buildingRenderer.updateLabelOpacity(this.camera)

    this.bloomRenderer.render()                        // 留
    this.labelRenderer.render(this.screen, this.camera) // 留

    if (this.sceneReady && !this.firstFrameMarked) {   // 留（loadTime）
        performance.mark('scene-ready')
        this.loadTime = performance.measure('loadTime', 'canvas-create', 'scene-ready').duration
        this.firstFrameMarked = true
    }

    // ……HUD 统计（frameCount / fpsWindowStart / onFrame）整段保留……
})
```

**删掉的 5 段**（都搬到对应 tick）：

| 原循环里的代码 | 去向 |
|---|---|
| `if(this.isFly){controls.enabled=false}else{...}` | → `cameraController.flyCycle` 开头 |
| label LOD 那段 `for(let label of this.labels){...}` | → `buildingRenderer.updateLabelOpacity` |
| `if(this.fadingMat){...}` 淡入 | → `highlightManager.highlightCycle` |
| `if(this.flyState){...}` 飞行推进 | → `cameraController.flyCycle` |

> `controls.update()` 保留在循环里；`flyCycle` 内部不要再调 `controls.update()`，否则每帧更新两次。

## 五、buildingRenderer 要补的方法

标签 LOD 现在循环里读 `this.labels`，但 labels 已搬进 buildingRenderer。加：

```ts
updateLabelOpacity(camera: THREE.Camera) {
    for (const label of this.labels) {
        const dist = camera.position.distanceTo(label.position)
        if (dist < label.userData.minDist) {
            label.element.style.opacity = '1'
        } else if (dist > label.userData.maxDist) {
            label.element.style.opacity = '0'
        } else {
            label.element.style.opacity = String(
                1 - (dist - label.userData.minDist) / (label.userData.maxDist - label.userData.minDist)
            )
        }
    }
}
```

## 六、公开 API 委托表

| engine 方法 | 改成一行 |
|---|---|
| `pickBuilding(x,y)` | `return this.picker.pickBuilding(x, y)` |
| `highlightBuilding(b)` | `this.highlightManager.highlightBuilding(b)` |
| `tintBuilding(b,c)` | `this.highlightManager.tintBuilding(b, c)` |
| `untintBuilding()` | `this.highlightManager.untintBuilding()` |
| `findBuildingByOsmId(id)` | `return this.buildingIndex.buildingsMap.get(id) ?? null` |
| `flyTo(p,t)` | `this.cameraController.flyTo(p, t)` |
| `resetView()` | `this.cameraController.resetView()` |
| `getViewState()` | `return this.cameraController.getViewState()` |
| `getCampusCenter()` | `return this.allBuildingsCenter`（留，或删掉让调用方直接拿 center） |
| `drawPath(path)` | `this.pathRenderer.drawPath(path)` |
| `clearPath()` | `this.pathRenderer.clearPath()` |

**整段删掉的方法**（搬走且不再有调用方）：
```
buildBuildingGeometry, splitBuildings, buildChunks, renderOutsideChunks, renderCampus
easeInOutCubic
highlightBuilding/tintBuilding/untintBuilding 旧实现
flyTo/resetView/getViewState 旧实现
drawPath/clearPath 旧实现
pickBuilding 旧实现
```

**保留在 engine 的**：`getMaterial`（materialMap 是 engine 的，传出去用）、`resizeHandle`、`buildingCampus`、`dispose`。

## 七、接线顺序（每步 commit + 验证）

1. **先接 buildingRenderer + buildingIndex**：构造器 new buildingRenderer、buildingCampus 换楼栋段、`findBuildingByOsmId` 改委托。验证：楼栋正常、loadTime~400ms。
2. **接 road/water/tree**：buildingCampus 加三个 `new` + 三个 render 调用。验证：路/水/树齐全。
3. **接 picker + highlightManager**：委托四个方法。验证：点楼高亮/起终点着色。
4. **接 cameraController + pathRenderer**：委托飞行/寻路方法，循环换成 `flyCycle(delta)`。验证：飞行、寻路。
5. **删死代码瘦身**：删掉搬走的字段/方法，确认 `engine.ts ≤ 200 行`、所有 renderer/manager 不 `import Engine`。

第 5 步删完才真正「薄门面」，前 4 步可以新旧并存慢慢切，哪步画面变了就回退那一步。
