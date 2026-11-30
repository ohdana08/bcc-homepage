if(sessionStorage.getItem('goseong-pending') && new URLSearchParams(location.search).has('code')){
 location.replace('/classroom/goseong/'+location.search);
}
