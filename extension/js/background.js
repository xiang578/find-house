try {
    importScripts("sync.js");
} catch (error) {
    console.error("Load sync worker failed", error);
}

// ----- main方法 -----
function main() {
    chrome.runtime.onInstalled.addListener(async () => {
        var url = chrome.runtime.getURL("settings/settings.html");
        await chrome.tabs.create({ url });
    });

    // 点击tab
    chrome.tabs.onActivated.addListener(function(info) {
        getActivatedTab();
        var tab = chrome.tabs.get(info.tabId, function(tab) {
            // console.log('onActivated tab.url-->'+tab.url)
            updataBadge(tab.url);
        });
    });
    chrome.tabs.onUpdated.addListener(function(tabId, changeInfo, tab) {
        // console.log("onUpdated-->" + tab.url)
        updataBadge(tab.url);
    });
    // chrome.tabs.onRemoved.addListener(function(info) {
    //     console.log('onRemoved')
    // });
    // chrome.tabs.onCreated.addListener(function(info) {
    //     console.log('onCreated')
    // });
    // chrome.tabs.onHighlighted.addListener(function(info) {
    //     console.log('onHighlighted')
    // });

    // 消息监听
    chrome.runtime.onMessage.addListener(function (request, sender, sendResponse) {
        // if (request.msg == 'autopage') {
        //     chrome.storage.local.get('autopage', function (data) {
        //         if(data['autopage'] == true){
        //             sendResponse({
        //                 msg: true
        //             });
        //         } else {
        //             sendResponse({
        //                 msg: false
        //             });
        //         }
        //     });
        // }
        // if (request.msg == 'autoOpenDetails') {
        //     chrome.storage.local.get('autoOpenDetails', function (data) {
        //         if(data['autoOpenDetails'] == true){
        //             sendResponse({
        //                 msg: true
        //             });
        //         } else {
        //             sendResponse({
        //                 msg: false
        //             });
        //         }
        //     });
        // }
        // 在自动打开详情页及透视完成后自动关闭详情页
        if (request.msg === 'close_tab') {
            chrome.tabs.remove(sender.tab.id);
        }
        if (request.msg === 'key_one_step_update') {
            chrome.storage.local.remove('key_one_step_update');
        }
        if (request.msg === 'key_one_step_update_listed') {
            chrome.storage.local.remove('key_one_step_update_listed');
        }
        if (request.msg === 'key_one_step_update_xq_result') {
            chrome.storage.local.remove('key_one_step_update_xq_result');
        }
        if (request.msg === 'zhaofang_sync_changed') {
            if (globalThis.ZhaofangSync) {
                globalThis.ZhaofangSync.syncSoon("本地数据已更新");
            }
            sendResponse({ ok: true });
        }
        if (request.msg === 'zhaofang_sync_now') {
            if (!globalThis.ZhaofangSync) {
                sendResponse({ ok: false, message: "同步模块未加载" });
                return;
            }
            globalThis.ZhaofangSync.syncNow({ reason: "manual" })
                .then(sendResponse)
                .catch(error => {
                    sendResponse({
                        ok: false,
                        message: error && error.message ? error.message : String(error)
                    });
                });
            return true;
        }
    });
}

function updataBadge(url) {
    if(url.includes("5i5j.com") || url.includes("ke.com")){
        chrome.action.setBadgeText({ text: 'ON' });
        chrome.action.setBadgeBackgroundColor(
            {color: 'green'},() => { /* ... */ },
        );
    } else {
        chrome.action.setBadgeText({ text: '' });
        chrome.action.setBadgeBackgroundColor(
            {color: '#FFF'},() => { /* ... */ },
        );
    }
}
// 扩展程序报错Tabs cannot be edited right now (user may be dragging a tab)解决方法
function getActivatedTab(){
    chrome.tabs.query({'active': true, 'lastFocusedWindow': true}, function (tabs) {
        try{
            if(tabs[0]!=undefined){
                // console.log(tabs[0].url);
            }
        }
        catch(err){
            setTimeout(function() {
                getActivatedTab();
            },100);
        }
    })
}
// 获取域名
function getDomainFromUrl(url) {
    var host = "null";
    var regex = /.*\:\/\/([^\/]*).*/;
    var match = url.match(regex);
    if (typeof match != "undefined" && null != match) {
        host = match[1].replace(/.*@/, '');
    }
    return host;
}

main(); // main入口
