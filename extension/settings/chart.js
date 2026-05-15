function getJSON(url, json) {
  return window.localGetJSON(url, { communityCode: json });
}

// var p = $.url('?p', location.href)
// 小区编码
var p = localStorage.getItem('p') || ""
// 商圈名-小区名
var n = localStorage.getItem('n') || ""
var c_url = localStorage.getItem('u') || ""
document.getElementById("circle-name-price").innerText = n.toString()
document.getElementById("circle-name-visit").innerText = n.toString()
document.getElementById("listing-title").innerText = n.toString()
let element_one_key_link = document.getElementById("element_one_key_link");
element_one_key_link.href = c_url;
element_one_key_link.addEventListener("click", function(){ dataSet({"key_one_step_update" : "true"}) });
// 站点名 我爱我家杭州 or 杭州贝壳找房
var siteName = localStorage.getItem('s') || ""
var prices = []
var dates = []
var listeds = []
var zufang = []
var soldSix = []

renderListings();

getJSON(API_GET_COMM_PRICES, p)
  .then(resData => {
    var body = JSON.parse(resData);

    if (body.data.length > 0) {
      var records = Array.from(body.data)
      records.forEach(element => {
        prices.push(element.communityAvgPriceInc)
        dates.push(element.createDate)
        listeds.push(element.ershoufangListedCntInc)
        zufang.push(element.zufangListedCntInc)
        soldSix.push(element.soldLast6months)
      });
      chart()
    } else {
      document.getElementById('chart').remove()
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

function renderListings() {
  getJSON(API_GET_LISTINGS, p)
    .then(resData => {
      var body = JSON.parse(resData);
      var data = body.data || { records: [] };
      var records = Array.from(data.records || []);
      var tbody = document.getElementById("listing-body");
      var empty = document.getElementById("listing-empty");
      var summary = document.getElementById("listing-summary");

      tbody.innerHTML = "";
      empty.innerHTML = "";
      summary.innerText = "";

      if (records.length === 0) {
        empty.innerText = "当前小区还没有保存具体房源。访问对应二手房列表页后，这里会展示房源明细。";
        return;
      }

      summary.innerText = `${records.length} 套，最新抓取 ${formatText(data.snapshotDate)}`;
      records.forEach(item => {
        var tr = document.createElement("tr");
        tr.innerHTML = `
          <td>
            <a href="${escapeAttr(item.houseUrl)}" target="_blank" class="text-reset">${escapeHtml(item.houseTitle || item.houseCode || "-")}</a>
            <div class="text-muted small">${escapeHtml(item.houseCode || "")}</div>
          </td>
          <td>
            ${escapeHtml(normalizeSiteName(item.siteName))}
            <div class="text-muted small">${escapeHtml(item.communityName || "")}</div>
          </td>
          <td class="text-end text-red">
            ${formatTotalPrice(item.totalPrice)}
            ${formatChange(item.totalPriceChange, "万")}
          </td>
          <td class="text-end">
            ${formatUnitPrice(item.unitPrice)}
            ${formatChange(item.unitPriceChange, "元/平")}
          </td>
          <td>
            ${escapeHtml(item.unitType || "-")}
            <div class="text-muted small">${formatArea(item.areaSize)}</div>
          </td>
          <td>
            ${escapeHtml(item.floor || item.buildingFloorLevel || "-")}
            <div class="text-muted small">${escapeHtml(item.orientation || "")}</div>
          </td>
          <td class="text-muted">${escapeHtml(item.tags || "-")}</td>
          <td>
            ${escapeHtml(item.latestSeenDate || item.createDate || "-")}
            <div class="text-muted small">记录 ${item.historyCount || 1} 次</div>
          </td>
        `;
        tbody.appendChild(tr);
      });
    })
    .catch(error => {
      document.getElementById("listing-empty").innerText = error && error.message ? error.message : String(error);
    });
}

function chart() {
  window.ApexCharts && (new ApexCharts(document.getElementById('chart'), {
    chart: {
      fontFamily: 'inherit',
      height: 350,
      parentHeightOffset: 0,
      toolbar: {
        show: false,
      },
      animations: {
        enabled: false,
      },
    },
    plotOptions: {
      bar: {
        dataLabels: {
          position: 'top', // top, center, bottom
        },
      }
    },
    dataLabels: {
      enabled: true,
      enabledOnSeries: [0],
      offsetY: -10,
      style: {
        // fontSize: '10px',
        colors: ["#ff0000"]
      }
    },
    stroke: {
      width: 2,
      curve: "smooth",
    },
    series: [{
      name: "挂牌均价",
      data: prices,
      type: "line",
    }, {
      name: "挂牌房源",
      data: listeds,
      type: "area",
    }, {
      name: "出租房源",
      data: zufang,
      type: "area",
    }, {
      name: siteName.includes('我爱我家')?"近6个月成交":"近90天成交",
      data: soldSix,
      type: "area",
    }],
    grid: {
      padding: {
        top: -20,
        right: 0,
        left: -4,
        bottom: -4
      },
      strokeDashArray: 4,
    },
    xaxis: {
      labels: {
        padding: 0,
        format: 'yyyy/MM/dd',
      },
      tooltip: {
        enabled: false
      },
      type: 'datetime',
    },
    yaxis: [
      {
        tickAmount: 10,
        max: Math.max.apply(null, prices) * 1.01,
        min: Math.min.apply(null, prices) - 1000,
        axisTicks: {
          show: true
        },
        title: {
          text: "挂牌价格",
          style: {
            color: "#FF1654"
          }
        }
      },
      {
        max: Math.max.apply(null, listeds) * 1.3,
        opposite: true,
        axisTicks: {
          show: true,
        },
        title: {
          text: siteName.includes('我爱我家')?"挂牌房源 / 出租房源 / 近6个月成交":"挂牌房源 / 出租房源 / 近90天成交",
          style: {
            color: "#999999"
          }
        }
      },
      {
        show: false,
        max: Math.max.apply(null, listeds) * 1.3,
        opposite: true,
        axisTicks: {
          show: true
        },
        title: {
          text: "出租房源",
          style: {
            color: "#006e54"
          }
        }
      },
      {
        show: false,
        max: Math.max.apply(null, listeds) * 1.3,
        opposite: true,
        axisTicks: {
          show: true
        },
        title: {
          text: siteName.includes('我爱我家')?"近6个月成交":"近90天成交",
          style: {
            color: "#ff1493"
          }
        }
      },
    ],
    tooltip: {
      x: {
        format: 'yyyy-MM-dd'
      },
    },
    labels: dates,
    colors: ["#e198b4", "#0000ff", "#007b43", "#ff1493"],
    legend: {
      show: true,
      position: 'bottom',
      offsetY: 12,
      markers: {
        width: 10,
        height: 10,
        radius: 100,
      },
      itemMargin: {
        horizontal: 8,
        vertical: 8
      },
    },
  })).render();
}

var _dates = []
var _visits = []
getJSON(API_GET_VISIT, p)
.then(resData => {
  var body = JSON.parse(resData);
  var records = Array.from(body.data)
    records.forEach(element => {
      if(element.visit30Count !== null) {
        _dates.push(element.createDate)
        _visits.push(element.visit30Count)
      }
    });
  if (_dates.length === 0){
    _dates.push('2021-01-01')
    _visits.push(0)
  }
    var options = {
      series: [{
        name: '近30天带看',
        data: _visits
      }],
      chart: {
        type: 'area',
        fontFamily: 'inherit',
        height: 350,
        parentHeightOffset: 0,
        toolbar: {
          show: false,
        },
        animations: {
          enabled: false,
        },
      },
      plotOptions: {
        bar: {
          borderRadius: 10,
          dataLabels: {
            position: 'top', // top, center, bottom
          },
        }
      },
      dataLabels: {
        enabled: true,
        formatter: function (val) {
          return val;
        },
        offsetY: -10,
        style: {
          // fontSize: '12px',
          colors: ["#ff0000"]
        }
      },
      stroke: {
        curve: 'smooth'
      },
      grid: {
        padding: {
          top: -20,
          right: 0,
          left: -4,
          bottom: -4
        },
        strokeDashArray: 4,
      },
      xaxis: {
        categories: _dates,
        position: 'bottom',
        axisBorder: {
          show: false
        },
        axisTicks: {
          show: false
        },
        crosshairs: {
          fill: {
            type: 'gradient',
            gradient: {
              colorFrom: '#D8E3F0',
              colorTo: '#BED1E6',
              stops: [0, 100],
              opacityFrom: 0.4,
              opacityTo: 0.5,
            }
          }
        },
        labels: {
          padding: 0,
          format: 'yyyy/MM/dd',
        },
        type: 'datetime',
        tooltip: {
          enabled: true,
        }
      },
      yaxis: {
        tickAmount:10,
        max: Math.max.apply(null, _visits) * 1.3,
        min: 0,
        axisBorder: {
          show: false
        },
        axisTicks: {
          show: false,
        },
        labels: {
          show: true,
          formatter: function (val) {
            return val.toFixed(0);
          }
        },
      },
      tooltip: {
        x: {
          format: 'yyyy-MM-dd'
        },
      },
    };
    var chart = new ApexCharts(document.querySelector("#chart-visit"), options);
    chart.render();
})
.catch(err => {
  throw Error(err);
})

function formatTotalPrice(value) {
  if (!isValuePresent(value)) return "-";
  return `${escapeHtml(String(value))}万`;
}

function formatUnitPrice(value) {
  if (!isValuePresent(value)) return "-";
  return `${escapeHtml(String(value))}元/平`;
}

function formatArea(value) {
  if (!isValuePresent(value)) return "-";
  var text = String(value);
  return text.includes("平") ? escapeHtml(text) : `${escapeHtml(text)}平`;
}

function formatText(value) {
  return isValuePresent(value) ? value : "-";
}

function formatChange(value, unit) {
  if (!isValuePresent(value) || Number(value) === 0) return "";
  var num = Number(value);
  if (Number.isNaN(num)) return "";
  var cls = num > 0 ? "text-red" : "text-green";
  var sign = num > 0 ? "+" : "";
  return `<div class="${cls} small">${sign}${num}${unit}</div>`;
}

function normalizeSiteName(siteName) {
  siteName = String(siteName || "");
  if (siteName.includes("贝壳")) return "贝壳";
  if (siteName.includes("我爱我家")) return "我爱我家";
  if (siteName.includes("链家")) return "链家";
  return siteName || "-";
}

function isValuePresent(value) {
  return typeof value !== "undefined" && value !== null && value !== "";
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(value) {
  return escapeHtml(value || "#");
}
