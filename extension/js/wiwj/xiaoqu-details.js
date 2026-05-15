localStorage.clear()
// 小区详情页
// https://hz.5i5j.com/xiaoqu/100000000002106.html
// 我爱我家杭州 >杭州小区 >拱墅小区 >和睦小区 >和睦新村
// 站点 siteName > 城市 cityName > 区域 areaName  > 商圈 circleName > 小区 communityName
let array_link = Array.from($(document).xpath("/html/body/div[4]/div/div[1]/a"))

let array_link_data = [];
let link_data = {};

array_link.forEach(element => {

    let urlHref = location.origin + $(element).attr("href")
    let urlName = $(element).text()
    link_data = {'urlHref': urlHref, 'urlName': urlName, 'urlType': 1}
    array_link_data.push(link_data)

})

let communityUrls = {'urls': array_link_data}

let cur_path = $("div.cur-path-box div.cur-path").text().split('>')
let site_name = cur_path[0].replace('\n', '').replace('\t', '').trim()
let city_name = cur_path[1].replace('\n', '').replace('\t', '').replace('小区', '').trim()
let area_name = cur_path[2].replace('\n', '').replace('\t', '').replace('小区', '').trim()
let circle_name = cur_path[3].replace('\n', '').replace('\t', '').replace('小区', '').trim()
let community_name = cur_path[4].replace('\n', '').replace('\t', '').trim()
localStorage.setItem("circle_name", circle_name);
localStorage.setItem("community_name", community_name);
let community_url = paths;
let community_code = paths.replace(/[^0-9]/g, "");
localStorage.setItem("community_code", community_code);
// 浙江省 杭州市 拱墅区 德苑路 3号
let address = $("div.rent-top.fl a").text()
// 已有6人关注
let followers = $("div.rent-topright-box p").text().replace('已有', '').replace('人关注', '').trim()
// 小区均价<span>36091</span><label>元/m²</label>
let community_avg_price = $("div.xqjprice div.junjia.fl span").text() == '暂无均价' ? 0 : $("div.xqjprice div.junjia.fl span").text()
let community_details_part01_lis = $("div.xqfangs.detail_bor_bottom li")
// 近30日带看：34次
let visit_30_count = community_details_part01_lis[0].innerText.replace("近30日带看：", "").replace("次", "").trim();
// 建筑年代：2019年
// 无年代处理
let building_year = null;
if (community_details_part01_lis >=3 ){
  building_year = community_details_part01_lis[2].innerText.replace(/[^0-9]/g, "");
}
// 建筑类型：塔楼
let building_type
if (community_details_part01_lis.length > 3) {
    building_type = community_details_part01_lis[3].innerText.replace("建筑类型：", "").trim()
}
// 二手房源(135) 总价： 130-400万 户型：一居、二居、三居 面积：32.55-96.36㎡
let sale_houses = $("div.sale_houses.detail_bor_bottom")
let sale_houses_array = [];
let sale_houses_mm = {};
let sale_houses_zl = {};
for (let index = 0; index < sale_houses.length; index++) {
    const element = sale_houses[index];
    let sale_houses_info = element.innerText.split("\n")
    let house_type = sale_houses_info[0]
    let numbers = house_type.replace(/[^0-9]/g, "");
    // if (numbers > 0) {
    let total_price_range = ""
    let sale_type = ""
    let unit_Type_range = ""
    let area_size_range = ""
    // fix:只有房源没有户型面积的情况
    if (sale_houses_info.length > 2) {
        unit_Type_range = sale_houses_info[2].replace("户型：", "").trim();
        area_size_range = sale_houses_info[3].replace("面积：", "").trim();
    }
    if (house_type.includes("二手房源")) {
        sale_type = 1 // 0:租赁；1:买卖
        total_price_range = sale_houses_info[1].replace("总价：", "").trim();
        sale_houses_mm = {
            "listedNumber": numbers
            , "saleType": sale_type
            , "communityCode": community_code
            , "communityAvgPrice": community_avg_price
            , "totalPriceRange": total_price_range
            , "unitTypeRange": unit_Type_range
            , "areaSizeRange": area_size_range
        }
        sale_houses_array.push(sale_houses_mm)
    } else {
        sale_type = 0 // 0:租赁；1:买卖
        total_price_range = sale_houses_info[1].replace("租金：", "").trim();
        if (numbers > 0) {
            sale_houses_zl = {
                "listedNumber": numbers
                , "communityCode": community_code
                , "saleType": sale_type
                , "totalPriceRange": total_price_range
                , "unitTypeRange": unit_Type_range
                , "areaSizeRange": area_size_range
            }
            sale_houses_array.push(sale_houses_zl)
        }
    }
    // }
}

