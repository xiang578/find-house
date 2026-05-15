// 只全量获取对应小区的二手房挂牌数据
var totalPage, currentPage, pageURl, communityName, communityCode, insertCount = 0;

function parseHTML() {
    // 房源列表
    var array_li = Array.from(document.querySelectorAll("#beike > div.sellListPage > div.content > div.leftContent > div:nth-child(4) > ul > li.clear"))
    var array_house = []
    array_li.forEach(element => {
        // https://hz.ke.com/ershoufang/103119167240.html
        var houseUrl = element.querySelector("a").href
        var houseCode = houseUrl.replace(/[^0-9]/g, "")
        // 钱江世纪城板块，大三房，地铁口商场口
        var houseTitle = element.querySelector("a").getAttribute("title")
        // https://ke-image.ljcdn.com/110000-inspection/pc1_ZBX1EPHI7_2.jpg!m_fill,w_280,h_210,f_jpg?from=ke.com
        var houseImageUrl = element.querySelector("a img").getAttribute("data-original")
        // 钱江世纪城板块，大三房，地铁口商场口
        // element.querySelector(".title a").innerText
        // 万和国际
        // element.querySelector(".flood a").innerText
        // https://hz.ke.com/xiaoqu/2711051257402/
        var communityCode = element.querySelector(".flood a").href.replace(/[^0-9]/g, "")
        // 高楼层 (共33层) 3室2厅 | 112.36平米 | 南
        // 中楼层 (共34层) | 2019年建 | 3室2厅 | 118.29平米 | 南 北
        var houseInfo = element.querySelector(".houseInfo").innerText
        var houseInfoArray = houseInfo.split("|")
        var houseInfoArrayLength = houseInfoArray.length;

        var floorInfo = houseInfoArray[0].replace(/^\s+|\s+$/g, "").split(" ");
        var buildingFloorLevel = floorInfo[0];
        var buildingFloors = 0
        var floor = ""
        if(buildingFloorLevel.startsWith('地下室')){
            buildingFloors = -1
            floor = buildingFloorLevel
        } else {
            buildingFloors = floorInfo[1].replace(/[^0-9]/g, "");
            floor = buildingFloorLevel + "/" + buildingFloors + "层";
        }

        var unitType = houseInfoArrayLength === 3 ? floorInfo[2] : houseInfoArray[2];

        var areaSize = houseInfoArrayLength === 3 ?
            houseInfoArray[1].replace(/\s+/g, "").replace("平米", "")
            : houseInfoArray[3].replace(/\s+/g, "").replace("平米", "");
        var orientation = houseInfoArrayLength === 3 ?
            houseInfoArray[2].replace(/^\s+|\s+$/g, "")
            : houseInfoArray[4].replace(/^\s+|\s+$/g, "");
        // 11人关注 / 6月前发布
        var followInfo = element.querySelector(".followInfo").innerText
        var listedDate = followInfo.replace(/\s+/g, "").split("/")[1]
        // 近地铁\n满五年\nVR房源\n随时看房
        var tags = element.querySelector(".tag").innerText.replaceAll("\n", " ")
        // 505
        var totalPrice = element.querySelector(".totalPrice > span").innerText
        // 44,945元/平
        var unitPrice = element.querySelector(".unitPrice > span").innerText.replace("元/平", "").replace(",", "");

        var houseInfo_data = {
            "communityCode": communityCode,
            "houseCode": houseCode,
            "houseImageUrl": houseImageUrl,
            "houseUrl": houseUrl,
            "houseTitle": houseTitle,
            "tags": tags,
            "unitType": unitType,
            "areaSize": areaSize,
            "totalPrice": totalPrice,
            "unitPrice": unitPrice,
            "floor": floor,
            "buildingFloors": buildingFloors,
            "buildingFloorLevel": buildingFloorLevel,
            "orientation": orientation,
            "listedDate": listedDate,
            "status": 1,
        }

        array_house.push(houseInfo_data)
    })

    if (array_house.length > 0) {
        var communityListeds = {'listedList': array_house}
        sendData("POST", API_POST_DATA, JSON.stringify(communityListeds), tip("Get!"))
    }
}

