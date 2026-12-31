export function canonicalHostRedirect(request){
  const url=new URL(request.url);
  if (['gnk-asg.hr','www.gnk-asg.hr'].includes(url.hostname) && ['GET','HEAD'].includes(request.method) && /^\/pojasnjenje-gnk-asg-i-gnk-dinamo-ltd\/?$/.test(url.pathname)) {
    url.protocol='https:';
    url.hostname='gnk-asg.hr';
    url.port='';
    url.pathname='/usa/';
    return new Response(null,{status:301,headers:{location:url.toString(),'cache-control':'public, max-age=3600'}});
  }
  if(url.hostname!=='www.gnk-asg.hr')return null;
  url.protocol='https:';
  url.hostname='gnk-asg.hr';
  url.port='';
  return new Response(null,{status:308,headers:{location:url.toString(),'cache-control':'public, max-age=3600'}});
}
