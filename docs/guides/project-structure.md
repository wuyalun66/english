# 项目结构

## 主应用区

Next.js 主运行入口：

- `src/app/page.js`
- `src/app/login/page.js`
- `src/app/practice/page.js`

## 组件区

- `src/components/login/`
- `src/components/practice/`

## 共享逻辑区

- `src/lib/auth-storage.js`
- `src/lib/practice-data.js`
- `src/lib/vocabulary.server.js`

## 数据区

- `data/account-data/`
- `data/practice/`
- `data/vocabulary/collections/`
- `data/vocabulary/schema.json`

## 脚本区

- `scripts/dev/`
- `scripts/build/`
- `scripts/verify/`

## 文档区

- `docs/guides/`

## 已清理的旧路径

静态原型、旧本地 server 和旧词库脚本产物不再属于当前运行链路。
