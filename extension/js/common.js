// ----- config -----
var config = {
    log: false
};

var manifestData = chrome.runtime.getManifest();
var version = manifestData.version;
var global_timeout = Math.random() * 3000;

// Local-only API endpoints. They keep the old route names so the scraper
// scripts can stay small while the implementation moves from network to disk.
var LOCAL_DB_KEY = "zhaofang_local_db_v1";
var SYNC_STATUS_KEY = "zhaofang_sync_status_v1";
var API_HTTP_URL = "local://fang";
var API_POST_DATA = API_HTTP_URL + "/google";
var API_GET_COMM_PRICES = API_HTTP_URL + "/google/getCommDetails";
var API_GET_COMM_LIST = API_HTTP_URL + "/google/getCommList";
var API_GET_COMM_DETAILS = API_HTTP_URL + "/google/getCommDetail";
var API_GET_SITE = API_HTTP_URL + "/google/getSite";
var API_GET_ANALYSIS = API_HTTP_URL + "/google/dataAnalysis";
var API_GET_VISIT = API_HTTP_URL + "/google/getVisit";
var API_GET_NOW_LIST = API_HTTP_URL + "/google/getNowCnt";
var API_GET_LISTINGS = API_HTTP_URL + "/google/getListings";
var API_GET_JISUAN = API_HTTP_URL + "/google/jisuan";
var API_POST_DATA_TMSF = API_HTTP_URL + "/pricehouse/batch/tmsf";

var origin = location.origin,
    hash = location.hash,
    hosts = location.hostname.toLowerCase(),
    search = location.search,
    paths = location.pathname.toLowerCase();

var siteName = inferSiteName(origin);
var contant = this;
if (origin.endsWith("5i5j.com") || origin.endsWith("ke.com") || origin.endsWith("lianjia.com")) {
    getJSON(API_GET_SITE, { "origin": origin })
        .then(resData => {
            var body = JSON.parse(resData);
            contant.siteName = body.data.urlName;
        })
        .catch(error => {
            console.error(error);
        });
}

function sendData(method, url, data, myCallback = () => {}) {
    localSavePayload(data)
        .then(res => {
            if (res.code === 0 && typeof myCallback === "function") {
                myCallback(res);
            }
        })
        .catch(error => {
            console.error("Local save failed", error);
        });
}

var tipCount = 1;
function tip(info) {
    info = info || "";
    var ele = document.createElement("div");
    ele.className = "chrome-plugin-simple-tip slideInLeft";
    ele.innerHTML = `<div>${info}</div>`;
    document.body.appendChild(ele);
    ele.classList.add("animated");
    tipCount++;
    setTimeout(() => {
        setTimeout(() => {
            ele.remove();
            tipCount--;
        }, 400);
    }, 3000);
}

function sendCloseTabMessage() {
    sendMsg({ msg: "close_tab" });
}

function getJSON(url, json) {
    return localGetJSON(url, json);
}

function localGetJSON(url, json) {
    return localReadDb().then(db => {
        if (url === API_GET_SITE) {
            return localResponse({ urlName: inferSiteName((json && json.origin) || origin) });
        }
        if (url === API_GET_COMM_LIST) {
            return localResponse(localQueryCommunityList(db, json || {}));
        }
        if (url === API_GET_COMM_PRICES || url === API_GET_COMM_DETAILS) {
            return localResponse(localQueryCommunityPrices(db, getCommunityCodeParam(json)));
        }
        if (url === API_GET_VISIT) {
            return localResponse(localQueryCommunityVisits(db, getCommunityCodeParam(json)));
        }
        if (url === API_GET_NOW_LIST) {
            return localResponse(localCountTodayListings(db, getCommunityCodeParam(json)));
        }
        if (url === API_GET_LISTINGS) {
            return localResponse(localQueryListings(db, json || {}));
        }
        if (url === API_GET_ANALYSIS) {
            return localResponse(localQueryAnalysis(db, json || {}));
        }
        if (url === API_GET_JISUAN) {
            return localResponse({ ok: true });
        }
        return localResponse(null);
    });
}

function localResponse(data) {
    return JSON.stringify({ code: 0, data: data });
}

function localSavePayload(data) {
    var payload = typeof data === "string" ? JSON.parse(data) : data;
    if (!payload || typeof payload !== "object") {
        return Promise.resolve({ code: 0, data: null });
    }

    payload.origin = payload.origin || origin;
    return localReadDb()
        .then(db => {
            mergePayloadIntoDb(db, payload);
            db.updatedAt = new Date().toISOString();
            return localWriteDb(db);
        })
        .then(() => {
            notifyLocalDbChanged();
            return { code: 0, data: true };
        });
}

