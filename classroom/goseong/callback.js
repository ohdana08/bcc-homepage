const classroomReturn=sessionStorage.getItem('bcc-classroom-return');
if (['/classroom/','/classroom/index.html','/classroom/creative-promo.html','/classroom/youtube-plan.html','/classroom/instagram-dm.html','/classroom/zoo.html'].includes(classroomReturn) && new URLSearchParams(location.search).has('code')) {
 location.replace(classroomReturn+location.search);
} else if(sessionStorage.getItem('goseong-pending') && new URLSearchParams(location.search).has('code')){
 location.replace('/classroom/goseong/'+location.search);
}
