export function normalizeGestionHref(value:unknown):{ok:true;href:string|null}|{ok:false} {
  if(value===null||value===undefined||value==="")return {ok:true,href:null};
  if(typeof value!=="string"||/[\\\u0000-\u001f\u007f]/.test(value))return {ok:false};
  const href=value.trim();if(!href)return {ok:true,href:null};
  try{
    const decoded=decodeURIComponent(href);
    if(/[\\\u0000-\u001f\u007f]/.test(decoded)||decoded.startsWith("//"))return {ok:false};
    if(href.startsWith("/")){
      const base="https://sitio-publico.local";const url=new URL(href,base);
      if(url.origin!==base)return {ok:false};return {ok:true,href};
    }
    const url=new URL(href);if(!["http:","https:"].includes(url.protocol)||!url.hostname||url.username||url.password)return {ok:false};
    return {ok:true,href:url.href};
  }catch{return {ok:false};}
}