function localReadDb() {
    return new Promise(resolve => {
        chrome.storage.local.get(LOCAL_DB_KEY, data => {
            resolve(normalizeDb(data[LOCAL_DB_KEY]));
        });
    });
}

function localWriteDb(db) {
    return new Promise(resolve => {
        var data = {};
        data[LOCAL_DB_KEY] = db;
        chrome.storage.local.set(data, resolve);
    });
}

function notifyLocalDbChanged() {
    var now = new Date().toISOString();
    try {
        chrome.storage.local.get(SYNC_STATUS_KEY, data => {
            var status = data[SYNC_STATUS_KEY] || {};
            var out = {};
            out[SYNC_STATUS_KEY] = Object.assign({}, status, {
                dirty: true,
                lastChangedAt: now,
                message: "本地数据已更新"
            });
            chrome.storage.local.set(out);
        });
    } catch (error) {
        console.warn("Mark sync dirty failed", error);
    }

    try {
        chrome.runtime.sendMessage({ msg: "zhaofang_sync_changed" }, () => {
            chrome.runtime.lastError;
        });
    } catch (error) {
        console.warn("Notify sync worker failed", error);
    }
}

function normalizeDb(db) {
    var now = new Date().toISOString();
    db = db || {};
    db.version = 1;
    db.createdAt = db.createdAt || now;
    db.updatedAt = db.updatedAt || now;
    db.sites = db.sites || {};
    db.urls = db.urls || {};
    db.circles = db.circles || {};
    db.communities = db.communities || {};
    db.pricePoints = db.pricePoints || {};
    db.activePoints = db.activePoints || {};
    db.overviews = db.overviews || {};
    db.listings = db.listings || {};
    return db;
}

function mergePayloadIntoDb(db, payload) {
    var now = new Date().toISOString();
    var createDate = localToday();
    var sourceOrigin = payload.origin || origin;

    mergeSite(db, sourceOrigin);
    ensureArray(payload.urls).forEach(item => mergeUrl(db, item, sourceOrigin, now));
    ensureArray(payload.circles).forEach(item => mergeCircle(db, item, now));

    ensureArray(payload.statistics).forEach(item => {
        if (item.info) {
            mergeCommunity(db, item.info, now, createDate);
        }
        if (item.statistics) {
            mergePricePoint(db, item.statistics, now, createDate);
        } else if (item.communityCode || item.community_code) {
            mergePricePoint(db, item, now, createDate);
        }
    });

    ensureArray(payload.infos).forEach(item => {
        mergeCommunity(db, item, now, createDate);
        if (item.communityAvgPrice || item.communityAvgPriceInc) {
            mergePricePoint(db, {
                communityCode: item.communityCode,
                communityAvgPriceInc: item.communityAvgPrice || item.communityAvgPriceInc
            }, now, createDate);
        }
        if (item.followers || item.visit30Count) {
            mergeActivePoint(db, item, now, createDate);
        }
    });

    ensureArray(payload.overviews).forEach(item => {
        mergeOverview(db, item, now, createDate);
        mergePricePoint(db, {
            communityCode: item.communityCode,
            saleType: item.saleType,
            communityAvgPriceInc: item.communityAvgPrice,
            ershoufangListedCntInc: item.listedNumber,
            totalPriceRangeInc: item.totalPriceRange,
            unitTypeRange: item.unitTypeRange,
            areaSizeRange: item.areaSizeRange
        }, now, createDate);
    });

    ensureArray(payload.actives).forEach(item => mergeActivePoint(db, item, now, createDate));
    ensureArray(payload.listedList).forEach(item => mergeListing(db, item, now, createDate));
}

function mergeSite(db, sourceOrigin) {
    var name = inferSiteName(sourceOrigin);
    db.sites[sourceOrigin] = {
        origin: sourceOrigin,
        urlName: name,
        updatedAt: new Date().toISOString()
    };
}

function mergeUrl(db, item, sourceOrigin, now) {
    if (!item || !item.urlHref) return;
    var key = item.urlHref;
    db.urls[key] = Object.assign({}, db.urls[key] || {}, item, {
        origin: sourceOrigin,
        updatedAt: now
    });
}

function mergeCircle(db, item, now) {
    if (!item) return;
    var key = [
        item.siteName || "",
        item.cityName || "",
        item.areaName || "",
        item.circleName || "",
        item.circleHref || ""
    ].join("|");
    db.circles[key] = Object.assign({}, db.circles[key] || {}, item, {
        updatedAt: now
    });
}

