# English Daily

English Daily 目前以 Next.js App Router 作为唯一运行主路径。

## 访问入口

- 根路由：`http://127.0.0.1:3000/`
- 登录页：`http://127.0.0.1:3000/login`
- 练习页：`http://127.0.0.1:3000/practice`

根路由会自动跳转到 `/login`。

## 主要功能

- 登录与本地账号记录
- 单词练习
- 听力练习
- 单词本管理与复习
- 快捷键配置
- 计时器
- 按词库分别记录学习进度
- 统一本地存储 `english-daily-store`

## 运行方式

1. 执行 `npm install`
2. 执行 `npm run dev`，或运行 [start-local.cmd](E:\work\english\scripts\dev\start-local.cmd)
3. 打开 `http://127.0.0.1:3000/`

## 常用命令

- `npm run dev`
- `npm run build`
- `npm run build:direct`
- `npm run start`
- `npm run lint`
- `npm run validate:data`
- `npm run smoke`

## 数据目录

- 词库集合：`data/vocabulary/collections/*.json`
- 听力练习：`data/practice/listening-exercises.json`
- 词库 Schema：`data/vocabulary/schema.json`
- 账号数据说明：`data/account-data/README.md`

## 目录概览

```text
src/
  app/
  components/
  lib/

data/
  account-data/
  practice/
  vocabulary/
    collections/
    schema.json

scripts/
  build/
  dev/
  verify/

docs/
  guides/
```
