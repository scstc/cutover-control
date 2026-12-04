# 信创迁移作战台 · Cutover Control

React + TypeScript + Vite, with the CountUp source component from [React Bits](https://reactbits.dev/). GitHub Pages hosts the frontend; a separate password-protected D1 service persists completion timestamps. No GitHub Token required in the browser.

## 使用

- 时间轴：10 个关键节点，2026-12-04 18:00 至 2026-12-05 15:00（北京时间）。数据校验 12 月 5 日 08:30–09:30。
- 数据库验收：13 个库各有迁移验收与数据一致性验收，分别确认并记录操作人/实际时间。先确认全量迁移，再运行现场 `01-database-check` 的 `db_check.py check` 命令；退出码 0 且报告审阅通过后确认脚本验收。网页不上传报告、不自动读取客户数据库；脚本核对结构和精确行数，不等同于逐行内容对比。
- 登录时填写操作人姓名及统一密码；每个人看到同样的共享进度。只保存任务 ID、首次确认完成时间及自报操作人姓名；无附件上传、无备注、无 GitHub 授权表单。
- 密码仅由后端运行时秘密保存，不写入此公开仓库。登录会话 24 小时有效，退出清除会话。

## 本地开发

```bash
npm ci
npm run dev
npm run build
```

每次代码变更通过 GitHub Actions 构建和部署。页面以共享状态服务的记录为准。