function mergeCommunity(db, item, now, createDate) {
    if (!item) return;
    var code = cleanCode(item.communityCode || item.community_code);
    if (!code) return;

    var existing = db.communities[code] || {};
    var community = Object.assign({}, existing, removeEmptyFields({
        id: item.id || existing.id || code,
        siteName: item.siteName || existing.siteName || inferSiteName(item.communityUrl || origin),
        cityName: item.cityName,
        areaName: item.areaName,
        circleName: item.circleName,
        areaCircleName: item.areaCircleName,
        communityCode: code,
        communityName: item.communityName,
        communityUrl: absoluteUrl(item.communityUrl),
        communityImageUrl: item.communityImageUrl,
        address: item.address,
        followers: asNumberOrString(item.followers),
        communityAvgPrice: asNumberOrString(item.communityAvgPrice),
        visit30Count: asNumberOrString(item.visit30Count),
        buildingYear: asNumberOrString(item.buildingYear),
        buildingType: item.buildingType,
        buildings: asNumberOrString(item.buildings),
        houses: asNumberOrString(item.houses),
        noun: asNumberOrString(item.noun),
        greenRatio: asNumberOrString(item.greenRatio),
        parkNum: item.parkNum,
        houseDeveloper: item.houseDeveloper,
        propertyManagement: item.propertyManagement,
        pageIndexUrl: absoluteUrl(item.pageIndexUrl)
    }));

    community.firstSeenDate = community.firstSeenDate || createDate;
    community.updateTime = now;
    db.communities[code] = community;
}

function mergePricePoint(db, item, now, createDate) {
    if (!item) return;
    var code = cleanCode(item.communityCode || item.community_code);
    if (!code) return;
    var date = item.createDate || item.date || createDate;
    var saleType = isNotEmpty(item.saleType) ? item.saleType : 1;
    var key = [code, saleType, date].join("|");

    db.pricePoints[key] = Object.assign({}, db.pricePoints[key] || {}, removeEmptyFields({
        communityCode: code,
        saleType: saleType,
        createDate: date,
        communityAvgPriceInc: asNumberOrString(item.communityAvgPriceInc || item.communityAvgPrice),
        ershoufangListedCntInc: asNumberOrString(item.ershoufangListedCntInc || item.listedNumber),
        zufangListedCntInc: asNumberOrString(item.zufangListedCntInc),
        soldLast6months: asNumberOrString(item.soldLast6months),
        totalPriceRangeInc: item.totalPriceRangeInc || item.totalPriceRange,
        unitTypeRange: item.unitTypeRange,
        areaSizeRange: item.areaSizeRange,
        updatedAt: now
    }));

    if (db.communities[code]) {
        db.communities[code].updateTime = now;
    }
}

function mergeOverview(db, item, now, createDate) {
    if (!item) return;
    var code = cleanCode(item.communityCode || item.community_code);
    if (!code) return;
    var date = item.createDate || item.date || createDate;
    var saleType = isNotEmpty(item.saleType) ? item.saleType : 1;
    var key = [code, saleType, date].join("|");

    db.overviews[key] = Object.assign({}, db.overviews[key] || {}, removeEmptyFields({
        communityCode: code,
        saleType: saleType,
        createDate: date,
        listedNumber: asNumberOrString(item.listedNumber),
        communityAvgPrice: asNumberOrString(item.communityAvgPrice),
        totalPriceRange: item.totalPriceRange,
        unitTypeRange: item.unitTypeRange,
        areaSizeRange: item.areaSizeRange,
        soldLast6months: asNumberOrString(item.soldLast6months),
        updatedAt: now
    }));
}

function mergeActivePoint(db, item, now, createDate) {
    if (!item) return;
    var code = cleanCode(item.communityCode || item.community_code);
    if (!code) return;
    var date = item.createDate || item.date || createDate;
    var saleType = isNotEmpty(item.saleType) ? item.saleType : 1;
    var key = [code, saleType, date].join("|");

    db.activePoints[key] = Object.assign({}, db.activePoints[key] || {}, removeEmptyFields({
        communityCode: code,
        saleType: saleType,
        createDate: date,
        followers: asNumberOrString(item.followers),
        visit30Count: asNumberOrString(item.visit30Count || item.recent30Visits),
        updatedAt: now
    }));
}

