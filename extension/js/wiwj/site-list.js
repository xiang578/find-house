let parseSiteList = () => {
// 首页站点列表
    let siteList = document.querySelectorAll('#banner-B > div.select-city-modal.z-index-hight > ul a')
// 非首页站点列表
    if (siteList.length == 0) {
        siteList = document.querySelectorAll('body > div.top-bar-box > div > div.top-city-menu.clear a')
    }

    let array_link_data = [];
    let link_data = {};
    siteList.forEach(element => {

        if (startsWith(getDomainFromUrl($(element).attr('href')), "fang.")) {
            link_data = {'urlHref': $(element).attr('href'), 'urlName': '我爱我家' + $(element).text(), 'urlType': 0}
        } else {
            let href = "https://" + getDomainFromUrl($(element).attr('href'))
            link_data = {'urlHref': href, 'urlName': '我爱我家' + $(element).text(), 'urlType': 0}
        }

        array_link_data.push(link_data)

    })

    let communityUrls = {'urls': array_link_data}

    let data = {}
    Object.assign(data, communityUrls);

    let datajson = JSON.stringify(data);
    sendData("POST", API_POST_DATA, datajson, ()=>{
        Cookies.set('site_url_update_flag', 'true', { expires: 1 })
    })
}

let main = ()=> {
    if(Cookies.get('site_url_update_flag') == undefined
        || !Cookies.get('site_url_update_flag')){
        parseSiteList()
    }
}

main()