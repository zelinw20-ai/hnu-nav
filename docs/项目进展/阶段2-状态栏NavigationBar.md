# 阶段2 状态栏 NavigationBar（收尾项）

> 目标：顶部加一条导航状态栏，实时显示"绿点起点 → 红点终点"，带重置按钮。纯展示 + 转发事件，不碰计算。
> 前提：阶段2 寻路链路已通（`startBuilding`/`endBuilding` ref、路径渲染、`reset()` 都在 CanvasView 里）。

## 一、现状

- CanvasView 已有 `startBuilding` / `endBuilding` 两个 ref（`Building | null`），状态都在视图层。
- 现在没有任何 UI 显示当前起终点，只能靠楼体绿/红着色判断。
- SearchBar 顶部居中（`left:50% translateX(-50%)`，宽 300px），状态栏要并排、不打架。

## 二、组件接口 `src/ui/NavigationBar.vue`

纯展示组件：

```
props:
  startName: string   // 起点楼名，空 = 未选
  endName:   string   // 终点楼名，空 = 未选
emits:
  reset               // 点「重置」按钮
```

三阶段文案（根据 props 判断）：

| 阶段 | 显示 |
|---|---|
| startName 空、endName 空 | `● 请选择起点`（绿点） |
| startName 有、endName 空 | `● {startName} → ● 请选择终点` |
| 都有 | `● {startName} → ● {endName}` |

## 三、视觉：彩色圆点（不用 emoji）

用 CSS 圆点代替 emoji，颜色对齐楼体着色的常量（`domain.ts` 的 `START_COLOR`/`END_COLOR`）：

- 起点绿 `#4caf50`（`0x4caf50`）
- 终点红 `#f44336`（`0xf44336`）

理由：emoji 跨平台渲染不一致；CSS 圆点颜色能精确对齐楼体绿/红，视觉统一。

## 四、布局 + 玻璃样式

- 位置：顶部居左 `top: 25px; left: 24px`（SearchBar 顶部居中，两者错开）。
- 玻璃：浅玻璃配方，但**小控件用小 blur**（设计规范第五节：小控件 6~12px，省性能）：

```css
.nav-bar {
  position: absolute;
  top: 25px;
  left: 24px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 16px;
  background: rgba(255, 255, 255, 0.35);
  backdrop-filter: blur(10px) saturate(180%);
  -webkit-backdrop-filter: blur(10px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: 16px;          /* 卡片圆角 16px（不是弹窗 20px） */
  box-shadow: 0 8px 32px rgba(20, 40, 60, 0.15);
  color: #16242F;
  font-size: 14px;
}
.dot-start { width: 10px; height: 10px; border-radius: 50%; background: #4caf50; }
.dot-end   { width: 10px; height: 10px; border-radius: 50%; background: #f44336; }
```

要点：
- `backdrop-filter` 用 10px（不是弹窗 24px），小控件省性能（每帧实时 blur，见 `设计规范-玻璃拟态.md` 第五节）。
- 圆点 10px 实心圆，绿/红对应起终点楼体颜色。

## 五、重置按钮

- 放在状态栏右侧，浅玻璃小胶囊或 el-button 玻璃化。
- **没选楼时禁用**：`disabled` = `startName==='' && endName===''`。
- 点了 emit `reset`。

## 六、CanvasView 接入

1. `import NavigationBar from './NavigationBar.vue'`，放在 `<SearchBar>` 旁边（canvas-wrapper 内）。
2. 传 props：

   ```html
   <NavigationBar
     :start-name="startBuilding?.name ?? ''"
     :end-name="endBuilding?.name ?? ''"
     @reset="reset"
   />
   ```

3. `@reset` 调 `reset()`（**不是 `resetView()`**）。

⚠️ **最容易踩的坑**：CanvasView 里有两个重置函数，别接错：

- `reset()` —— **导航重置**：清 `startBuilding`/`endBuilding` ref + `ClearNavigationCommand` 清楼体颜色和路径。**状态栏要的是这个。**
- `resetView()` —— 相机回位。别接这个。

## 七、边界

- **楼名空兜底**：有 8 栋占位楼 name 可能为空，`startBuilding?.name ?? ''` 之后若仍空、文案就显示空。可再兜底 `?? '未命名'`。
- **重置语义**：状态栏重置 = 清起终点 + 清路径 + 楼体颜色还原，跟弹窗里"重置"按钮行为一致（都走 `reset()`）。
- **与 SearchBar 不重叠**：状态栏居左、SearchBar 居中。窄屏（<700px）两者可能撞，可缩短文案或加响应式。

## 八、文件清单

| 文件 | 改动 |
|---|---|
| `src/ui/NavigationBar.vue` | 新增：状态栏 + 绿/红圆点 + 重置按钮 |
| `src/ui/CanvasView.vue` | import + 放 SearchBar 旁 + 传 props + 监听 `@reset="reset"` |

## 九、验收标准

- 没选楼：状态栏显示绿点"请选择起点"，重置按钮禁用。
- 选完起点：显示"绿点 {起点名} → 红点 请选择终点"。
- 选完终点：显示"绿点 {起点名} → 红点 {终点名}"。
- 点重置：起终点标记消失、路径清空、状态栏回到"请选择起点"。
- 状态栏玻璃样式跟 SearchBar/弹窗统一（同配方、同圆角体系）。