function mergeListing(db, item, now, createDate) {
    if (!item) return;
    var houseCode = cleanCode(item.houseCode || item.house_code);
    if (!houseCode) return;
    var communityCode = cleanCode(item.communityCode || item.community_code);
    var date = item.createDate || createDate;
    var key = [date, communityCode || "unknown", houseCode].join("|");

    db.listings[key] = Object.assign({}, db.listings[key] || {}, removeEmptyFields(Object.assign({}, item, {
        houseCode: houseCode,
        communityCode: communityCode,
        houseUrl: absoluteUrl(item.houseUrl),
        communityUrl: absoluteUrl(item.communityUrl),
        createDate: date,
        updatedAt: now
    })));

    if (communityCode && db.communities[communityCode]) {
        db.communities[communityCode].updateTime = now;
    }
}

function localQueryCommunityList(db, query) {
    var current = Math.max(parseInt(query.current || 1, 10), 1);
    var size = Math.max(parseInt(query.size || 10, 10), 1);
    var name = (query.name || "").toString().trim().toLowerCase();
    var days = isNotEmpty(query.days) ? parseInt(query.days, 10) : -1;

    var records = buildMergedCommunityRecords(db);
    records = records.filter(record => {
        if (!record || !record.communityCode) return false;
        if (name) {
            var haystack = [
                record.siteName,
                record.cityName,
                record.areaName,
                record.circleName,
                record.areaCircleName,
                record.communityName,
                record.communityCode
            ].join(" ").toLowerCase();
            if (!haystack.includes(name)) return false;
        }
        if (days >= 0) {
            var age = daysBetween(localDateOnly(record.updateTime), localToday());
            if (days === 0 && age !== 0) return false;
            if (days === 1 && age !== 1) return false;
            if (days > 1 && age < days) return false;
        }
        return true;
    });

    records.sort((a, b) => {
        var t = Date.parse(b.updateTime || 0) - Date.parse(a.updateTime || 0);
        if (t !== 0) return t;
        return String(a.communityName || "").localeCompare(String(b.communityName || ""));
    });

    var pages = Math.max(Math.ceil(records.length / size), 1);
    var start = (current - 1) * size;
    return {
        current: current,
        size: size,
        pages: pages,
        total: records.length,
        records: records.slice(start, start + size)
    };
}

function buildCommunityRecord(db, code) {
    var community = db.communities[code] || {};
    var latestPrice = latestForCode(db.pricePoints, code);
    var latestOverview = latestForCode(db.overviews, code);
    var latestActive = latestForCode(db.activePoints, code);

    return removeEmptyFields(Object.assign({}, community, {
        id: community.id || code,
        communityCode: code,
        communityAvgPrice: pickFirst(
            latestPrice && latestPrice.communityAvgPriceInc,
            latestOverview && latestOverview.communityAvgPrice,
            community.communityAvgPrice
        ),
        listedNumber: pickFirst(
            latestOverview && latestOverview.listedNumber,
            latestPrice && latestPrice.ershoufangListedCntInc
        ),
        followers: pickFirst(latestActive && latestActive.followers, community.followers),
        visit30Count: pickFirst(latestActive && latestActive.visit30Count, community.visit30Count),
        totalPriceRange: pickFirst(
            latestOverview && latestOverview.totalPriceRange,
            latestPrice && latestPrice.totalPriceRangeInc
        ),
        unitTypeRange: pickFirst(latestOverview && latestOverview.unitTypeRange, latestPrice && latestPrice.unitTypeRange),
        areaSizeRange: pickFirst(latestOverview && latestOverview.areaSizeRange, latestPrice && latestPrice.areaSizeRange),
        updateTime: latestDate([
            community.updateTime,
            latestPrice && latestPrice.updatedAt,
            latestOverview && latestOverview.updatedAt,
            latestActive && latestActive.updatedAt
        ])
    }));
}

function buildMergedCommunityRecords(db) {
    var groups = {};
    Object.keys(db.communities).forEach(code => {
        var record = buildCommunityRecord(db, code);
        var key = buildCommunityMergeKey(record);
        groups[key] = groups[key] || [];
        groups[key].push(record);
    });

    return Object.values(groups).map(records => {
        if (records.length === 1) return records[0];
        return mergeCommunityRecordGroup(records);
    });
}

