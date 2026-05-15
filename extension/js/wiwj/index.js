// 5i5j 首页房源
// alert("index")
// 推荐二手房
// link ------> /ershoufang/91097384.html
// link ------> 91097384
// link ------> https://aihome.aihome365.cn/2022/06/160f5f4f-e4b9-4e54-a7ce-bdc4e1870355.jpg?x-oss-process=style/P7
// link ------> 拱墅・三塘
// link ------> 万和玺园
// link ------> 3室2厅・89.12㎡
// link ------> 540万
var ershou_tuijian_list = Array.from($(document).xpath('//*[@id="recommendSaleDiv"]/li'))
var create_date = $.format.date(new Date(), "yyyy-MM-dd");
var details = []
ershou_tuijian_list.forEach(element => {
    var house_url = $(element).xpath('./a').attr('href')
    var house_code = house_url.replace(/[^0-9]/g, "");
    fang_url = origin + house_url
    var house_image_url = $(element).xpath('./div[1]/img').attr('src')
    var circle_name = $(element).xpath('./div[2]/p[1]').text()
    circle_name = circle_name.split('・')[1]
    var community_name = $(element).xpath('./div[2]/p[2]').text()
    var unit_type = $(element).xpath('./div[2]/p[3]').text().split('・')[0]
    var area_size = $(element).xpath('./div[2]/p[3]').text().split('・')[1].replace('㎡', '')
    var total_price = $(element).xpath('./div[2]/p[4]').text().replace('万', '')
    var detail = {
        "siteName":siteName,
        "houseCode":house_code,
        "houseUrl": fang_url, 
        "houseImageUrl": house_image_url, 
        "unitType": unit_type, 
        "areaSize": area_size, 
        "circleName": circle_name, 
        "communityName": community_name, 
        "status": 1,
        "totalPrice": total_price, 
        "indexRecommended": 1,
        "createDate": create_date
    }
    details.push(detail)
});
if(details.length > 0){
    var communityListeds = { 'communityListeds': details }
	sendData("POST", API_POST_DATA, JSON.stringify(communityListeds), tip("Got!"))
}
// 品质租房
var zufang_tuijian_list = Array.from($(document).xpath('//*[@id="recommendRentDiv"]/li'))
zufang_tuijian_list.forEach(element => {
    // log("link ------> " + $(element).xpath('./a').attr('href'))
    // log("link ------> " + $(element).xpath('./div[1]/img').attr('src'))
    // log("link ------> " + $(element).xpath('./div[2]/p[1]').text())
    // log("link ------> " + $(element).xpath('./div[2]/p[2]').text())
    // log("link ------> " + $(element).xpath('./div[2]/p[3]').text())
    // log("link ------> " + $(element).xpath('./div[2]/p[4]').text())
});

// 推荐小区