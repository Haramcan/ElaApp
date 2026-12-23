import type { Route } from './types';

export interface MapPin {
  id: string;
  type: 'memory' | 'idea' | 'stop';
  lat: number;
  lng: number;
  title: string;
  sub: string;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const MAPLIBRE = 'https://unpkg.com/maplibre-gl@5.24.1/dist';

/** self-contained MapLibre page with OpenFreeMap tiles (OpenStreetMap data, free, no API key) */
export function buildMapHtml(pins: MapPin[], opts: { accent: string; dark: boolean; focus?: string; countries?: { lat: number; lng: number }[] }): string {
  const data = JSON.stringify(pins.map((p) => ({ ...p, title: esc(p.title), sub: esc(p.sub) })));
  const style = `https://tiles.openfreemap.org/styles/${opts.dark ? 'dark' : 'liberty'}`;
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="${MAPLIBRE}/maplibre-gl.css"/>
<script src="${MAPLIBRE}/maplibre-gl.js"></script>${opts.countries ? '\n<script src="https://unpkg.com/topojson-client@3.1.0/dist/topojson-client.min.js"></script>' : ''}
<style>
html,body,#map{margin:0;height:100%;background:${opts.dark ? '#1b1b1b' : '#f2efe9'};font-family:-apple-system,Roboto,sans-serif}
.pin{width:30px;height:30px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,.35);border:2px solid #fff;cursor:pointer}
.pin span{transform:rotate(45deg);color:#fff;font-size:14px;line-height:1}
.mem{background:${opts.accent}}
.idea{background:rgba(255,255,255,.95);border:2px dashed ${opts.accent}}
.idea span{color:${opts.accent}}
.maplibregl-popup-content{border-radius:14px;padding:10px 12px;min-width:150px;box-shadow:0 4px 14px rgba(0,0,0,.2)}
.pt{font-weight:700;font-size:15px;margin-bottom:2px;color:#222}.ps{color:#777;font-size:12.5px}
.pb{margin-top:8px;display:inline-block;background:${opts.accent};color:#fff;border-radius:999px;padding:6px 12px;font-weight:700;font-size:13px;text-decoration:none}
.tmp{background:#8a8a8a}
.stop{background:#fff;border:2px solid ${opts.accent};width:22px;height:22px}.stop span{color:${opts.accent};font-size:11px}
.msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#888;font-size:15px;text-align:center;padding:30px}
</style></head><body><div id="map"></div><script>
function send(m){var s=JSON.stringify(m);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(s);else if(window.parent)window.parent.postMessage(s,'*');}
if(typeof maplibregl==='undefined'){document.body.innerHTML='<div class="msg">Die Karte braucht Internet.<br>Bitte später nochmal öffnen.</div>';}else{
var pins=${data};var focus=${JSON.stringify(opts.focus ?? null)};
var map=new maplibregl.Map({container:'map',style:'${style}',center:[10.4,51.1],zoom:4.5,attributionControl:{compact:true},dragRotate:false,pitchWithRotate:false});
map.touchZoomRotate.disableRotation();
map.on('style.load',function(){map.getStyle().layers.forEach(function(l){if(l.type==='symbol'&&l.layout&&l.layout['text-field']){try{map.setLayoutProperty(l.id,'text-field',['coalesce',['get','name:de'],['get','name']]);}catch(e){}}});});
var bounds=new maplibregl.LngLatBounds();var focused=null;
pins.forEach(function(p){
 var el=document.createElement('div');el.style.width='30px';el.style.height='36px';el.innerHTML='<div class="pin '+(p.type==='memory'?'mem':p.type==='stop'?'stop':'idea')+'"><span>'+(p.type==='memory'?'♥':p.type==='stop'?'●':'★')+'</span></div>';
 var html='<div class="pt">'+p.title+'</div><div class="ps">'+p.sub+'</div><a class="pb" href="#" data-id="'+p.id+'" data-type="'+(p.type==='stop'?'idea':p.type)+'">'+(p.type==='memory'?'Öffnen':p.type==='stop'?'Zur Reise':'Planen')+'</a>';
 var popup=new maplibregl.Popup({offset:28,closeButton:false}).setHTML(html);
 var mk=new maplibregl.Marker({element:el,anchor:'bottom'}).setLngLat([p.lng,p.lat]).setPopup(popup).addTo(map);
 bounds.extend([p.lng,p.lat]);if(p.id===focus)focused=mk;
});
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('.pb');if(a){e.preventDefault();send({type:'open',kind:a.dataset.type,id:a.dataset.id});}});
// tap on an empty spot or long press: mark it and ask the app what to do with it
var temp=null,lastPick=0,hadPopup=false,lp=null;
function pick(ll){var now=Date.now();if(now-lastPick<700)return;lastPick=now;
 tempAt(ll);
 send({type:'pick',lat:ll.lat,lng:ll.lng});}
function tempAt(ll){if(temp)temp.remove();var el=document.createElement('div');el.style.width='30px';el.style.height='36px';el.innerHTML='<div class="pin tmp"><span>+</span></div>';temp=new maplibregl.Marker({element:el,anchor:'bottom'}).setLngLat(ll).addTo(map);}
window.showPlace=function(lat,lng,z){tempAt([lng,lat]);map.flyTo({center:[lng,lat],zoom:z||11,duration:2200,essential:true});};
window.clearPick=function(){if(temp){temp.remove();temp=null;}};
var cv=map.getCanvasContainer();
function down(){hadPopup=!!document.querySelector('.maplibregl-popup');}
cv.addEventListener('touchstart',down,true);cv.addEventListener('mousedown',down,true);
map.on('click',function(e){if(hadPopup){hadPopup=false;return;}pick(e.lngLat);});
map.on('touchstart',function(e){clearTimeout(lp);if(e.points&&e.points.length===1){var ll=e.lngLat;lp=setTimeout(function(){pick(ll);},550);}});
map.on('touchmove',function(){clearTimeout(lp);});map.on('touchend',function(){clearTimeout(lp);});map.on('touchcancel',function(){clearTimeout(lp);});
map.on('movestart',function(){clearTimeout(lp);});
if(focused){var fp=pins.filter(function(p){return p.id===focus;})[0];map.jumpTo({center:focused.getLngLat(),zoom:fp&&fp.type==='idea'?8:14});focused.togglePopup();}
else if(pins.length===1){map.jumpTo({center:[pins[0].lng,pins[0].lat],zoom:12});}
else if(pins.length>1){map.fitBounds(bounds,{padding:{top:90,bottom:60,left:50,right:50},maxZoom:13,duration:0});}
var visitPts=${JSON.stringify(opts.countries ?? null)};
if(visitPts&&typeof topojson!=='undefined'){
 // countries you have memories in are coloured in
 function inRing(x,y,r){var c=false;for(var i=0,j=r.length-1;i<r.length;j=i++){var xi=r[i][0],yi=r[i][1],xj=r[j][0],yj=r[j][1];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))c=!c;}return c;}
 function inPoly(x,y,p){if(!inRing(x,y,p[0]))return false;for(var h=1;h<p.length;h++)if(inRing(x,y,p[h]))return false;return true;}
 function inGeom(x,y,g){if(!g)return false;if(g.type==='Polygon')return inPoly(x,y,g.coordinates);if(g.type==='MultiPolygon'){for(var k=0;k<g.coordinates.length;k++)if(inPoly(x,y,g.coordinates[k]))return true;}return false;}
 fetch('https://unpkg.com/world-atlas@2.0.2/countries-50m.json').then(function(r){return r.json();}).then(function(topo){
  var fc=topojson.feature(topo,topo.objects.countries);var names=[];
  fc.features.forEach(function(f){f.properties.v=visitPts.some(function(p){return inGeom(p.lng,p.lat,f.geometry);})?1:0;if(f.properties.v)names.push(f.properties.name);});
  function addLayers(){if(map.getSource('ctry'))return;map.addSource('ctry',{type:'geojson',data:fc});
   var before=map.getStyle().layers.filter(function(l){return l.type==='symbol';})[0];
   map.addLayer({id:'ctry-fill',type:'fill',source:'ctry',filter:['==',['get','v'],1],paint:{'fill-color':'${opts.accent}','fill-opacity':0.35}},before&&before.id);
   map.addLayer({id:'ctry-line',type:'line',source:'ctry',filter:['==',['get','v'],1],paint:{'line-color':'${opts.accent}','line-width':1.2}},before&&before.id);}
  if(map.isStyleLoaded())addLayers();else map.on('load',addLayers);
  send({type:'countries',count:names.length,names:names});
 }).catch(function(){send({type:'countries',count:-1,names:[]});});
}
send({type:'ready'});}
</script></body></html>`;
}

/** der aufgezeichnete Weg auf der echten Karte */
export function buildRouteHtml(route: Pick<Route, 'points' | 'stops'>, opts: { accent: string; dark: boolean }): string {
  const line = route.points.map((p) => [p[1], p[0]]);
  const stops = route.stops.map((s, i) => ({ n: s.final ? '✕' : String(i + 1), name: esc(s.name), lat: s.lat, lng: s.lng })).filter((s) => s.lat != null && s.lng != null);
  // "<" maskieren, damit ein Name nie das Skript beenden kann
  const json = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="${MAPLIBRE}/maplibre-gl.css"/>
<script src="${MAPLIBRE}/maplibre-gl.js"></script>
<style>
html,body,#map{margin:0;height:100%;background:${opts.dark ? '#1b1b1b' : '#f2efe9'};font-family:-apple-system,Roboto,sans-serif}
.st{width:28px;height:28px;border-radius:50%;background:${opts.accent};color:#fff;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;cursor:pointer}
.go{width:14px;height:14px;border-radius:50%;background:#fff;border:4px solid #333;box-shadow:0 1px 4px rgba(0,0,0,.35)}
.maplibregl-popup-content{border-radius:12px;padding:8px 12px;font-weight:600;font-size:14px;color:#222}
.msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#888;font-size:15px;text-align:center;padding:30px}
</style></head><body><div id="map"></div><script>
if(typeof maplibregl==='undefined'){document.body.innerHTML='<div class="msg">Die Karte braucht Internet.<br>Bitte später nochmal öffnen.</div>';}else{
var line=${json(line)},stops=${json(stops)};
var map=new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/${opts.dark ? 'dark' : 'liberty'}',center:line[0]||(stops[0]?[stops[0].lng,stops[0].lat]:[10.4,51.1]),zoom:14,attributionControl:{compact:true},dragRotate:false,pitchWithRotate:false});
map.touchZoomRotate.disableRotation();
map.on('load',function(){if(line.length<2)return;
 map.addSource('weg',{type:'geojson',data:{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:line}}});
 map.addLayer({id:'weg-rand',type:'line',source:'weg',layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':'#fff','line-width':8,'line-opacity':0.8}});
 map.addLayer({id:'weg',type:'line',source:'weg',layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':'${opts.accent}','line-width':4.5}});});
var b=new maplibregl.LngLatBounds();line.forEach(function(p){b.extend(p);});
if(line[0]){var g=document.createElement('div');g.className='go';new maplibregl.Marker({element:g}).setLngLat(line[0]).addTo(map);}
stops.forEach(function(s){var el=document.createElement('div');el.className='st';el.textContent=s.n;b.extend([s.lng,s.lat]);
 new maplibregl.Marker({element:el}).setLngLat([s.lng,s.lat]).setPopup(new maplibregl.Popup({offset:18,closeButton:false}).setHTML(s.name)).addTo(map);});
if(!b.isEmpty())map.fitBounds(b,{padding:55,maxZoom:17,duration:0});}
</script></body></html>`;
}