function mergeCommunityRecordGroup(records) {
    var sorted = records.slice().sort((a, b) => Date.parse(b.updateTime || 0) - Date.parse(a.updateTime || 0));
    var primary = sorted[0] || {};
    var codes = uniqueValues(records.map(item => item.communityCode).filter(Boolean));

    return removeEmptyFields(Object.assign({}, primary, {
        id: codes.join("/"),
        communityCode: codes.join(","),
        communityCodes: codes,
        mergeKey: buildCommunityMergeKey(primary),
        sourceCount: records.length,
        siteName: displayMergedSiteNames(records),
        communityAvgPrice: latestValueFromRecords(sorted, "communityAvgPrice"),
        listedNumber: maxFromRecords(records, "listedNumber"),
        followers: maxFromRecords(records, "followers"),
        visit30Count: maxFromRecords(records, "visit30Count"),
        buildings: maxFromRecords(records, "buildings"),
        houses: maxFromRecords(records, "houses"),
        totalPriceRange: latestValueFromRecords(sorted, "totalPriceRange"),
        unitTypeRange: latestValueFromRecords(sorted, "unitTypeRange"),
        areaSizeRange: latestValueFromRecords(sorted, "areaSizeRange"),
        firstSeenDate: earliestDate(records.map(item => item.firstSeenDate)),
        updateTime: latestDate(records.map(item => item.updateTime))
    }));
}

function buildCommunityMergeKey(record) {
    var name = normalizeCommunityText(record && record.communityName);
    if (!name) return "code:" + ((record && record.communityCode) || "");
    var city = normalizeCommunityText(
        (record && record.cityName) ||
        cityNameFromSiteName(record && record.siteName) ||
        cityNameFromHost(getDomainFromUrl(record && record.communityUrl))
    );
    return [city || "unknown", name].join("|");
}

function displayMergedSiteNames(records) {
    var names = uniqueValues(records.map(item => normalizeDisplaySiteName(item.siteName)).filter(Boolean));
    return names.join(" / ");
}

function normalizeDisplaySiteName(siteName) {
    siteName = String(siteName || "");
    if (siteName.includes("贝壳")) return "贝壳";
    if (siteName.includes("我爱我家")) return "我爱我家";
    if (siteName.includes("链家")) return "链家";
    return siteName;
}

function cityNameFromSiteName(siteName) {
    var text = String(siteName || "").toLowerCase();
    if (text.includes("hz") || text.includes("杭州")) return "杭州";
    return "";
}

function localQueryCommunityPrices(db, communityCode) {
    var codes = getCommunityCodesParam(communityCode);
    var records = Object.values(db.pricePoints)
        .filter(item => codes.length === 0 || codes.includes(item.communityCode))
        .sort((a, b) => String(a.createDate).localeCompare(String(b.createDate)));
    return aggregateDailyPoints(records, {
        avgFields: ["communityAvgPriceInc"],
        maxFields: ["ershoufangListedCntInc", "zufangListedCntInc", "soldLast6months"],
        keepFields: ["totalPriceRangeInc", "unitTypeRange", "areaSizeRange"]
    });
}

function localQueryCommunityVisits(db, communityCode) {
    var codes = getCommunityCodesParam(communityCode);
    var records = Object.values(db.activePoints)
        .filter(item => codes.length === 0 || codes.includes(item.communityCode))
        .sort((a, b) => String(a.createDate).localeCompare(String(b.createDate)));
    return aggregateDailyPoints(records, {
        avgFields: [],
        maxFields: ["followers", "visit30Count"],
        keepFields: []
    });
}

function localCountTodayListings(db, communityCode) {
    var codes = getCommunityCodesParam(communityCode);
    var today = localToday();
    var houseCodes = {};
    Object.values(db.listings).forEach(item => {
        if (item.createDate !== today) return;
        if (codes.length > 0 && !codes.includes(item.communityCode)) return;
        houseCodes[item.houseCode] = true;
    });
    return Object.keys(houseCodes).length;
}

function localQueryListings(db, query) {
    var codes = getCommunityCodesParam(query);
    var allListings = Object.values(db.listings)
        .filter(item => codes.length === 0 || codes.includes(item.communityCode))
        .map(item => enrichListing(db, item));

    var groups = {};
    allListings.forEach(item => {
        var key = [item.communityCode || "unknown", item.houseCode || ""].join("|");
        if (!item.houseCode) return;
        groups[key] = groups[key] || [];
        groups[key].push(item);
    });

    var records = Object.values(groups).map(items => buildListingRecord(items));
    records.sort((a, b) => {
        var dateSort = String(b.latestSeenDate || "").localeCompare(String(a.latestSeenDate || ""));
        if (dateSort !== 0) return dateSort;
        return numberValue(a.totalPrice) - numberValue(b.totalPrice);
    });

    return {
        total: records.length,
        snapshotDate: latestDate(records.map(item => item.latestSeenDate)),
        records: records
    };
}

function enrichListing(db, item) {
    var community = db.communities[item.communityCode] || {};
    return Object.assign({}, item, removeEmptyFields({
        siteName: item.siteName || community.siteName || inferSiteName(item.houseUrl || item.communityUrl || ""),
        communityName: item.communityName || community.communityName,
        communityUrl: item.communityUrl || community.communityUrl,
        circleName: item.circleName || community.circleName,
        areaName: item.areaName || community.areaName
    }));
}

