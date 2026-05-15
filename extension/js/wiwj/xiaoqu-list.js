var cur_path = $("div.cur-path-box div.cur-path").prop("innerText").split(">")
var site_name = cur_path[0].replace('\n', '').replace('\t', '').trim()

///////////////////////条件筛选区域///////////////////////////////
// 获取城市区域数据
var areaList = Array.from(document.querySelectorAll("body > div.pxTab > div > div.pxMain_con.block > ul > li:nth-child(1) > div.adrCon > div.quyu.block > ul > a"))
var srtCity = ""
areaList.forEach(element => {
    // 排除掉全部
    var strTitl = element.getAttribute("title") //杭州上城二手房
    var strHref = element.href //https://hz.5i5j.com/ershoufang/
    var strArea = element.innerText //上城
    if(strArea === "全部"){
        srtCity = strTitl.replace("小区二手房","")
    }
    log(strTitl + "  " + strHref + "  " + strArea + "  " + srtCity)
    // TODO 数据入库
})

// 获取区域商圈数据
var circleList = Array.from(document.querySelectorAll("body > div.pxTab > div > div.pxMain_con.block > ul > li:nth-child(1) > div.adrCon > div > dl a"))
var strArea = document.querySelector("body > div.pxTab > div > div.pxMain_con.block > ul > li:nth-child(1) > div.adrCon > div.quyu.block > ul li.new_di_tab_cur").innerText
var circles = []
circleList.forEach(element => {
    // 排除掉全部
    var strTitl = element.getAttribute("title") //杭州上城采荷二手房
    var strHref = element.href //https://hz.5i5j.com/ershoufang/
    var strcircle = element.innerText //采荷
    log(strTitl + "  " + strHref + "  " + strcircle + "  " + strArea + "  " + srtCity)
    // TODO 数据入库
    circle_data = {
        siteName: site_name,
        cityName: srtCity,
        areaName: strArea,
        circleName: strcircle,
        areaCircleName: strArea+strcircle,
        circleHref: strHref,
    }
    circles.push(circle_data)
})

// /////////////////////////小区列表//////////////////////////////
var array_li = Array.from($(document).xpath("/html/body/div[6]/div[1]/div[2]/ul/li"))
var details = []
var create_date = $.format.date(new Date(), "yyyy-MM-dd");
array_li.forEach(element => {
    /////////////////// 左边图片区数据 ///////////////////
    var community_url = $(element).xpath("./div[1]/a").attr("href")
    var community_code = $(element).xpath("./div[1]/a").attr("href").replace(/[^0-9]/g, "")
    var community_image_url = $(element).xpath("./div[1]/a/img").attr('data-src')
    if (community_image_url != undefined) {
        community_image_url = $(element).xpath("./div[1]/a/img").attr("data-src")
    } else {
        community_image_url = $(element).xpath("./div[1]/a/img").attr("src")
    }

    /////////////////// 中间信息区数据 ///////////////////
    var community_name = $(element).xpath("./div[2]/h3").text().replace(/^\s+|\s+$/g,"")

    var sold_last_6months = ""
    var ershoufang_listed_cnt = ""
    var zufang_listed_cnt = ""
    var building_year = ""
    var building_type = ""
    var area_circle_name = ""
    var array_p = Array.from($(element).find("div.listCon > div.listX > p"))
    array_p.forEach(p => {
        var p_class = $(p).find("i").attr("class")
        var p_info = $(p).text().replace(/\s+/g,"")
        switch (p_class) {
            case "infoicon i_01":
                // 近6个月成交 1 套 · 25 套在售 · 0 套在租
                sold_last_6months = p_info.split("·")[0].replace("近6个月成交","").replace(/[^0-9]/g, "")
                ershoufang_listed_cnt = p_info.split("·")[1].replace(/[^0-9]/g, "")
                zufang_listed_cnt = p_info.split("·")[2].replace(/[^0-9]/g, "")
                break;
            case "infoicon i_02":
                // 2020建成 · 板楼   板楼
                if(p_info.includes("·")) {
                    building_year = p_info.split("·")[0].replace(/[^0-9]/g, "")
                    building_type = p_info.split("·")[1].replace(/^\s+|\s+$/g,"")
                } else {
                    if(p_info.includes("建成")){
                        building_year = p_info.replace(/[^0-9]/g, "")
                    } else {
                        building_type = p_info
                    }
                }
                break;
            case "infoicon i_03":
                // 临安滨湖新城
                area_circle_name = p_info
                break;
            case "infoicon i_04":
                // 优选经纪人：俞程                                    在线咨询

            break;
        
            default:
                break;
        }
    })

    /////////////////// 右边价格区数据 ///////////////////
    var community_avg_price = $(element).xpath("./div[2]/div/div/p[1]").text().replace(/^\s+|\s+$/g,"").replace(/[^0-9]/g, "")
    var total_price_range = $(element).xpath("./div[2]/div/div/p[2]").text().replace(/^\s+|\s+$/g,"")

    var detail = {
        "info":{
            "siteName":site_name,
            "communityCode": community_code, 
            "communityUrl":origin + community_url,
            "communityImageUrl": community_image_url, 
            "communityName": community_name, 
            "buildingYear": building_year,
            "buildingType": building_type,
            "areaCircleName": area_circle_name,
            "pageIndexUrl": location.href,
        },
        "statistics":{
            "communityCode": community_code, 
            "totalPriceRangeInc": total_price_range,
            "communityAvgPriceInc": community_avg_price,
            "soldLast6months": sold_last_6months,
            "ershoufangListedCntInc": ershoufang_listed_cnt,
            "zufangListedCntInc": zufang_listed_cnt,
        }
    }
    details.push(detail)
})
if(details.length > 0){
    var communityListedStatistics = { 'statistics': details, 'circles': circles }
	sendData("POST", API_POST_DATA, JSON.stringify(communityListedStatistics), ()=>{
        tip('Get')
        // 判断是否为一键更新
        dataGet("key_one_step_update_xq_result", function (object) {
            let is_auto = object["key_one_step_update_xq_result"]
            if (is_auto === "true") {
                setTimeout(function () {
                    var pageLinks = $("div.pListBox.mar.main div.lfBox.lf div.pageBox div a.cPage")
                    if (pageLinks.length > 0) {
                        var aNextPage = pageLinks[0]
                        if ($(aNextPage).text() == "下一页") {
                            window.location.href = $(aNextPage).attr('href');
                        } else {
                            sendMsg({msg: 'key_one_step_update_xq_result'})
                            sendCloseTabMessage()
                        }
                    } else {
                        sendMsg({msg: 'key_one_step_update_xq_result'})
                        sendCloseTabMessage()
                    }
                }, global_timeout);
            }
        })
    })
}

// setTimeout(function () {
//     $('html, body').animate({
//         scrollTop: $("div.pListBox.mar.main div.lfBox.lf div.pageBox div").offset().top - (Math.random() + 0.2) * 500
//     }, Math.random() * 5000);
// }, global_timeout);