let buildings = 0
let houses = 0
let noun = 0
let green_ratio = 0
let park_num = ""
let house_developer = ""
let property_management = ""
let xqsaleinfo_lis = $("div.detail-main div.xqsaleinfo li")
for (let index = 0; index < xqsaleinfo_lis.length; index++) {
    const element = xqsaleinfo_lis[index];
    const ele_contents = element.innerText.split("\n");
    switch (ele_contents[0]) {
        case "楼栋总数":
            buildings = ele_contents[1].replace(/[^0-9]/g, "");
            break;
        case "房屋总数":
            houses = ele_contents[1].replace(/[^0-9]/g, "");
            break;
        case "容积率":
            noun = ele_contents[1]
            break;
        case "绿化率":
            green_ratio = ele_contents[1].replace(/[^0-9]/g, "")
            break;
        case "停车位":
            park_num = ele_contents[1]
            break;
        case "开发商":
            house_developer = ele_contents[1]
            break;
        case "物业":
            property_management = ele_contents[1]
            break;
        default:
            break;
    }
}

let saleHouses = {'overviews': sale_houses_array}
let communityInfo = {
    'infos': [{
        'siteName': site_name
        , 'cityName': city_name
        , 'areaName': area_name
        , 'circleName': circle_name
        , "communityCode": community_code
        , 'communityName': community_name
        , 'communityUrl': origin + community_url
        , 'address': address
        , 'followers': followers
        , 'communityAvgPrice': community_avg_price
        , 'visit30Count': visit_30_count
        , 'buildingYear': building_year
        , 'buildingType': building_type
        , 'buildings': buildings
        , 'houses': houses
        , 'noun': noun
        , 'greenRatio': green_ratio
        , 'parkNum': park_num
        , 'houseDeveloper': house_developer
        , 'propertyManagement': property_management
    }]
}
let communityInfoActive = {
    'actives': [{
        'saleType': 1
        , "communityCode": community_code
        , 'followers': followers
        , 'visit30Count': visit_30_count
    }]
}
let data = {}
Object.assign(data, communityInfo, saleHouses, communityInfoActive, communityUrls);

let datajson = JSON.stringify(data);
sendData("POST", API_POST_DATA, datajson, () => {
    dataGet("key_one_step_update", function (object) {
        let is_auto = object["key_one_step_update"]
        if (is_auto === "true") {
            // 打开小区房源列表页
            let element_link = document.querySelector("body > div.main.container > div.details-view.clear > div.content.fr > div:nth-child(3) > div > a")
            let count = element_link.innerText.replace(/[^0-9]/g, "")
            if (count > 0) {
                window.open(element_link.getAttribute("href"))
                // 小区房源列表自动标识
                dataSet({"key_one_step_update_listed": "true"})
            }
            // 打开小区搜索页面
            window.open(`${location.origin}/xiaoqu/_${community_name}?zn=${community_name}`, "_blank")
            // 小区列表自动标识
            dataSet({"key_one_step_update_xq_result": "true"})
            // 通知清楚掉一键更新key
            sendMsg({msg: "key_one_step_update"})
            // 关闭掉自己并移除自动标识
            sendCloseTabMessage()
        }
    })
});

//TODO 一键透视功能
//1、透视详情页数据
//2、透视房源列表页数据
//3、透视小区列表页数据
//4、关闭页面