function buildListingRecord(items) {
    var sorted = items.slice().sort((a, b) => {
        var dateSort = String(b.createDate || "").localeCompare(String(a.createDate || ""));
        if (dateSort !== 0) return dateSort;
        return Date.parse(b.updatedAt || 0) - Date.parse(a.updatedAt || 0);
    });
    var latest = sorted[0] || {};
    var previous = sorted.find(item => item.createDate !== latest.createDate) || null;

    return removeEmptyFields(Object.assign({}, latest, {
        historyCount: sorted.length,
        firstSeenDate: earliestDate(sorted.map(item => item.createDate)),
        latestSeenDate: latest.createDate || localDateOnly(latest.updatedAt),
        totalPriceChange: priceDiff(latest.totalPrice, previous && previous.totalPrice),
        unitPriceChange: priceDiff(latest.unitPrice, previous && previous.unitPrice)
    }));
}

function getCommunityCodesParam(value) {
    if (!isNotEmpty(value)) return [];
    if (typeof value === "object" && !Array.isArray(value)) {
        value = value.communityCode || value.community_code || value.p || "";
    }
    var values = Array.isArray(value) ? value : String(value).split(/[,\s|/]+/);
    return uniqueValues(values.map(cleanCode).filter(Boolean));
}

function aggregateDailyPoints(records, options) {
    options = options || {};
    var groups = {};
    records.forEach(item => {
        var date = localDateOnly(item.createDate || item.updatedAt);
        if (!date) return;
        groups[date] = groups[date] || [];
        groups[date].push(item);
    });

    return Object.keys(groups).sort().map(date => {
        var items = groups[date];
        var base = Object.assign({}, items[items.length - 1], {
            createDate: date,
            communityCode: uniqueValues(items.map(item => item.communityCode).filter(Boolean)).join(",")
        });

        ensureArray(options.avgFields).forEach(field => {
            var values = numericValues(items.map(item => item[field]));
            if (values.length > 0) {
                base[field] = Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
            }
        });

        ensureArray(options.maxFields).forEach(field => {
            var values = numericValues(items.map(item => item[field]));
            if (values.length > 0) {
                base[field] = Math.max.apply(null, values);
            }
        });

        ensureArray(options.keepFields).forEach(field => {
            base[field] = latestValueFromRecords(items.slice().reverse(), field);
        });

        return removeEmptyFields(base);
    });
}

function localQueryAnalysis(db, query) {
    var type = parseInt(query.t || 0, 10);
    var days = Math.max(parseInt(query.d || 7, 10), 1);
    if (type === 100) {
        return {
            countCity: Object.keys(db.sites).length,
            countCommunity: buildMergedCommunityRecords(db).length,
            countPrice: Object.keys(db.pricePoints).length,
            countActive: Object.keys(db.activePoints).length
        };
    }

    var groups = {};
    var source = [];
    if (type === 0) {
        source = buildMergedCommunityRecords(db).map(item => ({ createDate: item.firstSeenDate || localDateOnly(item.updateTime) }));
    } else if (type === 1) {
        source = Object.values(db.pricePoints);
    } else {
        source = Object.values(db.activePoints);
    }

    source.forEach(item => {
        var date = localDateOnly(item.createDate || item.updatedAt);
        if (!date) return;
        groups[date] = (groups[date] || 0) + 1;
    });

    var result = [];
    var dates = recentDates(days);
    var totalBefore = source.filter(item => {
        var date = localDateOnly(item.createDate || item.updatedAt);
        return date && date < dates[0];
    }).length;
    var total = totalBefore;

    dates.forEach(date => {
        var num = groups[date] || 0;
        total += num;
        result.push({
            date: date + " 00:00:00",
            num: num,
            total: total
        });
    });
    return result;
}

function latestForCode(map, code) {
    return Object.values(map)
        .filter(item => item.communityCode === code)
        .sort((a, b) => {
            var d = String(b.createDate || "").localeCompare(String(a.createDate || ""));
            if (d !== 0) return d;
            return Date.parse(b.updatedAt || 0) - Date.parse(a.updatedAt || 0);
        })[0];
}

function latestDate(values) {
    var sorted = values
        .filter(Boolean)
        .sort((a, b) => Date.parse(b) - Date.parse(a));
    return sorted[0] || new Date().toISOString();
}

function earliestDate(values) {
    var sorted = values
        .filter(Boolean)
        .sort((a, b) => Date.parse(a) - Date.parse(b));
    return sorted[0] || "";
}

