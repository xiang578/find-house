var siteList = document.querySelectorAll('li.CLICKDATA > a')

var array_link_data = [];
var link_data = {};
siteList.forEach(element => {

    link_data = {'urlHref':'https:'+$(element).attr('href'),  'urlName':$(element).text()+'贝壳找房',  'urlType':0}
    array_link_data.push(link_data)

})

var communityUrls = {'urls': array_link_data }

var data = {}
Object.assign(data, communityUrls);

var datajson = JSON.stringify(data);
sendData("POST", API_POST_DATA, datajson)