# 找房联盟同步 API

这个 Worker 给「找房联盟（本地）」提供自有云同步接口：

- `GET /health`：健康检查。
- `POST /sync`：插件上传本地快照，Worker 和 D1 里的快照合并后返回。
- `GET /sync`：读取当前云端快照。

## 首次配置

`wrangler.jsonc` 已经绑定到你创建的 D1：

```jsonc
"d1_databases": [
  {
    "binding": "DB",
    "database_name": "zhaofang-local-sync2",
    "database_id": "8282a698-c7d8-4f15-90c3-549d87c47fd9",
    "remote": true
  }
]
```

设置同步密钥：

```bash
npx wrangler secret put SYNC_TOKEN
```

初始化远端 D1 表：

```bash
npx wrangler d1 execute zhaofang-local-sync2 --remote --file=./schema.sql
```

部署：

```bash
npm run deploy
```

部署完成后，把 Workers 地址填进插件首页的「Worker 地址」，把 `SYNC_TOKEN` 填进「同步密钥」。