function latestValueFromRecords(records, field) {
    for (var i = 0; i < records.length; i++) {
        if (isNotEmpty(records[i][field]) && records[i][field] !== "") {
            return records[i][field];
        }
    }
    return null;
}

function maxFromRecords(records, field) {
    var values = numericValues(records.map(item => item[field]));
    if (values.length === 0) return latestValueFromRecords(records, field);
    return Math.max.apply(null, values);
}

function priceDiff(current, previous) {
    var left = numberValue(current);
    var right = numberValue(previous);
    if (left === Number.MAX_SAFE_INTEGER || right === Number.MAX_SAFE_INTEGER) return null;
    return left - right;
}

function numberValue(value) {
    var numeric = asNumberOrString(value);
    if (typeof numeric !== "number" || Number.isNaN(numeric)) return Number.MAX_SAFE_INTEGER;
    return numeric;
}

function numericValues(values) {
    return values
        .map(asNumberOrString)
        .filter(value => typeof value === "number" && !Number.isNaN(value));
}

function uniqueValues(values) {
    var seen = {};
    var result = [];
    values.forEach(value => {
        if (!isNotEmpty(value)) return;
        var key = String(value);
        if (seen[key]) return;
        seen[key] = true;
        result.push(value);
    });
    return result;
}

function normalizeCommunityText(value) {
    return String(value || "")
        .toLowerCase()
        .replace(/\s+/g, "")
        .replace(/[()（）【】\[\]·・\-_/]/g, "")
        .replace(/小区$/, "");
}

function getCommunityCodeParam(json) {
    if (typeof json === "string" || typeof json === "number") return json;
    if (!json) return "";
    return json.communityCode || json.community_code || json.p || "";
}

function inferSiteName(url) {
    var host = getDomainFromUrl(url || "");
    if (host.includes("ke.com")) return cityNameFromHost(host) + "贝壳找房";
    if (host.includes("5i5j.com")) return "我爱我家" + cityNameFromHost(host);
    if (host.includes("lianjia.com")) return cityNameFromHost(host) + "链家";
    return host || "本地数据";
}

function cityNameFromHost(host) {
    var first = (host || "").split(".")[0];
    if (!first || first === "www" || first === "fang") return "";
    return first;
}

function absoluteUrl(url) {
    if (!url) return url;
    if (String(url).startsWith("http://") || String(url).startsWith("https://")) return url;
    if (String(url).startsWith("//")) return location.protocol + url;
    if (String(url).startsWith("/")) return origin + url;
    return url;
}

function cleanCode(value) {
    if (!isNotEmpty(value)) return "";
    return String(value).replace(/[^0-9]/g, "");
}

function asNumberOrString(value) {
    if (!isNotEmpty(value)) return value;
    if (typeof value === "number") return value;
    var str = String(value).trim();
    if (str === "" || str === "--") return null;
    var normalized = str.replace(/,/g, "");
    if (/^-?\d+(\.\d+)?$/.test(normalized)) return Number(normalized);
    return str;
}

function pickFirst() {
    for (var i = 0; i < arguments.length; i++) {
        if (isNotEmpty(arguments[i]) && arguments[i] !== "") return arguments[i];
    }
    return null;
}

function removeEmptyFields(obj) {
    var out = {};
    Object.keys(obj || {}).forEach(key => {
        if (typeof obj[key] !== "undefined" && obj[key] !== null && obj[key] !== "") {
            out[key] = obj[key];
        }
    });
    return out;
}

function ensureArray(value) {
    if (!value) return [];
    return Array.isArray(value) ? value : [value];
}

function localToday() {
    return formatLocalDate(new Date());
}

function localDateOnly(value) {
    if (!value) return "";
    if (/^\d{4}-\d{2}-\d{2}/.test(String(value))) {
        return String(value).slice(0, 10);
    }
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return formatLocalDate(date);
}

