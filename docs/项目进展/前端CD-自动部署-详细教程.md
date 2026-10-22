# 前端 CD（自动部署）详细教程

> **定位**：把「手动 scp 前端 dist」升级成「git push → 自动构建 → 自动部署到服务器」。
> 适用读者：第一次配 CI/CD 的自己。本文是**照着做**的操作手册，命令以实际环境为准。
> 前置文档：《预上线部署-完整流程.md》（本教程假设服务器、nginx、前端 dist 目录已经就位）。

---

## 零、先理解：CD 到底在做什么

```
你本地 git push
     │
     ▼
GitHub 监听 feature/build-3d 分支的 push
     │
     ▼
在 GitHub 的「干净 Ubuntu 容器」里执行：
     1. 拉代码（checkout）
     2. 装 Node 22
     3. npm ci（装依赖）
     4. npm run build（构建出 dist/）
     │
     ▼
用一把 SSH 密钥登录你的服务器，把 dist/ 推到 /opt/hnu-frontend/dist/
     │
     ▼
nginx 继续吐这个目录的文件 → 用户刷新即见新版本
```

**核心思想**：构建在 GitHub 的容器里做，服务器只负责「接收产物」。跟本地 `npm run build` + 手动 `scp` 是一回事，只是交给了 GitHub 自动执行。

---

## 一、前置检查清单（开始前逐条确认）

| # | 检查项 | 怎么确认 | 不满足怎么办 |
|---|---|---|---|
| 1 | 服务器已能手动部署 | 线上页面能打开 | 先回《预上线部署-完整流程.md》 |
| 2 | 前端 `dist/` 目录已存在 | `ls /opt/hnu-frontend/dist/` | `mkdir -p /opt/hnu-frontend/dist` |
| 3 | nginx root 指向该目录 | 页面正常 | 看 `/etc/nginx/conf.d/hnu.conf` |
| 4 | 代码在 GitHub 上 | `git remote -v` 有 github | 先 `git push` 一次 |
| 5 | `package-lock.json` 已提交 | `git ls-files | grep package-lock` | 有输出即可 |
| 6 | **env 问题已清理**（见下） | `request.ts` 是 `/api`、无 `.env.production` | 见 Step 0 |

### 关于 env（务必先看）

之前 `request.ts` 改成 `import.meta.env.VITE_API_URL || '/api'`，而 `.env.production` 里写的是 `VITE_API_BASE` —— **变量名对不上，这个文件是废文件**。你现在能跑通，是因为 fallback 到了 `/api`、靠 nginx 反代。

**CD 场景下这个坑会现形**：CD 在 GitHub 的干净容器里构建，你本地那个 `.env.production` 不会传上去、也不会被读。所以：

- **方案 A（推荐）**：`request.ts` 用 `baseURL: '/api'`，删掉 `.env.production`。走 nginx 同源反代，零配置。
- 方案 B：统一变量名 + 提交 `.env.production`。但硬编码 IP，以后换域名/上 Vercel 会踩 CORS。

**本教程默认方案 A。**

---

## 二、Step 0：修 env + 提交 push（CD 的前提）

CD 靠 `git push` 触发，所以得先把当前改动提交并推上去。

```bash
# 1. 改 request.ts：把 baseURL 改回
#    baseURL: '/api'
# 2. 删掉废文件
rm .env.production

# 3. 提交并推送
git add .
git commit -m "chore: 前端 API 地址走 nginx 反代，清理 env 配置"
git push
```

---

## 三、Step 1：生成「部署专用」SSH 密钥

> 为什么不用你自己的主密钥？—— 专用密钥权限最小、坏了能单独吊销，不会影响你自己登录服务器。

**在服务器上**执行（`ssh root@106.14.198.101`）：

```bash
# 生成 ed25519 密钥，空密码（自动化必须无密码），文件名叫 deploy_key
ssh-keygen -t ed25519 -C "github-actions-deploy" -f ~/.ssh/deploy_key -N ""
```

会生成两个文件：
- `~/.ssh/deploy_key`      → **私钥**（给 GitHub，保密）
- `~/.ssh/deploy_key.pub`  → **公钥**（留在服务器）

