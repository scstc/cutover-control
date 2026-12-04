# 信创迁移作战台 · Cutover Control

React + TypeScript + Vite, with the CountUp source component from [React Bits](https://reactbits.dev/). GitHub Pages hosts the frontend; the public repository is the shared store (`data/state.json`, `evidence/`). No third-party database or Redis required.

## 使用

- 时间轴：10 个关键节点，2026-12-04 18:00 至 2026-12-05 15:00（北京时间）。数据校验 12 月 5 日 08:30–09:30。
- 数据库验收：13 个库独立记录。记录完成时必须至少含一个证据附件。
- 证据归档：图片、PDF、日志和报告，每个不超过 8 MB，单次最多 8 个。
- 浏览无需身份验证；写入需要**仅授权本仓库**且具备 Contents read/write 权限的 GitHub fine-grained personal access token。令牌留在网页运行内存，不嵌入代码、不存储在浏览器持久化空间。更新任务前核对远端版本，避免静默覆盖他人更新。
- 此仓库公开，任务记录和附件也公开。只上传已脱敏证据，禁止客户数据、内部网络地址、密码、令牌及未脱敏截图。Git 历史会保留旧版本，不适合存放敏感证据。

## 本地开发

```bash
npm ci
npm run dev
npm run build
```

每次代码变更通过 GitHub Actions 构建和部署；仅修改 `data/`、`evidence/` 不触发重新构建，页面以 GitHub 上的共享记录为准。
