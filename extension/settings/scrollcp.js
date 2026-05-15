/*
$scrollcp(selector: string, options: {
    url: string,
    data: object,
})
*/
(function (win) {
    function Scroll(id, options) {
        this.containerSelector = id;
        this.ulId = 'ul-box';
        this.threshold = 50;        //滚动阀值
        this.url = options.url;
        this.data = options.data;
        this.cache = [];            //缓存dom节点,用于懒加载
        this.isFetching = false;
    }

    Scroll.prototype.init = function () {
        var div = document.createElement('div');
        var ul = document.createElement('table'); // ul -> table
        ul.className = "table table-striped table-hover table-bordered border-primary"
        ul.id = this.ulId;
        div.appendChild(ul);
        var container = document.querySelector(this.containerSelector);
        container.appendChild(div);

        this.initStyle();
        this.addBtnSearchClick();
        this.addUpdateDaysBtnGroupClick();

        var name = localStorage.getItem("input-name");
        if(name !== null){
            $('#comm-name').val(name)
            this.data.name = name;
        }

        let fromCurrent = localStorage.getItem("current");
        if (fromCurrent > 1) {
            this.data.current = fromCurrent;
        }

        let days = localStorage.getItem("days");
        if (days !== null) {
            this.data.days = days
            var updateDaysBtnGroup = $('#updateDaysBtnGroup').get(0)
            $(updateDaysBtnGroup).ready(function(){
                log($(`#updateDaysBtnGroup .btn[data-item="${days}"]`))
                $("#updateDaysBtnGroup .btn-primary").removeClass('btn-primary')
                $(`#updateDaysBtnGroup .btn[data-item="${days}"]`).addClass('btn-primary')
            })
        }

        this.fetchData(() => {
            // this.handleScroll();
            // this.startLazyLoad();
        });
    }

    Scroll.prototype.fetchData = function (callback) {
        getJSON(this.url, this.data)
            .then(resData => {
                var body = JSON.parse(resData);
                $('.table').empty();
                $('#page-footer').empty();
                $('#resultEmpty').empty();
                if (body.data.pages >= this.data.current) {
                    $('#result').show();
                    var ul = document.getElementById(this.ulId); // ul -> table
                    var list = this.createList(body.data.records);
                    // this.updateCache(list);
                    this.gotoPerspectiveClick(list)
                    this.createFooter(body.data);
                    ul.appendChild(list);
                    this.isFetching = false;
                    if (callback) {
                        callback.call(this, body);
                    }
                    var objs = Array.from(document.getElementsByClassName("inp-price"))
                    var context = this;
                    objs.forEach(element => {
                        // 点击查看价格趋势图标
                        once('click', element, function () {
                            // console.log(element.getAttribute("inp"));
                            localStorage.setItem("p", element.getAttribute("inp"));
                            localStorage.setItem("n", element.getAttribute("data-name"));
                            localStorage.setItem("s", element.getAttribute("data-site"));
                            localStorage.setItem("u", element.getAttribute("data-url"));
                            localStorage.setItem("current", context.data.current);
                            window.location.href = "chart.html";
                        });
                    });
                } else {
                    $('#result').hide();
                    var emptydiv = document.getElementById('resultEmpty')
                    emptydiv.innerHTML = `
                        <div class="empty">
                            <div class="empty-img"><img src="/img/undraw_printing_invoices_5r4r.svg" height="128"  alt=""></div>
                            <p class="empty-title">关心的小区还没价格记录</p>
                            <p class="empty-subtitle text-muted">
                                快来为您心仪的小区创建第1条记录
                            </p>
                            <div class="col-12 row row-cards">
                                <div class="empty-action col-lg-3"></div>
                                <div class="empty-action col-lg-3">
                                    <a href="https://www.5i5j.com/" target="_black" class="btn btn-primary btn-newdata">
                                    <!-- Download SVG icon from http://tabler-icons.io/i/plus -->
                                    <svg xmlns="http://www.w3.org/2000/svg" class="icon" width="24" height="24" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                                    我爱我家
                                    </a>
                                </div>
                                <div class="empty-action col-lg-3">
                                    <a href="https://www.ke.com/" target="_black" class="btn btn-primary btn-newdata">
                                    <!-- Download SVG icon from http://tabler-icons.io/i/plus -->
                                    <svg xmlns="http://www.w3.org/2000/svg" class="icon" width="24" height="24" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                                    贝壳找房
                                    </a>
                                </div>
                                <div class="empty-action col-lg-3"></div>
                            </div>
                        </div>
                    `
                }
            })
            .catch(error => {
                throw Error(error);
            });
    }

    Scroll.prototype.createList = function (data) {
        var today = new Date();
        todayYear = today.getFullYear();

        var { pinyin, customPinyin } = pinyinPro;
        customPinyin({ 塘栖: 'tang xi', });
        customPinyin({ 环北市场: 'huanbeiguangchang', });

        var fragment = document.createDocumentFragment();
        var thead = document.createElement('thead');
        thead.id = 'thead';
        thead.innerHTML = `
                <tr>
                    <th class='text-center align-middle bg-green-lt' id="code">编号</th>
                    <th class='text-center align-middle bg-green-lt' style="width:95px">版块</th>
                    <th class='text-center align-middle bg-green-lt' style="width:135px">小区名</th>
                    <th class='text-center align-middle bg-green-lt' style="width:80px">挂牌均价</th>
                    <th class='text-center align-middle bg-green-lt' style="width:65px">关注人数</th>
                    <th class='text-center align-middle bg-green-lt' style="width:80px">近30天带看</th>
                    <th class='text-center align-middle bg-green-lt' style="width:70px">楼幢/户数</th>
                    <th class='text-center align-middle bg-green-lt' style="width:120px">总价/面积</th>
                    <th class='text-center align-middle bg-green-lt' style="width:65px">建筑年代</th>
                    <th class='text-center align-middle bg-green-lt' style="width:100px"></th>
                </tr>
            `;
        fragment.appendChild(thead);
        var tbody = document.createElement('tbody');
        tbody.id = 'tbody';
        data.forEach(function (list) {
            var li = document.createElement('tr');// li -> tr
            li.className = 'my-list m-0';
            li.id = `${list.communityCode}`;
            // 计算房龄
            var buildingYears = "";
            if (isNotEmpty(list.buildingYear)) {
                buildingYears = todayYear - list.buildingYear
            }
            // 获取价格的列表页地址
            var circleNameAutoURL = null
            if (isNotEmpty(list.circleName)) {
                let circleNamePinyin = pinyin(list.circleName, {toneType: 'none'});
                circleNamePinyin = circleNamePinyin.replace(/\s+/g, "");
                circleNameAutoURL = 'https://' + getDomainFromUrl(list.communityUrl) + '/xiaoqu/' + circleNamePinyin + '/'
            }

            // 计算距离当前数据更新市场
            var updateInfo = "-"
            if(list.updateTime){
                var gap_days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(list.updateTime).setHours(0, 0, 0, 0)) / 1000 / 60 / 60 / 24)
                if(gap_days == 0){
                    updateInfo = "今日更新"
                } else if(gap_days == 1){
                    updateInfo = "昨日更新"
                } else {
                    updateInfo = gap_days + '天前更新'
                }
            }
            li.innerHTML = `
                <td class="text-center text-muted text-nowrap" id="code"><img class='my-img' data-src=${list.id}/>${list.id}</td>
                <td class="border border-primary text-center text-muted text-nowrap fs-6">
                    ${list.siteName}
                    <br>
                    ${list.areaName == null || list.areaName == ""? "":list.areaName}
                </td>
                <td class="border border-primary text-center">
                    <a href="${list.communityUrl}" target="_blank" class="pe-auto">${list.communityName}</a>
                    <br>
                    ${circleNameAutoURL===null?
                            ""
                            :`<a href="${circleNameAutoURL}" target="_blank" class="pe-auto fs-6">${list.circleName}</a>`}
                </td>
                <td class="border border-primary text-center text-red">
                    <span id="inp-price" inp="${list.communityCode}" 
                        data-name="${isNotEmpty(list.circleName) ? list.circleName + "-" + list.communityName : list.communityName}" 
                        data-site="${list.siteName}" 
                        data-url="${list.communityUrl}"
                        class="inp-price cursor-pointer" aria-label="Button">
                        ￥${(list.communityAvgPrice == null || list.communityAvgPrice == 0) ? "-" : list.communityAvgPrice}
                        <svg xmlns="http://www.w3.org/2000/svg" class="icon icon-tabler icon-tabler-trending-up" width="24" height="24" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"></path><polyline points="3 17 9 11 13 15 21 7"></polyline><polyline points="14 7 21 7 21 14"></polyline></svg>
                    <br/>
                    <span class="fs-6">${(list.listedNumber == null || list.listedNumber == 0) ? "-" : list.listedNumber+"套"}</span>
                    </span>
                </td>
                <td class="border border-primary text-center text-muted">${list.followers == null || list.followers == 0 ? "-" : list.followers}</td>
                <td class="border border-primary text-center text-muted">${list.visit30Count == null || list.visit30Count == 0 ? "-" : list.visit30Count}</td>
                <td class="border border-primary text-center text-muted">
                    ${list.buildings == null || list.buildings == "" ? "-" : list.buildings}<br/>${list.houses == null ? "-" : list.houses}
                </td>
                <td class="border border-primary text-center text-muted">
                    ${list.totalPriceRange == null || list.totalPriceRange == "" ? "-" : list.totalPriceRange}
                    <br/>
                    ${list.areaSizeRange == null || list.areaSizeRange == "" ? "-" : list.areaSizeRange}
                </td>
                <td class="border border-primary text-center text-muted">
                    ${list.buildingYear == null || list.buildingYear == "" ? "-" : list.buildingYear}<br/><span class="badge bg-blue">${buildingYears}</span>
                </td>
                <td class="border border-primary text-center">
                    <a href="${list.communityUrl}" target="_blank" class="pe-auto update-link btn btn-sm btn-ghost-success w-80 fs-5">一键更新</a><br/>
                    <span class="fs-6">${updateInfo}</span>
                </td>
            `;
            tbody.appendChild(li);
        });
        fragment.appendChild(tbody);
        return fragment;
    }

    Scroll.prototype.createFooter = function (data) {
        var context = this;
        var options = {
            currentPage: data.current,
            totalPages: data.pages,
            numberOfPages: 10,
            bootstrapMajorVersion: 5,
            itemContainerClass: function (type, page, current) {
                return (page === current) ? "page-item active" : "page-item";
            },
            itemContentClass: function (type, page, current) {
                return "page-link";
            },
            onPageClicked: function (e, originalEvent, type, page) {
                context.data.current = page;
                localStorage.setItem("current", context.data.current);
                context.fetchData();
            }
        }

        $('#page-footer').bootstrapPaginator(options);
    }
    // Go按钮事件
    Scroll.prototype.addBtnSearchClick = function () {
        var context = this;
        var btnSearch = $('#btn-search').get(0)
        btnSearch.addEventListener('click', function fn(e) {
            var name = $('#comm-name').val()
            localStorage.setItem("input-name", name)
            // if(name.length>0){
            context.data.current = 1;
            context.data.name = name;
            context.fetchData();
            // }
        }, false);
    }
    // 更新日数按钮事件
    Scroll.prototype.addUpdateDaysBtnGroupClick =function()  {
        var context = this;
        var updateDaysBtnGroup = $('#updateDaysBtnGroup').get(0)
        $(updateDaysBtnGroup).on('click','.btn', function (e) {
            var item = $(this).data('item');
            $("#updateDaysBtnGroup .btn-primary").removeClass('btn-primary')
            $(this).addClass('btn-primary')
            log(item)
            switch (item) {
                case -1:
                    context.data.days = -1;
                    break;
                case 0:
                    context.data.days = 0;
                    break;
                case 1:
                    context.data.days = 1;
                    break;
                case 7:
                    context.data.days = 7;
                    break;
                case 15:
                    context.data.days = 15;
                    break;
                case 30:
                    context.data.days = 30;
                    break;
                default:
                    break;
            }
            localStorage.setItem("days", context.data.days);
            context.data.current=1;
            log(context.data);
            context.fetchData();
        })
    }

    Scroll.prototype.handleScroll = function () {
        var context = this;
        window.onscroll = throttle(function () {
            if (isReachBottom(context.threshold) && !context.isFetching) {
                context.isFetching = true;
                context.data.current++;
                context.fetchData();
            }
            context.startLazyLoad();
        }, 100);
    }

    Scroll.prototype.startLazyLoad = function () {
        this.cache.forEach(function (item) {
            if (isVisible(item.id)) {
                var imgNode = item.img;
                const src = `https:${imgNode.dataset.src}`;

                var img = new Image();
                img.onload = function () {
                    imgNode.src = src;
                    imgNode.style.opacity = 1;
                }
                img.src = src;
            }
        });
    }

    Scroll.prototype.updateCache = function (node) {
        var list = node.querySelectorAll('.my-list');
        var cache = this.cache = [];
        list.forEach(function (item) {
            cache.push({
                id: item.id,
                img: item.querySelector('.my-img'),
                node: item
            })
        });
    }

    Scroll.prototype.initStyle = function () {
        var style = document.createElement('style');
        style.setAttribute('type', 'text/css');
        style.innerHTML = `
            body {
                margin: 0;
            }
            #ul-box {
                padding: 5px;
                table-layout:fixed;
            }
            .my-list {
                height: 45px;
                padding: 0px;
            } 
            .my-img {
                height: 0px;
                width: 0px;
            }
            #code {
                display: none;
            }
        `;
        document.head.appendChild(style);
    }
    // 点击一键更新事件
    Scroll.prototype.gotoPerspectiveClick = function (node) {
        var list = node.querySelectorAll('.update-link');
        list.forEach(function (item) {
            item.addEventListener("click", function(){
                dataSet({"key_one_step_update" : "true"})
            });
        })
    }

    function isVisible(id) {
        var target;
        var offsetTop;
        var offsetHeight;
        var scrollTop;
        var clientHeight;

        target = document.getElementById(id);
        offsetTop = target.offsetTop;
        offsetHeight = target.offsetHeight;
        scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
        clientHeight = document.documentElement.clientHeight || document.body.clientHeight;

        return offsetTop < clientHeight + scrollTop && offsetTop + offsetHeight > scrollTop;
    }

    function isReachBottom(threshold) {
        var scrollTop;
        var clientHeight;
        var bodyHeight;

        scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
        clientHeight = document.documentElement.clientHeight || document.body.clientHeight;
        bodyHeight = document.body.offsetHeight;

        return scrollTop + clientHeight >= bodyHeight - threshold;
    }

    function throttle(func, delay) {
        var time = null;
        return function () {
            var args = [].slice.call(arguments);
            var context = this;
            if (!time) {
                time = setTimeout(function () {
                    func.apply(context, args);
                    time = null;
                }, delay);
            }
        }
    }

    function getJSON(url, json) {
        return window.localGetJSON(url, json);
    }

    function getUrlQuery(object) {
        var query;
        for (const key in object) {
            const param = `${key}=${object[key]}`;
            if (!query) {
                query = param;
                continue;
            }
            query += `&${param}`
        }
        return query;
    }

    function scrollcp(selector, options) {
        (new Scroll(selector, options)).init();
    }

    win.$scrollcp = scrollcp;

})(window);
$scrollcp('#forscrolling', {
    url: API_GET_COMM_LIST,
    data: {
        current: 1,
        size: 10,
    }
});
var input = document.getElementById("comm-name");
input.addEventListener("keyup", function (event) {
    event.preventDefault();
    if (event.keyCode === 13) {
        document.getElementById("btn-search").click();
    }
});

