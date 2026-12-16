# Deal Atlas 运行与数据维护

本网站按2026-11-16确认的录音第2、3项和第7项（除地区化复制）实施，覆盖欧美市场。同一网站提供中文版（/zh，默认入口）和英文版（/en），页头“中文 / EN”切换到另一语言的同一页面并保留筛选、展开状态和匿名追踪数据。开发/托管使用Manus服务；指定团队云电脑本次未在可授权列表，因此没有切换或改动其他设备。

## 中英双版（中文为修改基准）

界面文案在 shared/i18n/ui-*.json，每个稳定键同时有zh和en；目录事实的中文在 shared/i18n/catalog-copy.json，由服务端按 `?lang=` 本地化，价格、币种、年度、日期、来源、地区与品类筛选值两版完全相同（bilingual.test.ts 校验）。修改中文后运行 `pnpm i18n:sync` 按中文重生成英文、补译新目录内容并刷新基线；若英文仍准确，可用 `python3 scripts/i18n_sync.py --confirm <key>` 明确确认。`pnpm i18n:check`（含于 `pnpm test`）会拦截缺译、中文改了英文未跟和丢失数字或优惠码。旧的无前缀英文链接永久跳转到 /en 对应页面。

## 直观展示与封面

首页第一屏即搜索、状态与品类数量、紧凑列表（view=list|grid），每条可就地展开（open=<id>）查看首期／续费／资格／限制／来源、往年对照与欧美报价，不必跳转详情页；页尾有最近变化与按截止日期分组。历年与地区页顶部为全目录一览表。封面由 `pnpm covers` 从官方页面声明的 og:image/twitter:image 抓取，压缩后存入项目存储，并在 server/data/covers.json 记录来源页与时间；当前22/25条有封面，NordVPN官网自动请求连接超时，因此保留品牌标识而不使用替代图片。

## 开发与持久数据

在项目根目录执行 `pnpm dev`；生产构建 `pnpm build`，运行 `pnpm start`。使用平台注入的DATABASE_URL，不把凭据写入源码。数据库迁移由 `pnpm db:migrate` 应用；新增结构通过 `pnpm db:push` 生成受版本控制的增量迁移。不能在启动时清库或每次重建种子数据。

优惠公开主档在server/data/catalog.json；持久私人数据在atlas_items，每行同时绑定匿名密钥摘要与数据类型。浏览器密钥使用随机32字节，放localStorage；API每次校验并只读写该摘要的行。不启用公众登录，也不通过可猜测的浏览器名称隔离数据。目录跟踪记录公开版本的快照；外部商品保存目标与手动观察，无未授权抓取。

## 更新目录

先回到官方活动、定价与条款，核对年度、计划、地区、首期／续费、资格、有效期及原时区，再准备与研究输出一致的verified-brands JSON。运行 `node scripts/import-catalog.mjs <文件>`。导入器拒绝缺失证据、重复ID、旧年混入当前和无币种价格；只对真实变化生成added/changed/verification/removed留痕，不生成虚构往年走势。导入本身不代表上线，仍需完成检查、保存版本并由用户控制发布。

历史价格必须保留原页面、年度、条件和可比性说明。地区报价必须保留原币种及税费，不单凭换算排序下最低价结论。数据来源不可访问只说明待复核，不等于优惠已结束。

更新目录后依次运行导入器、`pnpm i18n:sync`（为新增或变化的条款补中文）和必要时的 `pnpm covers <brandId>`，再执行 `pnpm test`。

## 功能和自动化边界

“Check catalog”读取当前已发布主档，不推进商家人工核验时间；无变化不追加价格观察。Amazon／Shopify暂未连接授权数据，添加链接会真实持久保存，但状态明确为needs_authorization，手动观察标注user-reported。未设置任何沙盒轮询、系统cron或对任意URL的抓取。后续自动源接入必须另核权限，使用应用受支持的发布回调/调度，并确认真实运行后才改变公开能力声明。

反馈写入私有队列，不自动发邮件；当前没有联盟标记、佣金与推广位。运营者可通过数据库按kind=feedback查看待处理内容，禁止公开导出整表。

## 公开HTML与发布

公开页初始响应带目录/条件/历史/地区证据及独立title/description，未知页面为404。个人追踪页noindex且不会把私有记录写进初始HTML。发布前不猜域名或canonical；若后续设置真实PUBLIC_SITE_URL，服务端会输出相应canonical和og:url。平台管理域名、robots与sitemap。没有把Preview链接当成已发布网站，也没有启用自动发布。

## 扩充目录（2026-11-16 起）

目录从 25 条扩到 453 条（334 个品牌），来源分三类，深度不同：

1. 原有深度核验品牌：`/home/ubuntu/black-friday-planning/site-data/verified-brands.json`。
2. 零售商与主流软件品牌官方页：Best Buy、Target、Costco、The Home Depot、Dell、Lenovo、Samsung、Currys、Argos、John Lewis、MediaMarkt、Fnac、PlayStation、Surfshark、ExpressVPN、MacPaw、Bitdefender、Babbel。每家由一个研究子任务只读官方页面，返回字段和逐字证据（merchants.json）。
3. 社区线索：克隆 MIT 许可的 mRs-/Black-Friday-Deals，`scripts/sources/verify_community.py` 逐条打开官方页面，用模型判断并要求证据逐字出现在页面文本中；价格必须在页面上逐字出现才保留。核对不通过的进入“待核实”。

合并与导入：`python3 scripts/sources/build_merged.py` 生成 verified-brands-merged.json，再运行 `node scripts/import-catalog.mjs <该文件>`、`pnpm i18n:sync` 和 `python3 scripts/fill_covers.py`（并行补封面，边做边保存）。

线索队列：`python3 scripts/collect_leads.py` 读取 Slickdeals 首页 RSS 与 Reddit 公开 RSS，只写入不公开的 `data/leads-queue.json`；网站不转载帖子，任何线索都必须在商家官网确认后才收录。每日自动运行需要网站公开发布后用平台定时任务设置。

付费与需授权渠道（Keepa、Best Buy 接口、SerpApi、Amazon Creators API、Awin/Impact）见规划目录中的《付费与需授权渠道清单》，均未接入。
