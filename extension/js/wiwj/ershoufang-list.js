// 同小区在售房源列表页 $(document).xpath("").text()
// https://hz.5i5j.com/xq-ershoufang/100000000002106/
// 银树湾
var WIWJ_LIST_RETRY_LIMIT = 60;
waitAndRunMain(0);

function waitAndRunMain(retryCount) {
  if (main_func()) return;
  if (retryCount >= WIWJ_LIST_RETRY_LIMIT) {
    if (document.body && document.body.innerText.includes("请求点击页面或移动鼠标以完成验证")) {
      tip("我爱我家需要先完成页面验证，验证后刷新页面再采集");
    }
    return;
  }
  setTimeout(function () {
    waitAndRunMain(retryCount + 1);
  }, 1000);
}

function main_func() {
  let array_li = [];
  let communityCode = "";
  let communityListeds = {};
  let totalListed = 0
  if ($("div.jjr_show.clear.no-jjr").length > 0) {
    // log("有小区")
    // 小区名链接
    // <a target="_blank" onmousedown="_trackData.push(['addaction','PC_(HZ)_同小区在售房源','小区名点击']);"
    // href="/xiaoqu/100000000043933.html">明熙府                                    </a>
    // let link_href = document.querySelector("body > div.pListBox.mar > div.lfBox.lf > div.jjr_show.clear.no-jjr > div > div.jjr_name.lf > h1 > strong > a").getAttribute("href")
    // 小区详情链接
    // <a td-trace="tracetd_bi" tdeventid="二手房_列表页_展位小区" tdjson="{&quot;content&quot;:&quot;100000000043933&quot;}"
    // target="_blank" onmousedown="_trackData.push(['addaction','PC_(HZ)_同小区在售房源','小区详情点击']);"
    // href="/xiaoqu/100000000043933.html" rel="nofollow">小区详情 &gt;</a>
    let str_tdjson = document.querySelector("body > div.pListBox.mar > div.lfBox.lf > div.jjr_show.clear.no-jjr > div > div.jjr_xq.rf > a").getAttribute("tdjson")
    if(str_tdjson.length>0){
      let tdjson = JSON.parse(str_tdjson)
      communityCode = tdjson.content
    }
    // 挂牌数
    let total_result = document.querySelector("body > div.pListBox.mar > div.lfBox.lf > div.jjr_show.clear.no-jjr > div > ul > li:nth-child(2) > p:nth-child(2)").innerText
    let total_info = document.querySelector("body > div.pListBox.mar > div.lfBox.lf > div.total-paixu.clear > div > span").innerText
    console.log(total_result.replace(/[^0-9]/g, "") + " " + total_info)
    if(total_info.length > 0){
      totalListed = total_info
    } else if(total_result.length > 0) {
      totalListed = total_result.replace(/[^0-9]/g, "")
    }
    // 房源列表 li
    array_li = findListingItems(true);
  } else {
    // log("无小区")
    array_li = findListingItems(false);
    if (array_li.length === 0) {
      return false;
    }
    // 获取商圈数据
    let circles = fetchCircle();
    if (circles.length > 0) {
      communityListeds['circles'] = circles;
    }
  }

  // 获取列表数据
  if (array_li.length > 0) {
    let details = fetchCell(array_li);
    if (details.length > 0) {
      communityListeds['listedList'] = details;
    }
  }
  // 有数据就发送到远程
  if (Object.keys(communityListeds).length > 0) {
    if (paths.includes("xq-ershoufang")) {
      sendData("POST", API_POST_DATA, JSON.stringify(communityListeds), function () {
        // 获取小区房源数据获取进度
        getJSON(API_GET_NOW_LIST, {"communityCode": communityCode})
          .then(resData => {
            let body = JSON.parse(resData);
            let insertCount = body.data;
            let gap = totalListed - insertCount;
            showOptionBar(totalListed, insertCount, gap);
            // 如果gap < 0;小区挂牌房源全部获取后，指示后台开始统计小区数据。
            if (gap <= 0) {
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
            }
          })
          .catch(error => {
            throw Error(error);
          });
        // 是否一键更新数据
        dataGet("key_one_step_update_listed", function (object) {
          let is_auto = object["key_one_step_update_listed"]
          if (is_auto === "true") {
            //翻页
            setTimeout(function () {
              let pageLinks = $("div.pListBox.mar div.lfBox.lf div.pageBox div.pageSty.rf a.cPage")
              if (pageLinks.length > 0) {
                let aNextPage = pageLinks[0]
                if ($(aNextPage).text() == "下一页") {
                  window.location.href = $(aNextPage).attr('href');
                } else {
                  sendMsg({msg: 'key_one_step_update_listed'})
                  sendCloseTabMessage()
                }
              } else {
                sendMsg({msg: 'key_one_step_update_listed'})
                sendCloseTabMessage()
              }
            }, global_timeout);
          }
        });
      })
    } else {
      sendData("POST", API_POST_DATA, JSON.stringify(communityListeds), tip("Get!"))
    }
    return true;
  }
  return false;
}

