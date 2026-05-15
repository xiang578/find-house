var btnArray = ['detail','www','version'];

var Popup = {
    main: function () {
        btnArray.forEach(function (btn) {
            Popup.btnStatus(btn);
            document.getElementById(btn).addEventListener("click", function (event) { // 绑定点击事件
                var targetEle = event.target || event.srcElement;
                if (targetEle.nodeName.toLowerCase() == 'li') Popup.btnClick(targetEle, targetEle.checked);
            });
        });
        document.querySelector('body').style.display = 'block';
    },
    btnStatus: function (btn) {
        dataGet(btn, function (data) {
            switch (btn) {
                // case 'autopage':
                //     var flag = true;
                //     if (data[btn] != undefined) {
                //         flag = data[btn];
                //     }
                //     if(flag){
                //         document.getElementById(btn).innerHTML='<img style="width: 18px;height: 18px;padding: 5px;" src="/img/true.png">已开启小区列表自动翻页'
                //     } else {
                //         document.getElementById(btn).innerHTML='<img style="width: 18px;height: 18px;padding: 5px;" src="/img/false.png">已关闭小区列表自动翻页'
                //     }
                //     document.getElementById(btn).checked = flag;
                //     break;
                // case 'autoOpenDetails':
                //     var flag = true;
                //     if (data[btn] != undefined) {
                //         flag = data[btn];
                //     }
                //     if(flag){
                //         document.getElementById(btn).innerHTML='<img style="width: 18px;height: 18px;padding: 5px;" src="/img/true.png">已开启自动查看详情'
                //     } else {
                //         document.getElementById(btn).innerHTML='<img style="width: 18px;height: 18px;padding: 5px;" src="/img/false.png">已关闭自动查看详情'
                //     }
                //     document.getElementById(btn).checked = flag;
                //     break;
                case 'version':
                    document.getElementById(btn).innerHTML=`<span style="padding: 5px;color:#dcdcdc">当前版本：${version}</span>`
                    break;
	                case 'www':
	                    document.getElementById(btn).innerHTML='<img style="width: 18px;height: 18px;padding: 5px;" src="/img/icon-48.png">找房联盟（本地）'
                    break

                default:
                    break;
            }
        });
    },
    btnClick: function (targetEle, checked) {
        var inpType = targetEle.getAttribute('id');
        switch (inpType) {
            // case 'autopage':
            //     if(!checked){
            //         document.getElementById(inpType).innerHTML='<img style="width: 18px;height: 18px;padding: 5px;" src="/img/true.png">已开启小区列表自动翻页'
            //     } else {
            //         document.getElementById(inpType).innerHTML='<img style="width: 18px;height: 18px;padding: 5px;" src="/img/false.png">已关闭小区列表自动翻页'
            //     }
            //     var setVal = new Object();
            //     setVal[inpType] = !checked;
            //     dataSet(setVal, function () {
            //     });
            //     window.location.href="popup.html";
            //     break;
            // case 'autoOpenDetails':
            //     if(!checked){
            //         document.getElementById(inpType).innerHTML='<img style="width: 18px;height: 18px;padding: 5px;" src="/img/true.png">已开启自动查看详情'
            //     } else {
            //         document.getElementById(inpType).innerHTML='<img style="width: 18px;height: 18px;padding: 5px;" src="/img/false.png">已关闭自动查看详情'
            //     }
            //     var setVal = new Object();
            //     setVal[inpType] = !checked;
            //     dataSet(setVal, function () {
            //     });
            //     window.location.href="popup.html";
            //     break;
            case 'detail':
                chrome.tabs.create({ url: "settings/settings.html" });
                break;
	            case 'www':
	                chrome.tabs.create({ url: "settings/settings.html" });
	                break;
            default:
                break;
        }
    }
};

Popup.main(); // main
