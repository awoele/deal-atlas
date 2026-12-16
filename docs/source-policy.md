# 来源与能力边界

核验于2026-11-16。优惠种子数据另有逐条sourceUrl和verifiedAt。

- 品牌视觉：Simple Icons项目 https://github.com/simple-icons/simple-icons 说明其CC0数据及第三方商标限制；本版不复制商标SVG，采用品牌名称和文字首字母标记，不暗示商家认可。
- 汇率：Frankfurter官方文档 https://frankfurter.dev/ 与 https://frankfurter.dev/v1/ 。仅作参考换算，保留接口实际日期；不把换算价当某地区结账价格。失败时显示不可用，不内置伪造汇率。
- 目录更新：编辑回源后发布受控目录。访客“检查”只比较已发布目录与本人上次记录，不声称重新验证商家结账。
- Amazon／Shopify：不抓任意站点，不轮询公开商品JSON，不绕过限制。本版允许持久保存URL、目标价和用户手动观察；未配置来源授权时显示needs_authorization，不启动定时监控或提供伪造变更。
- 个人数据：随机匿名浏览器密钥放localStorage，服务器只保存SHA256摘要，用于隔离追踪、关键词和反馈。没有公开访客身份，不要求邮箱。失去本地密钥无法找回原工作区；可导出记录备份，导出不含密钥。
- 所有公开优惠为独立短摘要和官方外链；历史与现价分开，首期和续费分开，缺失字段不补造，不包含联盟或商业合作。

## 汇率补充核验

2026-11-16实际请求 https://api.frankfurter.dev/v2/rates?base=EUR&quotes=USD,GBP&providers=ecb 返回日期2026-11-13，EUR为基准，GBP 0.83559、USD 1.1052。这是接口当次的历史工作日参考值，不是硬编码进前台的实时价格；网站服务每次只使用真实响应并标注日期，缓存6小时，失败不提供伪造数据。

现行接口文档 https://frankfurter.dev/ 说明v2可通过providers=ecb选ECB，参考汇率不是实时报价；授权说明 https://frankfurter.dev/license/ 链接各数据方条款。ECB官方 https://www.ecb.europa.eu/services/using-our-site/disclaimer/html/index.en.html 明确允许在准确呈现并注明ECB来源时免费使用；计算换算属于本站处理，应明确是参考转换。ECB不保证基于其汇率作出的交易结果，不得暗示其为本站背书。
