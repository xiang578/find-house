(function (global) {
    "use strict";

    var LOCAL_DB_KEY = "zhaofang_local_db_v1";
    var SYNC_CONFIG_KEY = "zhaofang_sync_config_v1";
    var SYNC_STATUS_KEY = "zhaofang_sync_status_v1";
    var DEFAULT_SYNC_ENDPOINT = "https://zhaofang-sync-api.ryenxx-cloudflare.workers.dev";
    var SYNC_DELAY_MS = 5000;
    var MAP_KEYS = [
        "sites",
        "urls",
        "circles",
        "communities",
        "pricePoints",
        "activePoints",
        "overviews",
        "listings"
    ];

    var syncTimer = null;
    var syncRunning = false;

    function storageGet(key) {
        return new Promise(resolve => {
            chrome.storage.local.get(key, data => resolve(data[key]));
        });
    }

    function storageSet(obj) {
        return new Promise(resolve => {
            chrome.storage.local.set(obj, resolve);
        });
    }

    function readLocalDb() {
        return storageGet(LOCAL_DB_KEY).then(normalizeDb);
    }

    function writeLocalDb(db) {
        var normalized = normalizeDb(db);
        normalized.updatedAt = latestIso([normalized.updatedAt, new Date().toISOString()]);
        var obj = {};
        obj[LOCAL_DB_KEY] = normalized;
        return storageSet(obj).then(() => normalized);
    }

    function getSyncConfig() {
        return storageGet(SYNC_CONFIG_KEY).then(normalizeConfig);
    }

    function saveSyncConfig(input) {
        var config = normalizeConfig(input || {});
        var obj = {};
        obj[SYNC_CONFIG_KEY] = config;
        return storageSet(obj).then(() => config);
    }

    function getSyncStatus() {
        return storageGet(SYNC_STATUS_KEY).then(status => Object.assign({
            dirty: false,
            lastChangedAt: "",
            lastSyncAt: "",
            lastSyncOk: false,
            running: false,
            message: "",
            stats: null
        }, status || {}));
    }

    function setSyncStatus(patch) {
        return getSyncStatus().then(status => {
            var next = Object.assign({}, status, patch || {});
            var obj = {};
            obj[SYNC_STATUS_KEY] = next;
            return storageSet(obj).then(() => next);
        });
    }

    function markDirty(reason) {
        return setSyncStatus({
            dirty: true,
            lastChangedAt: new Date().toISOString(),
            message: reason || "本地数据已更新"
        });
    }

    function syncSoon(reason) {
        return markDirty(reason).then(() => getSyncConfig()).then(config => {
            if (!config.autoSync || !config.endpoint || !config.token) {
                return { ok: true, skipped: true, message: "自动同步未开启" };
            }
            clearTimeout(syncTimer);
            syncTimer = setTimeout(() => {
                syncNow({ reason: "auto" }).catch(error => {
                    console.error("Zhaofang auto sync failed", error);
                });
            }, SYNC_DELAY_MS);
            return { ok: true, scheduled: true };
        });
    }

    function syncNow(options) {
        options = options || {};
        if (syncRunning) {
            return Promise.resolve({ ok: false, message: "正在同步，请稍后再试" });
        }

        syncRunning = true;
        var startedAt = new Date().toISOString();

        return setSyncStatus({
            running: true,
            message: "正在同步",
            lastAttemptAt: startedAt
        })
            .then(() => Promise.all([getSyncConfig(), readLocalDb()]))
            .then(values => {
                var config = values[0];
                var localDb = values[1];
                if (!config.endpoint) {
                    throw new Error("请先填写 Worker 地址");
                }
                if (!config.token) {
                    throw new Error("请先填写同步密钥");
                }
                return pushPull(config, localDb).then(remoteDb => {
                    var merged = mergeDbs(localDb, remoteDb);
                    return writeLocalDb(merged).then(savedDb => {
                        var stats = getStats(savedDb);
                        return setSyncStatus({
                            dirty: false,
                            running: false,
                            lastSyncAt: new Date().toISOString(),
                            lastSyncOk: true,
                            message: "同步完成",
                            stats: stats
                        }).then(status => ({
                            ok: true,
                            status: status,
                            stats: stats,
                            db: savedDb
                        }));
                    });
                });
            })
            .catch(error => {
                var message = error && error.message ? error.message : String(error);
                return setSyncStatus({
                    running: false,
                    lastSyncOk: false,
                    message: message
                }).then(status => ({
                    ok: false,
                    status: status,
                    message: message
                }));
            })
            .then(result => {
                syncRunning = false;
                return result;
            }, error => {
                syncRunning = false;
                throw error;
            });
    }

    function pushPull(config, localDb) {
        var syncUrl = buildSyncUrl(config.endpoint);
        return fetch(syncUrl, {
            method: "POST",
            headers: {
                "Authorization": "Bearer " + config.token,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                schemaVersion: 1,
                deviceId: config.deviceId,
                clientUpdatedAt: localDb.updatedAt || "",
                db: localDb
            })
        })
            .catch(error => {
                throw new Error(buildFetchErrorMessage(syncUrl, error));
            })
            .then(response => {
                if (!response.ok) {
                    return response.text().then(text => {
                        var message = parseCloudError(text) || response.statusText || "请求失败";
                        throw new Error("云端返回 " + response.status + "：" + message);
                    });
                }
                return response.json();
            })
            .then(body => {
                var db = extractRemoteDb(body);
                if (!db) {
                    throw new Error("云端没有返回可合并的数据");
                }
                return db;
            });
    }

    function extractRemoteDb(body) {
        if (!body) return null;
        if (body.data && body.data.db) return body.data.db;
        if (body.db) return body.db;
        if (body.data && body.data.communities) return body.data;
        if (body.communities) return body;
        return null;
    }

    function buildSyncUrl(endpoint) {
        var url = String(endpoint || "").trim();
        if (!url) return "";
        if (/\/sync\/?$/.test(url)) return url.replace(/\/$/, "");
        return url.replace(/\/+$/, "") + "/sync";
    }

    function buildFetchErrorMessage(syncUrl, error) {
        var detail = error && error.message ? error.message : String(error || "");
        return [
            "无法连接 Worker",
            "请确认地址可打开、线上 Worker 已部署本插件的 /sync 代码，并在 chrome://extensions 重新加载插件。",
            "当前请求：" + syncUrl,
            detail ? "浏览器错误：" + detail : ""
        ].filter(Boolean).join("；");
    }

    function parseCloudError(text) {
        if (!text) return "";
        try {
            var body = JSON.parse(text);
            return body.message || body.error || text.slice(0, 200);
        } catch (error) {
            return text.slice(0, 200);
        }
    }

    function normalizeConfig(input) {
        input = input || {};
        return {
            endpoint: String(input.endpoint || DEFAULT_SYNC_ENDPOINT).trim().replace(/\/+$/, ""),
            token: String(input.token || "").trim(),
            autoSync: Boolean(input.autoSync),
            deviceId: input.deviceId || makeDeviceId(),
            updatedAt: new Date().toISOString()
        };
    }

    function normalizeDb(db) {
        var now = new Date().toISOString();
        db = db || {};
        db.version = 1;
        db.createdAt = db.createdAt || now;
        db.updatedAt = db.updatedAt || now;
        MAP_KEYS.forEach(key => {
            db[key] = db[key] && typeof db[key] === "object" ? db[key] : {};
        });
        return db;
    }

    function mergeDbs(localDb, remoteDb) {
        var local = normalizeDb(clone(localDb));
        var remote = normalizeDb(clone(remoteDb));
        var merged = normalizeDb({});

        merged.createdAt = earliestIso([local.createdAt, remote.createdAt]);
        merged.updatedAt = latestIso([local.updatedAt, remote.updatedAt]);

        MAP_KEYS.forEach(key => {
            merged[key] = mergeMap(local[key], remote[key]);
        });

        return merged;
    }

    function mergeMap(localMap, remoteMap) {
        var result = {};
        Object.keys(localMap || {}).forEach(key => {
            result[key] = localMap[key];
        });
        Object.keys(remoteMap || {}).forEach(key => {
            if (!result[key] || isNewer(remoteMap[key], result[key])) {
                result[key] = remoteMap[key];
            }
        });
        return result;
    }

    function isNewer(left, right) {
        return Date.parse(itemTime(left) || 0) >= Date.parse(itemTime(right) || 0);
    }

    function itemTime(item) {
        item = item || {};
        return item.updatedAt || item.updateTime || item.createDate || item.firstSeenDate || "";
    }

    function getStats(db) {
        db = normalizeDb(db);
        return {
            sites: Object.keys(db.sites).length,
            communities: Object.keys(db.communities).length,
            pricePoints: Object.keys(db.pricePoints).length,
            activePoints: Object.keys(db.activePoints).length,
            overviews: Object.keys(db.overviews).length,
            listings: Object.keys(db.listings).length,
            updatedAt: db.updatedAt || ""
        };
    }

    function earliestIso(values) {
        var sorted = values.filter(Boolean).sort((a, b) => Date.parse(a) - Date.parse(b));
        return sorted[0] || new Date().toISOString();
    }

    function latestIso(values) {
        var sorted = values.filter(Boolean).sort((a, b) => Date.parse(b) - Date.parse(a));
        return sorted[0] || new Date().toISOString();
    }

    function clone(value) {
        return JSON.parse(JSON.stringify(value || {}));
    }

    function makeDeviceId() {
        if (global.crypto && global.crypto.randomUUID) {
            return global.crypto.randomUUID();
        }
        return "device-" + Date.now() + "-" + Math.random().toString(16).slice(2);
    }

    global.ZhaofangSync = {
        LOCAL_DB_KEY: LOCAL_DB_KEY,
        SYNC_CONFIG_KEY: SYNC_CONFIG_KEY,
        SYNC_STATUS_KEY: SYNC_STATUS_KEY,
        DEFAULT_SYNC_ENDPOINT: DEFAULT_SYNC_ENDPOINT,
        buildSyncUrl: buildSyncUrl,
        getSyncConfig: getSyncConfig,
        saveSyncConfig: saveSyncConfig,
        getSyncStatus: getSyncStatus,
        setSyncStatus: setSyncStatus,
        markDirty: markDirty,
        syncSoon: syncSoon,
        syncNow: syncNow,
        readLocalDb: readLocalDb,
        writeLocalDb: writeLocalDb,
        mergeDbs: mergeDbs,
        getStats: getStats
    };
})(typeof globalThis !== "undefined" ? globalThis : window);