**把公钥写进授权列表**（持私钥者才能登录）：

```bash
cat ~/.ssh/deploy_key.pub >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
```

**打印私钥全文**（待会要粘进 GitHub）：

```bash
cat ~/.ssh/deploy_key
```

> 复制**完整内容**，从 `-----BEGIN OPENSSH PRIVATE KEY-----` 到 `-----END ...-----`，一个字都别漏、别加空格。

**验证密钥已就位**：

```bash
ls -la ~/.ssh/
# 应该看到 deploy_key、deploy_key.pub、authorized_keys 三个文件
```

---

## 四、Step 2：往 GitHub 存 3 个 Secrets

路径：GitHub 仓库 → **Settings → Secrets and variables → Actions → New repository secret**

依次存这 3 个：

| 名字 | 值 | 说明 |
|---|---|---|
| `SSH_PRIVATE_KEY` | 私钥**全文** | 部署时登录服务器的凭证 |
| `SERVER_HOST` | `106.14.198.101` | 服务器 IP |
| `SERVER_USER` | `root` | 登录用户 |

### ⚠️ 最常踩的坑（务必看）

私钥粘进 Secrets 后，**换行符极容易乱**。如果部署时报错：

```
Load key "...": invalid format
```

或

```
ssh: no key found / Permission denied (publickey)
```

九成是这里的私钥被折行、丢换行了。解法：**删掉这个 Secret，重新粘贴**，确保：

- 开头是独立的 `-----BEGIN OPENSSH PRIVATE KEY-----`
- 结尾是独立的 `-----END OPENSSH PRIVATE KEY-----`
- 中间每一行都是完整的一行，没有被硬折行

---

## 五、Step 3：写 workflow 文件

新建 `.github/workflows/deploy.yml`，完整内容如下（逐段注释在下面）：

```yaml
name: Deploy Frontend

on:
  push:
    branches: [ feature/build-3d ]   # ① 监听这个分支的 push
  workflow_dispatch:                 # ② 允许在 Actions 页面手动触发

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest           # ③ 跑在 GitHub 的 Ubuntu 容器里

    steps:
      - name: 检出代码
        uses: actions/checkout@v4    # ④ 把仓库代码拉到容器

      - name: 安装 Node 22
        uses: actions/setup-node@v4  # ⑤ 装 Node
        with:
          node-version: 22
          cache: npm                 #    缓存 npm 依赖，二次构建更快

      - name: 安装依赖
        run: npm ci                  # ⑥ 严格按 lockfile 装依赖

      - name: 构建
        run: npm run build           # ⑦ 产出 dist/

      - name: 部署到服务器
        uses: easingthemes/ssh-deploy@v5  # ⑧ 用 rsync 推 dist
        with:
          SSH_PRIVATE_KEY: ${{ secrets.SSH_PRIVATE_KEY }}
          ARGS: "-rlgoDzvc -i"
          SOURCE: "dist/"
          REMOTE_HOST: ${{ secrets.SERVER_HOST }}
          REMOTE_USER: ${{ secrets.SERVER_USER }}
          TARGET: "/opt/hnu-frontend/dist/"
```

### 逐段解释

| 标记 | 含义 | 注意点 |
|---|---|---|
| ① | 监听 `feature/build-3d` 的 push | 以后切 main 就改这里 |
| ② | `workflow_dispatch` | 加了这个，你能在 Actions 页面**手动点按钮触发**，排查时救命 |
| ③ | `ubuntu-latest` | 免费、够用 |
| ④ | checkout | 把代码拉进容器 |
| ⑤ | setup-node | `cache: npm` 让依赖跨次复用，提速明显 |
| ⑥ | `npm ci` | 容器是干净的，`ci` 严格锁版本、比 `i` 快 |
| ⑦ | `npm run build` | 产出 `dist/` |
| ⑧ | ssh-deploy | 见下方 3 个关键点 |

### ⑧ 的 3 个关键点

1. **`SOURCE: "dist/"` 末尾斜杠不能省**
   - 带斜杠 = 「dist **目录里的内容**」
   - 不带斜杠 = 「dist 这个文件夹本身」
   - 我们要的是内容直接铺进 `TARGET` 目录，所以**必须带斜杠**。