function findListingItems(hasCommunityCard) {
  let oldPath = hasCommunityCard ? "/html/body/div[6]/div[1]/div[3]/ul/li" : "/html/body/div[6]/div[1]/div[2]/ul/li";
  let items = Array.from($(document).xpath(oldPath));
  if (items.length > 0) return items;

  return Array.from(document.querySelectorAll("li")).filter(function (item) {
    let link = item.querySelector('a[href*="/ershoufang/"]');
    if (!link) return false;
    let href = link.getAttribute("href") || "";
    let text = item.innerText || "";
    return /\/ershoufang\/\d+/.test(href) && text.includes("万") && (text.includes("平米") || text.includes("㎡"));
  });
}
// 获取列表页中列表的数据
function fetchCell(array_li) {
    let details = []
    let cur_path = $("div.cur-path-box div.cur-path").text().split('>')
    let site_name = cur_path[0].replace('\n', '').replace('\t', '').trim()
    let city_name = cur_path[1].replace('\n', '').replace('\t', '').trim()
    let create_date = $.format.date(new Date(), "yyyy-MM-dd");
    array_li.forEach(element => {
        let tag_now_li = $(element).xpath("./div/div").text()
        if (tag_now_li.includes("推荐新房")) {
            log("新房跳过")
        } else {
            // 链接地址 href="/ershoufang/90669403.html"
            let fang_url = $(element).xpath("./div[1]/a").attr('href') || ""
            if (!fang_url) return;
            let house_code = fang_url.replace(/[^0-9]/g, "");
            // 图片地址 src="https://aihome.aihome365.cn/2021/03/761f95c6-6d69-430f-8f5e-ce5c72e6e549.jpg?x-oss-process=style/P7"
            let img_src = $(element).xpath("./div[1]/a/img").attr('src')
            let img_data_src = $(element).xpath("./div[1]/a/img").attr('data-src')
            if (img_data_src != undefined) {
                img_src = img_data_src
            }
            // 房源标题 新出小户型满五年，不靠高架马路，闹中取静，视野采光无遮挡
            let title = $(element).xpath("./div[2]/h3/a").text()
            // 1室1厅1卫  ·  39.67  平米  ·  南  ·  高楼层/7层  ·  简装
            let house_info_node = $(element).xpath("./div[2]/div[1]/p[1]")
            if (!house_info_node || !house_info_node[0]) return;
            let house_info = house_info_node[0].innerText.replace(/\s+/g, "")
            let house_info_parts = house_info.split("·")
            if (house_info_parts.length < 4) return;
            let unit_type = house_info_parts[0]
            let area_size = house_info_parts[1].replace("平米", "")
            let orientation = house_info_parts[2]
            let floor = house_info_parts[3]
            let building_floor_Level = ""
            let building_floors = ""
            if (floor.includes("/")) {
                // 高楼层/中楼层/低楼层
                building_floor_Level = floor.split("/")[0]
                building_floors = floor.split("/")[1].replace(/[^0-9]/g, "");
            }
            let decorate = house_info_parts[4]
            // 吉庆院
            let xq_name = $(element).xpath("./div[2]/div[1]/p[2]/a[1]").text()
            // 拱宸桥
            let c_name = $(element).xpath("./div[2]/div[1]/p[2]")
            c_name = c_name[0].innerText.replace(/\s+/g, "").replace(xq_name, "");
            // '/xiaoqu/100000000004234.html'
            let xq_url = $(element).xpath("./div[2]/div[1]/p[2]/a[1]").attr("href") || ""
            if (!xq_url) return;
            let community_code = xq_url.replace(/[^0-9]/g, "");
            localStorage.setItem("community_code", community_code);
            // 3  人关注 · 近30天带看  0  次  ·  1年前发布
            let active = $(element).xpath("./div[2]/div[1]/p[3]").text().replace(/\s+/g, "")
            let followers = active.split("·")[0].replace(/[^0-9]/g, "");
            let visit30_count = active.split("·")[1].replace("近30天带看", "").replace("次", "");
            let listed_time = active.split("·")[2];
            let datetime = new Date()
            if (listed_time == '今天发布') {
                listed_time = $.format.date(datetime, "yyyy-MM-dd")
            } else if (listed_time == '昨天发布') {
                let yesterday = datetime.setDate(datetime.getDate() - 1)
                datetime = new Date(yesterday)
                listed_time = $.format.date(datetime, "yyyy-MM-dd")
            }
            // 标签
            let tags_span = Array.from($(element).xpath("./div[2]/div[2]/span"))
            let tags = ""
            tags_span.forEach(ele => {
                tags = tags + ele.innerText + " ";
            });
            // 总价 143万
            let total_price = $(element).xpath("./div[2]/div[1]/div/p[1]").text().replace(/[^0-9]/g, "")
            // 单价 36047元/m²
            let unit_price = $(element).xpath("./div[2]/div[1]/div/p[2]").text().replace(/[^0-9]/g, "")
            let detail = {
                "siteName": site_name,
                "houseCode": house_code,
                "houseUrl": origin + fang_url,
                "houseImageUrl": img_src,
                "houseTitle": title,
                "unitType": unit_type,
                "areaSize": area_size,
                "orientation": orientation,
                "floor": floor,
                "buildingFloorLevel": building_floor_Level,
                "buildingFloors": building_floors,
                "decorate": decorate,
                "circleName": c_name,
                "communityName": xq_name,
                "communityUrl": xq_url,
                "communityCode": community_code,
                "followers": followers,
                "recent30Visits": visit30_count,
                "listedDate": listed_time,
                "tags": tags,
                "status": 1,
                "totalPrice": total_price,
                "unitPrice": unit_price,
                "createDate": create_date
            }
            details.push(detail)
        }
    });
    return details;
}

