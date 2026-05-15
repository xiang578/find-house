(function () {
    "use strict";

    function $(id) {
        return document.getElementById(id);
    }

    function init() {
        if (!window.ZhaofangSync) return;

        $("sync-save").addEventListener("click", saveConfig);
        $("sync-now").addEventListener("click", syncNow);
        $("sync-refresh").addEventListener("click", refreshState);
        refreshState();
    }

    function refreshState() {
        Promise.all([
            window.ZhaofangSync.getSyncConfig(),
            window.ZhaofangSync.getSyncStatus(),
            window.ZhaofangSync.readLocalDb()
        ]).then(values => {
            var config = values[0];
            var status = values[1];
            var db = values[2];
            var stats = window.ZhaofangSync.getStats(db);

            $("sync-endpoint").value = config.endpoint || "";
            $("sync-token").value = config.token || "";
            $("sync-auto").checked = Boolean(config.autoSync);
            $("sync-device").textContent = config.deviceId || "";
            renderStatus(status, stats);
        }).catch(error => {
            renderMessage(error && error.message ? error.message : String(error), false);
        });
    }

    function saveConfig() {
        var config = {
            endpoint: $("sync-endpoint").value,
            token: $("sync-token").value,
            autoSync: $("sync-auto").checked,
            deviceId: $("sync-device").textContent
        };

        window.ZhaofangSync.saveSyncConfig(config)
            .then(saved => {
                $("sync-device").textContent = saved.deviceId;
                renderMessage("同步配置已保存", true);
                return refreshState();
            })
            .catch(error => {
                renderMessage(error && error.message ? error.message : String(error), false);
            });
    }

    function syncNow() {
        saveConfigForSync()
            .then(() => {
                setBusy(true);
                return sendSyncNowMessage();
            })
            .then(result => {
                setBusy(false);
                renderMessage(result.message || (result.ok ? "同步完成" : "同步失败"), Boolean(result.ok));
                return refreshState();
            })
            .catch(error => {
                setBusy(false);
                renderMessage(error && error.message ? error.message : String(error), false);
            });
    }

    function saveConfigForSync() {
        return window.ZhaofangSync.saveSyncConfig({
            endpoint: $("sync-endpoint").value,
            token: $("sync-token").value,
            autoSync: $("sync-auto").checked,
            deviceId: $("sync-device").textContent
        });
    }

    function sendSyncNowMessage() {
        return new Promise(resolve => {
            chrome.runtime.sendMessage({ msg: "zhaofang_sync_now" }, response => {
                if (chrome.runtime.lastError) {
                    window.ZhaofangSync.syncNow({ reason: "manual-fallback" }).then(resolve);
                    return;
                }
                resolve(response || { ok: false, message: "后台没有返回同步结果" });
            });
        });
    }

    function renderStatus(status, stats) {
        var parts = [
            "小区 " + stats.communities,
            "价格 " + stats.pricePoints,
            "热度 " + stats.activePoints,
            "房源 " + stats.listings
        ];
        $("sync-local-stats").textContent = parts.join(" / ");
        $("sync-last").textContent = status.lastSyncAt ? formatTime(status.lastSyncAt) : "未同步";
        $("sync-dirty").textContent = status.dirty ? "待同步" : "已同步";
        $("sync-dirty").className = status.dirty ? "badge bg-yellow text-yellow-fg" : "badge bg-green text-green-fg";
        renderMessage(status.message || "本地优先", status.lastSyncOk || !status.message);
    }

    function renderMessage(message, ok) {
        var el = $("sync-message");
        el.textContent = message || "";
        el.className = ok ? "text-green" : "text-red";
    }

    function setBusy(busy) {
        $("sync-now").disabled = busy;
        $("sync-save").disabled = busy;
        $("sync-refresh").disabled = busy;
        $("sync-now").textContent = busy ? "同步中" : "立即同步";
    }

    function formatTime(value) {
        var date = new Date(value);
        if (Number.isNaN(date.getTime())) return value;
        return date.toLocaleString();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
