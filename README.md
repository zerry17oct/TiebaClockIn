# 贴吧一键签到工具

一个基于 Vite、React 和 Ant Design 的本地网页工具，用于预览已关注的百度贴吧，并批量完成签到。

## 功能特性

- 通过百度贴吧官方登录页完成账号登录，本项目页面不采集账号密码
- 使用本地 Vite 代理请求贴吧接口，避免前端直接跨域访问
- 自动读取“我的关注贴吧”列表并展示贴吧名称、经验值和等级
- 支持拉取多页关注贴吧并按贴吧标识去重
- 一键顺序签到所有关注贴吧，带重试、请求间隔和进度提示
- 签到完成后汇总展示成功、已签到和失败数量

## 技术栈

- React 19
- Vite 7
- Ant Design 6
- ahooks
- ESLint

## 项目结构

```text
.
├── src
│   ├── App.jsx                 # 简单前端路由入口
│   ├── main.jsx                # React 挂载入口
│   ├── components
│   │   └── PageNavigate.jsx    # 首页跳转按钮
│   ├── function
│   │   ├── auth.js             # 贴吧登录态检测
│   │   └── navigate.js         # history 路由跳转工具
│   └── page
│       ├── HomePage.jsx        # 首页
│       ├── LoginPage.jsx       # 贴吧官方登录引导
│       └── TiebaPage.jsx       # 贴吧列表预览与一键签到
├── vite.config.js              # Vite 配置与贴吧接口代理
├── .env.example                # 环境变量示例
└── package.json
```

## 快速开始

### 1. 安装依赖

```bash
pnpm install
```

### 2. 配置贴吧 Cookie

复制环境变量示例文件：

```bash
cp .env.example .env.local
```

然后在 `.env.local` 中填写你的贴吧登录 Cookie：

```env
TIEBA_COOKIE="BIDUPSID=...; BDUSS=...; STOKEN=..."
```

`TIEBA_COOKIE` 会由 Vite 开发服务器代理注入到请求头中，不会写入前端页面代码。请不要提交 `.env.local` 或真实 Cookie。

### 3. 启动开发服务

```bash
pnpm dev
```

启动后访问终端输出的本地地址，通常是：

```text
http://localhost:5173
```

## 使用流程

1. 打开首页，进入“贴吧一键签到”。
2. 如果未检测到登录态，会跳转到登录引导页。
3. 点击“前往贴吧官方登录”，在百度贴吧官方页面完成登录。
4. 回到本项目页面，点击“我已登录，进入签到”。
5. 在贴吧列表页确认关注贴吧信息，点击“一键签到”。
6. 等待进度完成，查看签到结果汇总。

## 可用脚本

```bash
pnpm dev
```

启动本地开发服务。

```bash
pnpm build
```

构建生产版本。

```bash
pnpm preview
```

预览生产构建结果。

```bash
pnpm lint
```

运行 ESLint 检查。

## 注意事项

- 本项目适合本地自用，请妥善保管贴吧 Cookie。
- 一键签到采用顺序请求，并在请求之间加入短暂延迟，以降低触发风控的概率。
- 如果页面提示未解析到贴吧列表，通常是 Cookie 失效、登录态过期或贴吧页面结构发生变化。
- 百度贴吧接口和页面结构可能变化，如功能异常需要检查 `src/page/TiebaPage.jsx` 中的解析逻辑。