// 房源查询条件数据（商圈数据）
function fetchCircle() {
  // 非小区房源列表页获取商圈数据
  let circles = [];
  if (!paths.includes("xq-ershoufang")) {
    ///////////////////////条件筛选区域///////////////////////////////
    // 获取城市区域数据
    let areaList = Array.from(document.querySelectorAll("body > div.pxTab > div > div.pxMain_con.block > ul > li:nth-child(1) > div.adrCon > div.quyu.block > ul > a"))
    let srtCity = "";

    areaList.forEach(element => {
      // 排除掉全部
      let strTitl = element.getAttribute("title") //杭州上城二手房
      let strHref = element.href //https://hz.5i5j.com/ershoufang/
      let strArea = element.innerText //上城
      if (strArea === "全部") {
        srtCity = strTitl.replace("小区二手房", "")
      }
    })

    // 获取区域商圈数据
    let circleList = Array.from(document.querySelectorAll("body > div.pxTab > div > div.pxMain_con.block > ul > li:nth-child(1) > div.adrCon > div > dl a"))
    let strArea = document.querySelector("body > div.pxTab > div > div.pxMain_con.block > ul > li:nth-child(1) > div.adrCon > div.quyu.block > ul li.new_di_tab_cur").innerText
    circleList.forEach(element => {
      // 排除掉全部
      let strTitl = element.getAttribute("title") //杭州上城采荷二手房
      let strHref = element.href //https://hz.5i5j.com/ershoufang/
      let strcircle = element.innerText //采荷
      circle_data = {
        'siteName': "我爱我家" + srtCity.replace("二手房", ""),
        'cityName': srtCity.replace("二手房", ""),
        'areaName': strArea,
        'circleName': strcircle,
        'areaCircleName': strArea + strcircle,
        'circleHref': strHref,
      }
      circles.push(circle_data)
    })
  }
  return circles;
}

// 拼接信息王页面底部插入获取数据进度
function showOptionBar(totalListed, insertCount, gap) {
  // 当前页
  // let currentPage = document.querySelector("body > div.pListBox.mar > div.lfBox.lf > div.pageBox > div.pageSty.rf > a.cur")
  // 第一页 上一页 下一页
  // let cPage = document.querySelector("body > div.pListBox.mar > div.lfBox.lf > div.pageBox > div.pageSty.rf > a.cPage")
  let pageDiv = document.querySelector("body > div.pListBox.mar > div.lfBox.lf > div.pageBox > div.pageSty.rf")

  var div = document.createElement('div');
  div.className = "container";
  div.style = "position: fixed;height: 2rem;width: 100%;right: 0px;bottom: 0;padding:0.5rem;z-index: 999;background-color: #0066ff;text-align: center";
  div.innerHTML = `<div style="align-items: center" class="main">
    共<span style="color: white">${totalListed}套</span>正在出售，今日已透视<span style="color: white">${insertCount}套</span>，${gap === 0 ? "已完成透视" : "继续透视"}${pageDiv===null?"":pageDiv.outerHTML}
    <div>`
  $("body").append(div);
}