getJSON(API_GET_ANALYSIS,{'t':100,'d':'7'})
.then(resData => {
    var body = JSON.parse(resData);
    
    document.querySelector("#countCity").innerHTML = body.data.countCity
    document.querySelector("#countCommunity").innerHTML = body.data.countCommunity
    document.querySelector("#countPrice").innerHTML = body.data.countPrice
    document.querySelector("#countActive").innerHTML = body.data.countActive
})

dateNumChart(0, 90, 'chart-comm')
dateNumChart(1, 7, 'chart-prices')
dateNumChart(2, 7, 'chart-actives')
// @formatter:off
function dateNumChart(types, days, chartId ) {
    var dates = []
    var nums = []
    var totals = []
    getJSON(API_GET_ANALYSIS,{'t':types,'d':days})
    .then(resData => {
        var body = JSON.parse(resData);
        body.data.forEach(element => {
            dates.push(element.date.split(" ")[0])
            nums.push(element.num)
            totals.push(element.total)
        });
        window.ApexCharts && (new ApexCharts(document.getElementById(chartId), {
            chart: {
              type: types===0?"area":"area",
              fontFamily: 'inherit',
              height: 60.0,
              sparkline: {
                enabled: true
              },
              animations: {
                enabled: false
              },
            },
            plotOptions: {
              bar: {
                columnWidth: '50%',
              }
            },
            dataLabels: {
              enabled: false,
            },
            fill: {
              opacity: 1,
            },
            series: [{
              name: types ===0?"累计":"日增",
              data: types ===0?totals:nums
            }],
            grid: {
              strokeDashArray: 4,
            },
            xaxis: {
              labels: {
                padding: 0,
              },
              tooltip: {
                enabled: false
              },
              axisBorder: {
                show: false,
              },
              type: 'datetime',
            },
            yaxis: {
              labels: {
                padding: 4
              },
            },
            tooltip: {
                x: {
                    format: 'dd/MM/yyyy'
                },
            },
            labels: dates,
            colors: ["#206bc4"],
            legend: {
              show: false,
            },
          })).render();
    })
}
// @formatter:on