function getPageData() {
    let pageData = document.querySelector("#beike > div.sellListPage > div.content > div.leftContent > div.contentBottom.clear > div.page-box.fr > div").getAttribute("page-data")
    let pageDataJson = JSON.parse(pageData)
    totalPage = pageDataJson.totalPage
    currentPage = pageDataJson.curPage
    // 小区房源 /ershoufang/pg{page}c1811063915711
    // 非小区房源 /ershoufang/pg{page}
    // 如果是小区房源提示获取全部房源
    pageURl = document.querySelector("#beike > div.sellListPage > div.content > div.leftContent > div.contentBottom.clear > div.page-box.fr > div").getAttribute("page-url")

    // 蚕花园永庆坊
    communityName = document.querySelector("#sem_card > div a.agentCardResblockTitle.LOGCLICK.maidian-detail").innerText
    // https://hz.ke.com/xiaoqu/1811043636975/
    let communityUrl = document.querySelector("#sem_card > div a.agentCardResblockTitle.LOGCLICK.maidian-detail").href
    // 1811043636975
    communityCode = $("#sem_card > div a.agentCardResblockTitle.LOGCLICK.maidian-detail").attr("data-log_value")
    // 拱墅 拱宸桥
    let areaCircleName = document.querySelector("#sem_card > div .agentCardResblockSubTitle").innerText
    // --元/平米 小区均价
    let communityAvgPrice = document.querySelector("#sem_card > div .agentCardDetailItem.price > div.agentCardDetailInfo.LOGCLICK").innerText.replace("元/平米", "")
    // 70套 二手房源
    let ershoufangListedCnt = document.querySelector("#sem_card > div .agentCardResblockDetail > div:nth-child(2) > div.agentCardDetailInfo").innerText.replace(/[^0-9]/g, "")
    // 4套 近90天成交
    let soldLast6months = document.querySelector("#sem_card > div .agentCardResblockDetail > div:nth-child(3) > div.agentCardDetailInfo.LOGCLICK").innerText.replace(/[^0-9]/g, "")
    // 47次 近30天带看
    let visit30Count = document.querySelector("#sem_card > div .agentCardResblockDetail > div:nth-child(4) > div.agentCardDetailInfo").innerText.replace(/[^0-9]/g, "")

    // 更新Active 和 sale overview
    let data = {
        'infos': [{
            "communityCode": communityCode
            , 'communityName': communityName
            , 'communityUrl': communityUrl
            , 'communityAvgPrice': communityAvgPrice === "--" ? null : communityAvgPrice
            , 'areaCircleName': areaCircleName
        }],
        'overviews': [{
            "listedNumber": ershoufangListedCnt
            , "saleType": 1
            , "communityCode": communityCode
            , "communityAvgPrice": communityAvgPrice === "--" ? null : communityAvgPrice
            , "soldLast6months": soldLast6months
            // , "totalPriceRange": total_price_range
            // , "unitTypeRange": unit_Type_range
            // , "areaSizeRange": area_size_range
        }],
        'actives': [{
            'saleType': 1
            , "communityCode": communityCode
            // , 'followers': followers
            , 'visit30Count': visit30Count
        }]
    }

    log("page-url: " + pageURl + " totalPage:" + totalPage + " currentPage:" + currentPage + "communityCode:" + communityCode)
    log(data)
    let datajson = JSON.stringify(data);
    sendData("POST", API_POST_DATA, datajson, tip("Got!"))
}

parseHTML();
setTimeout(function () {
    getPageData();
    if (pageURl === "/ershoufang/pg{page}") {
        // 非小区房源 /ershoufang/pg{page}
    } else {
        // 小区房源 提示房源获取进度
        let nextPage = (currentPage < totalPage) ?
            () => `<a href="${pageURl.replace("{page}", (currentPage + 1)+"co32" )}" data-page="${currentPage + 1}">下一页</a>` :
            () => `<a href="${pageURl.replace("{page}", 1+"co32")}" data-page="1">返回第1页</a>`;
        getJSON(API_GET_NOW_LIST, {"communityCode": communityCode})
            .then(resData => {
                let body = JSON.parse(resData);
                insertCount = body.data;
                // FIX 房源当天有上下架的情况发现数据不一致的问题
                let totalListed = 0
                let el_resultDes_span = document.querySelector("#beike > div.sellListPage > div.content > div.leftContent > div:nth-child(2) > div.resultDes.clear > h2 > span")
                if(el_resultDes_span !== undefined && el_resultDes_span !== null){
                    totalListed = document.querySelector("#beike > div.sellListPage > div.content > div.leftContent > div:nth-child(2) > div.resultDes.clear > h2 > span").innerText.replace(/[^0-9]/g, "")
                } else {
                    totalListed = document.querySelector("#sem_card > div .agentCardResblockDetail > div:nth-child(2) > div.agentCardDetailInfo").innerText.replace(/[^0-9]/g, "")
                }
                let gap = totalListed - insertCount;
                // 向网页body中添加元素。
                let innerHTML = `
                    <div class="container" style="position: fixed;height: 1.5rem;width: 100%;right: 0px;bottom: 0;padding:0.5rem;z-index: 999;background-color: #0066ff;text-align: center">
                        ${communityName} 共<span style="color: white">${totalListed}</span>正在出售，
                        今日已透视<span style="color: white">${insertCount}</span>套，${gap === 0 ? "已完成透视" : "继续透视：" + nextPage()}；
                    </div>`;
                $("body").append(innerHTML);
                // 如果gap < 0;小区挂牌房源全部获取后，指示后台开始统计小区数据。
                if (gap === 0) {
                    getJSON(API_GET_JISUAN, {communityCode: communityCode})
                        .then(resData => {
                            dataGet("key_one_step_update_listed", function (object) {
                                let is_auto = object["key_one_step_update_listed"]
                                if (is_auto === "true") {
                                    sendMsg({msg: 'key_one_step_update_listed'})
                                    sendCloseTabMessage()
                                }
                            });
                        })
                } else {
                    // 自动翻页直到所有房源都被抓去按完成"
                    dataGet("key_one_step_update_listed", function (object) {
                        let is_auto = object["key_one_step_update_listed"]
                        if (is_auto === "true") {
                            setTimeout(function () {
                                window.location.href = (currentPage < totalPage) ?
                                    pageURl.replace("{page}", (currentPage + 1) + "co32") : pageURl.replace("{page}", 1 + "co32")
                            }, global_timeout);
                        }
                    });
                }
            })
            .catch(error => {
                throw Error(error);
            });
    }
}, 1500);
