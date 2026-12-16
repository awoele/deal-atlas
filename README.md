# Deal Atlas — Black Friday, clearly.

黑五优惠集合与追踪 · 本地工程快照 / Black Friday catalog and tracking · local source snapshot

本仓库保留 2026-11-16 的中英双语版（`2026-11-16-9c7db0ce06f8`），含 453 条优惠、316 张去重封面和数据库迁移文件。价格和可用性均为历史记录，不是实时数据；不包含后续 467 条版的更新。封面版权归各来源方，来源见 `server/data/covers.json`。未附个人收藏、数据库内容或服务密钥。

This bilingual snapshot is dated 2026-11-16 and includes 453 historical offers, 316 distinct cover images and database migrations. It excludes the later 467-offer revision. Images belong to their respective owners; see `server/data/covers.json` for sources. No personal workspace, database contents or service credentials are included.

## 本地运行 / Local setup

使用 pnpm 10.18.0，执行 `pnpm install --frozen-lockfile` 和 `pnpm dev`，访问 `/zh` 或 `/en`。持久化集成测试需要独立测试数据库，勿连接生产库。`pnpm i18n:check` 校验双语条目。

Use pnpm 10.18.0, run `pnpm install --frozen-lockfile` and `pnpm dev`, then open `/zh` or `/en`. The persistence suite requires a dedicated test database, not production. Run `pnpm i18n:check` to verify paired translations.

## 原项目说明 / Original project notes

React / Express / tRPC / Drizzle starter, adapted from the Sandbox web-db-user template.

- `pnpm dev`: development server; honors `PORT` (default 3000).
- `pnpm build` / `pnpm start`: build and serve `dist/index.js` and `dist/public/`.
- `pnpm db:migrate`: apply checked-in migrations. `pnpm db:push`: generate and apply new schema changes.
- `pnpm check` / `pnpm test`: types and application tests.

Start with the Webdev skill's default-template guide. Platform login, storage, payments and service contracts live in its shared references; read the relevant capability before extending its helper.

`server/_core/publicConfig.ts` exposes only named public runtime values. Private keys stay server-side. The platform serves managed `/manus-storage/` assets; the application does not register a second proxy.

Platform configuration is readable and editable through `webdev.config`. Default settings are initial values, not enforced constraints. The agent may modify the files, commands and configuration or follow the flexible guide for another stack.
