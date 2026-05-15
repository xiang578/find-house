# 找房联盟（本地）

这是从已安装的 `找房联盟 0.2.2` 改出的本地 Chrome 扩展。核心变化：

- 不再请求 `huzibaba.com` 或 `fang.huzibaba.com`。
- 浏览贝壳、我爱我家页面时，采集到的小区、价格、热度、房源数据写入本机 `chrome.storage.local`。
- 插件里的趋势列表和图表从本地存储聚合分析。
- 同城市、同小区名的贝壳/我爱我家记录会在列表和趋势中合并展示，原始平台数据仍分别保留。
- 删除原来的外部网站消息入口，`huzibaba.com` 不能再触发插件的一键更新。

本地数据存储 key：

```text
zhaofang_local_db_v1
```

## 加载方式

1. 打开 Chrome 扩展管理页：`chrome://extensions/`
2. 打开右上角「开发者模式」。
3. 点击「加载已解压的扩展程序」。
4. 选择本仓库下的 `extension/` 目录。

加载后，打开贝壳或我爱我家对应的小区、房源页面即可自动采集公开页面数据。点击插件弹窗里的「查看本地趋势」可以看本地列表和趋势图。

## 可选云同步

当前版本仍然本地优先；不填写 Worker 地址时不会联网同步。

同目录下的 `zhaofang-sync-api/` 是 Cloudflare Worker + D1 后端。部署后，在插件首页填写：

- `Worker 地址`：`https://zhaofang-sync-api.ryenxx-cloudflare.workers.dev`
- `同步密钥`：Worker 里配置的 `SYNC_TOKEN`
- `自动同步`：打开后，每次采集到新数据会延迟几秒同步一次

同步接口使用 `POST /sync`，插件会把本地快照发给 Worker，Worker 与 D1 中的数据合并后返回，插件再写回本机。
