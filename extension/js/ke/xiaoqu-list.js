let parseKeListHtml = () => {
    log("------xiaoqu-list--------" + siteName)
    let xiaoquList = Array.from($(document).xpath('//*[@id="beike"]/div[1]/div[4]/div[1]/div[3]/ul/li'));
    let details = [];
    let array_link_data = [];
    let link_data = {};

    xiaoquList.forEach(element => {
        let communityName = $(element).xpath('./div[1]/div[1]/a').text().replace(/\s+/g, '').replace('\n', '') //欧美金融城
        let communityUrl = $(element).xpath('./div[1]/div[1]/a').attr("href") //https://hz.ke.com/xiaoqu/187008329674165/
        let communityImageUrl = $(element).xpath('./a/img[1]').attr('data-original') //https://ke-image.ljcdn.com/hdic-resblock/277c0541-6511-46ea-bb7a-2c2c441f62d7.jpg.232x174.jpg
        let communityCode = $(element).attr('data-housecode') //187008329674165
        // 90天成交5套
        let soldLast6months = $(element).xpath('./div[1]/div[2]/a[1]').text().replace('90天成交', '').replace('套', '')
        // 9套正在出租
        let zufangListedCnt = $(element).xpath('./div[1]/div[2]/a[2]').text().replace('套正在出租', '')
        //余杭未来科技城
        let areaCircleName = $(element).xpath('./div[1]/div[3]').text().replace(/\s+/g, '').replace('\n', '')

        let areaName = $(element).xpath('./div[1]/div[3]/a[1]').text() // 余杭
        let areaNameURL = $(element).xpath('./div[1]/div[3]/a[1]').attr("href") // https://hz.ke.com/xiaoqu/yuhang/
        let circleName = $(element).xpath('./div[1]/div[3]/a[2]').text() // 未来科技城
        let circleNameURL = $(element).xpath('./div[1]/div[3]/a[2]').attr("href") // https://hz.ke.com/xiaoqu/weilaikejicheng/

        if (!array_link_data.some(item => item.urlHref === areaNameURL)) {
            array_link_data.push({'urlHref': areaNameURL, 'urlName': areaName, 'urlType': 1})
        }
        if (!array_link_data.some(item => item.urlHref === circleNameURL)) {
            array_link_data.push({'urlHref': circleNameURL, 'urlName': circleName, 'urlType': 1})
        }

        let communityAvgPriceInc = $(element).xpath('./div[2]/div[1]/div[1]/span').text().replace(/\s+/g, "");
        let ershoufangListedCnt = $(element).xpath('./div[2]/div[2]/a').text().replace('套', '') //25套
        // 贝壳找房的价格更新有两处，1是小区列表，2是小区详情，3是小区房源列表
        let detail = {
            "info": {
                // "siteName":siteName,
                "communityCode": communityCode,
                "communityUrl": communityUrl,
                "communityImageUrl": communityImageUrl,
                "communityName": communityName,
                // "buildingYear": building_year,
                // "buildingType": building_type,
                "areaCircleName": areaCircleName,
                "pageIndexUrl": circleNameURL,
            },
            "statistics": {
                "communityCode": communityCode,
                // "totalPriceRangeInc": total_price_range,
                "communityAvgPriceInc": communityAvgPriceInc == "暂无数据" ? null : communityAvgPriceInc,
                "soldLast6months": soldLast6months,
                "ershoufangListedCntInc": ershoufangListedCnt,
                "zufangListedCntInc": zufangListedCnt,
            }
        }

        details.push(detail)
    })

    if (details.length > 0) {
        let communityListedStatistics = {'statistics': details}
        let communityUrls = {'urls': array_link_data}

        let data = {}
        Object.assign(data, communityListedStatistics, communityUrls);

        let datajson = JSON.stringify(data);

        sendData("POST", API_POST_DATA, datajson, tip("Got!"))
    }
};
let parseKeDetailHtml = () => {
    log("------xiaoqu-detail--------" + siteName)
    // '吉庆院'
    let communityName = document.querySelector("#beike > div.xiaoquDetailPage > div:nth-child(4) > div.detailHeader.VIEWDATA > div > div > div.title > h1").innerText;
    // (拱墅) 衢州街22号
    let address = document.querySelector("#beike > div.xiaoquDetailPage > div:nth-child(4) > div.detailHeader.VIEWDATA > div > div > div.title > div").innerText;
    let areaName = address.split(")")[0].replace("(", "");
    // 778
    let followers = document.querySelector("#favCount").innerText;
    // 杭州房产  >  杭州小区  >  拱宸桥小区  >  吉庆院
    let commonBreadArray = document.querySelectorAll("#beike > div.xiaoquDetailPage > div:nth-child(4) > div.intro.clear > div > div > a")
    let cityName = ""
    let circleName = ""
    let communityCode = ""
    let circleURL = ""
    if (commonBreadArray.length === 4) {
        cityName = commonBreadArray[1].innerText.replace("小区", "");
        circleName = commonBreadArray[2].innerText.replace("小区", "");
        circleURL = commonBreadArray[2].getAttribute("href");
        communityCode = commonBreadArray[3].getAttribute("href").replace(/[^0-9]/g, "");
        localStorage.setItem("community_code", communityCode);
    }
    let communityUrl = location.href
    // 小区均价 67705
    let communityAvgPrice = document.querySelectorAll("#beike > div.xiaoquDetailPage > div:nth-child(5) > div.xiaoquOverview > div.xiaoquDescribe.fr > div.xiaoquPrice.clear > div span")[0]
        .innerText
        .replace(/[^0-9]/g, "")
    // 小区基本信息
    let xiaoquInfo = document.querySelectorAll("#beike > div.xiaoquDetailPage > div:nth-child(5) > div.xiaoquOverview > div.xiaoquDescribe.fr > div.xiaoquInfo div")
    let buildingType = "", houseDeveloper = "", buildings = "", houses = "", propertyManagement = ""
    xiaoquInfo.forEach(element => {
        let label = element.querySelector("span.xiaoquInfoLabel").innerText;
        let content = element.querySelector("span.xiaoquInfoContent").innerText;
        switch (label) {
            case "建筑类型":
                buildingType = content;
                break;
            case "物业费用":

                break;
            case "物业公司":
                propertyManagement = content;
                break;
            case "开发商":
                houseDeveloper = content;
                break;
            case "楼栋总数":
                buildings = content.replace(/[^0-9]/g, "");
                break;
            case "房屋总数":
                houses = content.replace(/[^0-9]/g, "");
                break;
            default:
                break
        }
    });

    let communityInfo = {
        'infos': [{
            'cityName': cityName
            , 'areaName': areaName
            , 'circleName': circleName
            , 'communityCode': communityCode
            , 'communityName': communityName
            , 'communityUrl': communityUrl
            , 'address': address
            , 'followers': followers
            , 'communityAvgPrice': communityAvgPrice
            // , 'visit30Count': visit30Count
            // , 'buildingYear': buildingYear
            , 'buildingType': buildingType
            , 'buildings': buildings
            , 'houses': houses
            // , 'noun': noun
            // , 'greenRatio': greenRatio
            // , 'parkNum': parkNum
            , 'houseDeveloper': houseDeveloper
            , 'propertyManagement': propertyManagement
            , "pageIndexUrl": circleURL
        }]
    }
    let communityInfoActive = {
        'actives': [{
            'saleType': 1
            , "communityCode": communityCode
            , 'followers': followers
            // , 'visit30Count': visit30Count
        }]
    }
    let overview = {}
    if (communityAvgPrice.length > 0) {
        overview = {
            'overviews': [{
                // "listedNumber": ershoufangListedCnt
                "saleType": 1
                , "communityCode": communityCode
                , "communityAvgPrice": communityAvgPrice === "--" ? null : communityAvgPrice
                // , "totalPriceRange": total_price_range
                // , "unitTypeRange": unit_Type_range
                // , "areaSizeRange": area_size_range
            }],
        }
    }
    let data = {}
    Object.assign(data, communityInfo, communityInfoActive, overview);
    let datajson = JSON.stringify(data);

    sendData("POST", API_POST_DATA, datajson, () => {
        // 查看小区全部在售二手房链接
        // https://sjz.ke.com/ershoufang/c326963149155949/
        dataGet("key_one_step_update", function (object) {
            let is_auto = object["key_one_step_update"]
            if (is_auto === "true") {
                let goodSell_link = document.querySelector("#goodSell > div > a")
                if (goodSell_link) {
                    // window.location.href = goodSell_link.getAttribute("href")
                    window.open(goodSell_link.getAttribute("href"), "_blank");
                    // 小区房源列表自动标识
                    dataSet({"key_one_step_update_listed": "true"})
                }
                // 通知清楚掉一键更新key
                sendMsg({msg: "key_one_step_update"})
                // 关闭掉自己并移除自动标识
                sendCloseTabMessage()
            }
        })
    });
}

let main = function () {
    let element_detail = document.querySelector("#beike > div.xiaoquDetailPage")
    let element_list = document.querySelector("#beike > div.xiaoquListPage")
    // 小区列表
    if (element_list) {
        parseKeListHtml();
    }
    // 小区详情页
    if (element_detail) {
        parseKeDetailHtml();
    }
}

main();