2. **`TARGET` 要和 nginx 的 root 完全一致**
   - 就是 `/opt/hnu-frontend/dist/`，错了会部署到别处、页面不更新。

3. **`ARGS` 照抄**
   - 这是 rsync 的一组常用参数（递归、保留权限、删除多余文件、校验等），新手不用深究。

---

## 六、Step 4：提交 workflow + 触发 + 验证

```bash
git add .github/workflows/deploy.yml
git commit -m "ci: 前端自动部署"
git push
```

**看它跑起来**：GitHub 仓库 → **Actions** 标签 → 找到 `Deploy Frontend`。

- 🟢 绿色 ✓ = 成功
- 🔴 红色 ✗ = 点进去，展开 `部署到服务器` 那一步看报错（对照第七节排查表）

**验证真部署成功**（别只看绿灯）：

1. 本地改一个肉眼可见的东西（比如首页某个标题文字）
2. `git add . && git commit && git push`
3. 等 Actions 绿了
4. **刷新线上页面** → 变了 = CD 通

---

## 七、故障排查表

| 报错 / 现象 | 原因 | 解决 |
|---|---|---|
| `Load key "...": invalid format` | Secrets 里私钥换行乱了 | 删掉 Secret，重新粘完整私钥 |
| `Permission denied (publickey)` | 公钥没进 authorized_keys / 用户名错 | 检查 Step 1 的 `cat ... >> authorized_keys`；确认 `SERVER_USER` 是 root |
| `Host key verification failed` | 首次连接没信任主机 | 大多 action 已处理；若出现，可在 `ARGS` 加 `-o StrictHostKeyChecking=no` |
| `npm ci` 报 lockfile 不一致 | 本地 package.json 和 lockfile 不同步 | 本地 `npm install` 重新生成 lockfile 再提交 |
| 页面没更新 | TARGET 路径不对 / nginx root 不对 | 核对 `/opt/hnu-frontend/dist/` 与 nginx root 一致 |
| 构建报 chunk 警告（>500kB） | three.js 体积大 | 正常，忽略 |
| 目标目录不存在 | 服务器没建 dist 目录 | `mkdir -p /opt/hnu-frontend/dist` |

---

## 八、部署坏了怎么回滚

CD 是自动的，**坏版本也会被自动推上去**，所以要会回滚：

1. **立刻回滚代码**：
   ```bash
   git revert <坏提交的 hash>
   git push
   ```
   push 后 CD 会自动重新部署**上一个好版本**。

2. **临时急救**（来不及等 revert）：手动把上一个 dist 覆盖回去，或 `git checkout <好版本hash> -- dist` 再传。

3. **原则**：CD 意味着「push 即上线」，所以**本地先测过再 push**；重要改动走分支/PR，别直接推主干。

---

## 九、后续可优化方向（先知道，别急着做）

| 优化 | 做什么 | 什么时候 |
|---|---|---|
| 多分支 | 改成 main 触发 + 用 PR 合入 | 项目稳定后 |
| 部署通知 | 部署成功/失败发到 Slack/钉钉 | 需要时 |
| 后端 CD | 后端也自动部署（要处理 .env 注入、pm2 重启、健康检查） | 阶段 4 和 secrets 一起 |
| 缓存优化 | 已经在用 `cache: npm` | 已做 |
| 文件瘦身 | buildings_merged.geojson 19MB → bbox 3MB | 阶段 5 前 |

---

## 附：本次用到的命令速查

```bash
# —— 服务器上 ——
ssh-keygen -t ed25519 -C "github-actions-deploy" -f ~/.ssh/deploy_key -N ""
cat ~/.ssh/deploy_key.pub >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
cat ~/.ssh/deploy_key                 # 复制全文进 GitHub Secret
mkdir -p /opt/hnu-frontend/dist

# —— 本地 ——
rm .env.production                    # 方案 A 清理
git add . && git commit -m "..." && git push

# —— GitHub 网页 ——
Settings → Secrets and variables → Actions → New repository secret
  → SSH_PRIVATE_KEY / SERVER_HOST / SERVER_USER
Actions 标签 → 看 workflow 运行结果
```