function formatLocalDate(date) {
    var y = date.getFullYear();
    var m = String(date.getMonth() + 1).padStart(2, "0");
    var d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function recentDates(days) {
    var result = [];
    var today = new Date();
    for (var i = days - 1; i >= 0; i--) {
        var date = new Date(today);
        date.setDate(today.getDate() - i);
        result.push(formatLocalDate(date));
    }
    return result;
}

function daysBetween(fromDate, toDate) {
    if (!fromDate || !toDate) return Number.MAX_SAFE_INTEGER;
    var from = new Date(fromDate + "T00:00:00");
    var to = new Date(toDate + "T00:00:00");
    return Math.round((to.getTime() - from.getTime()) / 86400000);
}

function getUrlQuery(object) {
    var query;
    for (const key in object) {
        const param = `${key}=${object[key]}`;
        if (!query) {
            query = param;
            continue;
        }
        query += `&${param}`;
    }
    return query;
}

function dynamicLoadCss(url) {
    var head = document.getElementsByTagName("head")[0];
    var link = document.createElement("link");
    link.type = "text/css";
    link.rel = "stylesheet";
    link.href = url;
    head.appendChild(link);
}

function dynamicLoadJS(url) {
    var head = document.getElementsByTagName("head")[0];
    var link = document.createElement("script");
    link.src = url;
    head.appendChild(link);
}

var openURL = function (url) {
    window.open(url);
};

function getDomainFromUrl(url) {
    var host = "null";
    if (typeof url == "undefined" || null == url) {
        url = window.location.href;
    }
    var regex = /.*\:\/\/([^\/]*).*/;
    var match = String(url).match(regex);
    if (typeof match != "undefined" && null != match) {
        host = match[1].replace(/.*@/, "");
    }
    return host;
}

function isExistPostfix(str, postfix) {
    if (str) {
        return str.toLowerCase().lastIndexOf(postfix) == (str.length - postfix.length) ? true : false;
    } else {
        return false;
    }
}

function log() {
    if (!config.log) return;
    if (arguments) {
        for (var i = 0; i < arguments.length; i++) {
            console.log(arguments[i]);
        }
    }
}

function sendMsg(msg, callback) {
    chrome.runtime.sendMessage(msg, callback);
}

function dataGet(key, callFn) {
    chrome.storage.local.get(key, function (data) {
        callFn(data);
    });
}

function dataSet(obj, callFn) {
    chrome.storage.local.set(obj, callFn);
}

function dataRemove(keys, callFn) {
    chrome.storage.local.remove(keys, callFn);
}

function dataClear(callFn) {
    chrome.storage.local.clear(callFn);
}

function isNotEmpty(obj) {
    return typeof obj != "undefined" && obj != null ? true : false;
}

function getTab(tabId, callFn) {
    if (!isNotEmpty(tabId) || !isNotEmpty(callFn)) return new Object();
    chrome.tabs.get(tabId, callFn);
}

function getNowTab(callFn) {
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, callFn);
}

function getAllTab(callFn) {
    chrome.tabs.query({}, callFn);
}

function cleanBrowsingData(callFn) {
    log("cleanBrowsingData...");
    if (!chrome.browsingData) return;
    chrome.browsingData.remove({
        "since": 0,
        "originTypes": {
            "unprotectedWeb": true,
            "protectedWeb": true,
            "extension": true
        }
    }, {
        "cache": true
    }, callFn);
}

function formatDate(date, formatStr) {
    var str = formatStr;
    var Week = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

    str = str.replace(/yyyy|YYYY/, date.getFullYear());
    str = str.replace(/yy|YY/, (date.getYear() % 100) > 9 ? (date.getYear() % 100).toString() : "0" + (date.getYear() % 100));

    date.setMonth(date.getMonth() + 1);
    str = str.replace(/MM/, date.getMonth() > 9 ? date.getMonth().toString() : "0" + date.getMonth());
    str = str.replace(/M/g, date.getMonth());

    str = str.replace(/w|W/g, Week[date.getDay()]);

    str = str.replace(/dd|DD/, date.getDate() > 9 ? date.getDate().toString() : "0" + date.getDate());
    str = str.replace(/d|D/g, date.getDate());

    str = str.replace(/hh|HH/, date.getHours() > 9 ? date.getHours().toString() : "0" + date.getHours());
    str = str.replace(/h|H/g, date.getHours());
    str = str.replace(/mm/, date.getMinutes() > 9 ? date.getMinutes().toString() : "0" + date.getMinutes());
    str = str.replace(/m/g, date.getMinutes());

    str = str.replace(/ss|SS/, date.getSeconds() > 9 ? date.getSeconds().toString() : "0" + date.getSeconds());
    str = str.replace(/s|S/g, date.getSeconds());

    return str;
}

function arrayToMap(arr) {
    var map = {};
    if (isNotEmpty(arr)) {
        for (var i = 0; i < arr.length; i++) {
            map[arr[i]] = true;
        }
    }
    return map;
}

function startsWith(str, match) {
    return str.lastIndexOf(match, 0) === 0;
}

function once(type, selector, callback) {
    selector.addEventListener(type, function fn(e) {
        e.target.removeEventListener(e.type, fn);
        return callback(e);
    }, false);
}

window.localGetJSON = localGetJSON;
window.localSavePayload = localSavePayload;
