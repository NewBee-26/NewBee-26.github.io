# 小偷之家 · 公开网站版

一个零依赖的 Node 服务器 + 一个 3D 小镇游戏：**别人在同一时间打开同一个网址，就能在小镇里互相看见**，金币榜 / 时尚榜也是实时刷新的。

```
node server.js          # 本地起服务，打开 http://localhost:8788
bash start-public.sh    # 一键发布到公网（自动拿 https 链接，发给朋友即可）
```

## 这一版新增了什么

| 能力 | 说明 |
| --- | --- |
| 实时看见其他玩家 | 其他在线玩家的角色会以 3D 小偷形象出现在小镇里，头顶名字牌，走动、进出训练屋都会实时同步（约 5 次/秒 位置广播） |
| 出生点就能遇到人 | 大家都是从同一个出生点进镇，先在广场转转基本就能碰到 |
| 在线人数 | 小镇右上角「在线 N 人」胶囊，绿点表示实时连接正常；点开可看在线名单和各自所在场景 |
| 实时排行榜 | 原有金币榜 / 时尚榜保持实时（SSE 推送），并在底部显示当前在小镇里的学员数 |
| 离线兜底 | 断网或没开服务器时自动退回单机模式，玩法不受影响 |

技术实现：`POST /api/world/update` 上报自己的位置与形象，`GET /api/world/stream`（SSE）广播全场快照；客户端在 `js/world.js` 里只同步 20 个最近的玩家，名字牌超过 46 米自动隐藏，保证低配机器也不掉帧。

## 上线方式

### 方式一：一条命令拿公网链接（最快）

```bash
bash start-public.sh
```

它会做两件事：起游戏服务器 + 用 cloudflared 快速隧道拿一个 `https://xxx.trycloudflare.com` 地址。首次运行会自动下载 cloudflared（约 20MB）。

- 优点：不用注册任何账号，几十秒就能拿到链接发给朋友。
- 注意：**这个链接在你关掉终端 / 合上电脑后就失效**，而且每次重启地址会变。适合发给朋友临时一起玩。

### 方式二：部署到托管平台（地址固定、长期在线）

项目自带 `Dockerfile`，任何支持容器的平台都能直接跑（Render、Railway、Fly.io、Koyeb、阿里云/腾讯云轻量服务器、自己的 VPS……）。

通用步骤：
1. 把整个文件夹上传到平台（或推到一个 Git 仓库后连接仓库）。
2. 平台会读 `Dockerfile` 构建；没有 Dockerfile 机制的平台就用 `npm start`（`package.json` 里已配好）。
3. 端口用平台注入的 `PORT` 环境变量即可（服务器默认读 `PORT`）。
4. **把 `/app/data` 目录挂成持久磁盘**，否则每次重新部署排行榜数据会被重置。
5. 拿到平台给的域名，就是所有人共用的固定网站地址。

Nginx 反代要点（自建 VPS 时）：
```nginx
location / {
  proxy_pass http://127.0.0.1:8788;
  proxy_http_version 1.1;
  proxy_set_header Connection '';
  proxy_buffering off;          # 关键：关掉缓冲，SSE 才能实时
  proxy_read_timeout 24h;
}
```

### 方式三：局域网一起玩（同一 Wi-Fi）

```bash
PORT=8788 node server.js
# 然后让同学访问 http://你的局域网IP:8788
```

## 数据与隐私

- 只有「玩家名字、四件套形象（性别/发型/发色/服装）、金币、时尚值、徽章数、当前坐标」会上传，没有账号、没有手机号、没有设备信息。
- 排行榜数据存在 `data/leaderboard.json`；在线状态只存在内存里，人一走就消失。
- 名字会做长度与字符过滤，接口有频率限制（上报 10 秒 150 次、榜单 1 分钟 120 次）。

## 文件结构

```
index.html          页面与全部 HUD
css/style.css       样式
js/app.js           主流程、场景切换、HUD、排行榜/在线面板
js/world.js         ★ 联机：上报位置 + 渲染其他玩家 + 在线名单
js/leaderboard.js   实时排行榜客户端（SSE）
js/town.js          3D 小镇（已额外导出 scene3d / groundY / exploreNow 供联机用）
js/avatar.js        角色建模
server.js           ★ 静态托管 + 排行榜 API + 在线同步 API
start-public.sh     一键公网发布
Dockerfile          容器化部署
data/               排行榜存档
audio/              各场景 BGM
```
