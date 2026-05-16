# Next 迁移说明

项目已经完成从静态原型到 Next.js App Router 的主链路迁移。

## 当前状态

- 默认入口已切换到 Next
- `/` 自动跳转到 `/login`
- `/login` 和 `/practice` 由 `src/app` 提供
- 练习逻辑已拆分到 `src/components/practice`
- 浏览器本地数据统一归并到 `english-daily-store`

## 迁移后的主要页面

- `src/app/login/page.js`
- `src/app/practice/page.js`

## 迁移后的数据结构

词库与练习数据现在放在：

- `data/vocabulary/collections/*.json`
- `data/vocabulary/schema.json`
- `data/practice/listening-exercises.json`

账号与进度说明放在：

- `data/account-data/README.md`

## 启动路径

- 开发启动：`npm run dev`
- 本地打开：`scripts/dev/open-login.cmd`
- 生产构建：`npm run build`
- 数据校验：`npm run validate:data`
- 冒烟检查：`npm run smoke`

## 已移除内容

旧静态页面、旧本地静态 server，以及基于 `window.*` 注入的旧词库脚本不再属于当前项目主结构。
