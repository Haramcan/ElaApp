/**
 * Die Zeichenfläche der Storys: jeder Anlass hat seinen eigenen Auftakt und Bildwechsel.
 * Läuft als kleine Seite im WebView, die App steuert sie mit S2512.photo / keep / go / hold.
 * Rückmeldungen: "story:ready", "story:go:<nr>" (Bild steht, Zeit läuft), "story:hit" (Foto öffnet sich), "story:error".
 */
export const STORY_HTML = String.raw`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>html,body{margin:0;height:100%;overflow:hidden;background:#100D0E}canvas{width:100%;height:100%;display:block}</style></head><body><canvas id="c"></canvas><script>{const TAU=Math.PI*2;let W=390,H=800,S=[1,0,0,1,0,0];const c=document.getElementById('c'),x=c.getContext('2d');
const send=m=>{m='story:'+m;if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(m);else if(window.parent)window.parent.postMessage(m,'*')};
const cl=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),seg=(v,a,b)=>cl((v-a)/(b-a)),out=p=>1-(1-p)**3,io=p=>p<.5?4*p**3:1-((-2*p+2)**3)/2,back=p=>1+2.7*(p-1)**3+1.7*(p-1)**2,rnd=n=>{const s=Math.sin(n*127.1)*43758.5;return s-Math.floor(s)};
const heart=(cx,cy,r)=>{x.beginPath();for(let i=0;i<=60;i++){const a=i/60*TAU,hx=16*Math.sin(a)**3,hy=-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a));x.lineTo(cx+hx*r/16,cy+hy*r/16)}x.closePath()};
const disc=(cx,cy,r)=>{x.beginPath();x.arc(cx,cy,Math.max(0,r),0,TAU)};
const glow=(cx,cy,r,c,a=1)=>{const g=x.createRadialGradient(cx,cy,0,cx,cy,Math.max(1,r));g.addColorStop(0,c);g.addColorStop(1,c+'00');x.globalAlpha=a;x.fillStyle=g;x.fillRect(cx-r,cy-r,2*r,2*r);x.globalAlpha=1};
const cloud=(cx,cy,s,a)=>{x.globalAlpha=a;for(const[dx,dy,r]of[[-60,10,42],[84,16,34],[-15,-18,56],[42,-4,48],[10,20,50]]){const X=cx+dx*s,Y=cy+dy*s;const g=x.createLinearGradient(0,Y-r*s,0,Y+r*s);g.addColorStop(0,'#ffffff');g.addColorStop(.55,'#f1f8fc');g.addColorStop(1,'#bcd9ea');x.fillStyle=g;disc(X,Y,r*s);x.fill()}x.globalAlpha=1};
const bg=(a,b)=>{const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,a);g.addColorStop(1,b);x.fillStyle=g;x.fillRect(0,0,W,H)};
const clip=(mask,fn)=>{x.save();mask();x.clip();fn();x.restore()};
const R=()=>Math.hypot(W,H);
const path=()=>[[W*.18,H*.86],[W*.3,H*.66],[W*.72,H*.68],[W*.7,H*.5],[W*.36,H*.5],[W*.5,H*.36]];
const bez=u=>{const p=path(),n=p.length-1,i=Math.min(n-1,Math.floor(u*n)),f=u*n-i,g=j=>p[cl(j,0,n)],c=q=>{const a=g(i-1)[q],b=g(i)[q],d=g(i+1)[q],e=g(i+2)[q];return .5*(2*b+(d-a)*f+(2*a-5*b+4*d-e)*f*f+(3*b-a-3*d+e)*f**3)};return[c(0),c(1)]};
const BASE={date:['#a83048','#4f0f20'],treffen:['#33406f','#141c3c'],besonders:['#43204f','#160a26'],ausflug:['#7d9a63','#33492b'],urlaub:['#3b9bd6','#1c5f8c'],essen:['#cf5a34','#6b1f0e'],alltag:['#e8a54a','#8a4730']};
const pics={};let cur=null,old=null,t=0,last=0,held=false,hit=false;
const photo=(o,p)=>{const m=o&&o.photo&&pics[o.photo];if(!m||!m.naturalWidth){const b=BASE[o?o.kind:'date'];bg(b[0],b[1]);return}
 const quote=o.type==='quote',src=quote?m.soft||(m.soft=soft(m)):m,w0=src.width||m.naturalWidth,h0=src.height||m.naturalHeight,s=Math.max(W/w0,H/h0)*(1.04+.1*p),w=w0*s,h=h0*s;x.imageSmoothingQuality='high';x.drawImage(src,(W-w)/2+(o.n%2?1:-1)*p*10,(H-h)/2,w,h);
 if(quote){x.fillStyle='rgba(20,12,14,.45)';x.fillRect(0,0,W,H)}};
/* weich: stufenweise verkleinert (Filter gibt es nicht auf jedem Handy) */
const soft=m=>{let a=m,w=m.naturalWidth,h=m.naturalHeight;while(Math.max(w,h)>36){w=Math.max(1,Math.round(w/2));h=Math.max(1,Math.round(h/2));const d=document.createElement('canvas');d.width=w;d.height=h;d.getContext('2d').drawImage(a,0,0,w,h);a=d}for(let i=0;i<3;i++){w*=2;h*=2;const d=document.createElement('canvas');d.width=w;d.height=h;const g=d.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(a,0,0,w,h);a=d}return a};
const intro={
date(v,ph){bg('#a83048','#4f0f20');for(let i=0;i<26;i++)glow(rnd(i)*W,(rnd(i+50)*H+v*14*(1+rnd(i)))%H,16+rnd(i+9)*34,'#ffb489',.16+.22*Math.abs(Math.sin(v*1.4+i)));
 const d=io(seg(v,.2,1.7)),b=1+.07*Math.sin(seg(v,1.7,2.15)*TAU),r=W*.24*b+R()*1.5*seg(v,2.2,3.2)**3;
 if(v>1.7)clip(()=>heart(W/2,H*.44,r),()=>{ph();x.globalAlpha=1-seg(v,1.9,2.6);x.fillStyle='#ffd9d2';x.fillRect(0,0,W,H);x.globalAlpha=1});
 heart(W/2,H*.44,r);const L=W*2.2;x.setLineDash(v<1.7?[L*d,L*2]:[]);x.strokeStyle='#fff3ec';x.lineWidth=5;x.lineCap='round';x.shadowColor='#ffb0a0';x.shadowBlur=18;x.stroke();x.shadowBlur=0;x.setLineDash([])},
treffen(v,ph){bg('#141c3c','#33406f');for(let i=0;i<50;i++){x.globalAlpha=.3+.5*Math.abs(Math.sin(v+i));x.fillStyle='#dfe6ff';disc(rnd(i)*W,rnd(i+99)*H,.7+rnd(i+5)*1.3);x.fill()}x.globalAlpha=1;
 const pos=(s,u)=>{const a=(1-u)*4.2;return[W/2+s*(1-u)*W*.62*Math.cos(a*.35),H*.45+s*Math.sin(a)*H*.17*(1-u)]};const p=io(seg(v,.1,2));
 for(const[s,c]of[[-1,'#ffb27a'],[1,'#ff7f9f']]){for(let i=0;i<34;i++){const u=p-i*.012;if(u<0)break;const[a,b]=pos(s,u);glow(a,b,13*(1-i/40),c,.55*(1-i/34))}const[a,b]=pos(s,p);glow(a,b,46,c);x.fillStyle='#fff';disc(a,b,6);x.fill()}
 const q=seg(v,2,2.9);if(q){clip(()=>disc(W/2,H*.45,R()*io(q)),ph);x.globalAlpha=1-q;x.strokeStyle='#fff';for(const k of[1,.72]){x.lineWidth=5*(1-q)+1;disc(W/2,H*.45,R()*io(q)*k);x.stroke()}x.globalAlpha=1;glow(W/2,H*.45,W*.9,'#ffe1c4',(1-q)*.9)}},
besonders(v,ph){bg('#160a26','#43204f');const q=seg(v,2.05,2.9);
 for(const[t0,cx,cy,c,n]of[[.1,.3,.34,'#ffd27a',46],[.6,.72,.27,'#ff9fb0',46],[1.1,.5,.45,'#ffe9b0',80]]){const u=v-t0;if(u<0)continue;const up=seg(u,0,.45);if(up<1){const y=H-(H-H*cy)*out(up);glow(W*cx,y,22,c);x.strokeStyle=c;x.globalAlpha=.5;x.lineWidth=2;x.beginPath();x.moveTo(W*cx,y);x.lineTo(W*cx,y+70*(1-up));x.stroke();x.globalAlpha=1}else{const e=seg(u,.45,2.1);for(let i=0;i<n;i++){const a=i/n*TAU*3+rnd(i),d=(.25+.75*rnd(i+7))*W*.52*out(e),px=W*cx+Math.cos(a)*d,py=H*cy+Math.sin(a)*d+70*e*e;x.globalAlpha=(1-e)*(.5+.5*Math.abs(Math.sin(v*14+i)));x.fillStyle=c;disc(px,py,2.7*(1-e)+.6);x.fill()}x.globalAlpha=1;glow(W*cx,H*cy,W*.5,c,(1-seg(u,.45,.95))*.7)}}
 if(q){x.globalAlpha=q;ph();x.globalAlpha=(1-q)*.95*seg(v,2.05,2.2);x.fillStyle='#fff1cf';x.fillRect(0,0,W,H);x.globalAlpha=1}},
ausflug(v,ph){x.fillStyle='#dfe2c3';x.fillRect(0,0,W,H);x.fillStyle='#c3d3a2';for(const[a,b,r]of[[.1,.25,.34],[.92,.8,.42],[.86,.2,.2]]){disc(W*a,H*b,W*r);x.fill()}x.strokeStyle='#a6cbd6';x.lineWidth=34;x.lineCap='round';x.beginPath();x.moveTo(-20,H*.44);x.bezierCurveTo(W*.4,H*.3,W*.5,H*.75,W+20,H*.58);x.stroke();
 x.fillStyle='#6f8f5a';for(let i=0;i<16;i++){const a=rnd(i+3)*W,b=rnd(i+31)*H;x.beginPath();x.moveTo(a,b-15);x.lineTo(a+9,b+6);x.lineTo(a-9,b+6);x.fill()}
 const p=io(seg(v,.15,1.8));x.fillStyle='#a63d2f';for(let i=0;i<=44*p;i++){const[a,b]=bez(i/44);disc(a,b,3.6);x.fill()}
 const e=bez(1),f=seg(v,1.7,2.1),q=seg(v,2.2,3);if(f){const y=e[1]-(1-back(f))*180;disc(e[0],e[1],14*f);x.fillStyle='#0003';x.fill();x.fillStyle='#c5402f';x.beginPath();x.arc(e[0],y-40,24,Math.PI*.85,Math.PI*.15);x.lineTo(e[0],y);x.fill();x.fillStyle='#fff';disc(e[0],y-40,9);x.fill()}
 if(q)clip(()=>disc(e[0],e[1]-40,R()*io(q)),ph)},
urlaub(v,ph){bg('#3b9bd6','#cdeaf6');glow(W*.8,H*.16,W*.6,'#fff3c4',.9);const q=io(seg(v,1.7,3));if(q){x.globalAlpha=seg(v,1.75,2.2);ph();x.globalAlpha=1}
 for(let i=0;i<5;i++)cloud((rnd(i)*W*1.4+v*26*(i+1))%(W*1.6)-W*.25,H*(.12+i*.17),.5+.12*i,.5*(1-q));
 const u=seg(v,.1,2),ax=-60+u*(W+140),ay=H*.72-Math.sin(u*1.7)*H*.42;x.setLineDash([2,11]);x.strokeStyle='#fff';x.lineWidth=4;x.lineCap='round';x.beginPath();for(let i=0;i<=30;i++){const k=u*i/30;x.lineTo(-60+k*(W+140),H*.72-Math.sin(k*1.7)*H*.42)}x.globalAlpha=1-q;x.stroke();x.globalAlpha=1;x.setLineDash([]);
 if(u<1){x.save();x.translate(ax,ay);x.rotate(-Math.atan2(Math.cos(u*1.7)*1.7*H*.42,W+140));x.scale(1.5,1.5);x.fillStyle='#fff';x.beginPath();x.moveTo(34,0);x.quadraticCurveTo(28,-6,14,-6);x.lineTo(-24,-5);x.lineTo(-33,-17);x.lineTo(-38,-17);x.lineTo(-34,0);x.quadraticCurveTo(-30,5,14,6);x.quadraticCurveTo(28,6,34,0);x.fill();x.fillStyle='#d9e6ee';x.beginPath();x.moveTo(10,0);x.lineTo(-9,25);x.lineTo(-17,25);x.lineTo(-7,0);x.fill();x.restore()}
 const g=out(seg(v,1.15,1.85));if(g)for(let i=0;i<12;i++){const s=i%2?1:-1;cloud(W/2+s*(W*.27+(1-g)*W*1.1+q*W*1.25),H*(i/11),1.9,1)}},
essen(v,ph){bg('#cf5a34','#8a2a14');x.fillStyle='#ffffff12';for(let a=0;a<W;a+=52)x.fillRect(a,0,26,H);for(let b=0;b<H;b+=52)x.fillRect(0,b,W,26);
 const cy=H*.5,r=W*.33,p=back(seg(v,.1,.7)),l=io(seg(v,1.1,2)),q=seg(v,2.2,3);x.fillStyle='#0003';disc(W/2,cy+12,r*1.15*p);x.fill();x.fillStyle='#fffaf0';disc(W/2,cy,r*1.12*p);x.fill();x.strokeStyle='#e8d6bd';x.lineWidth=3;disc(W/2,cy,r*.9*p);x.stroke();
 if(v>1)clip(()=>disc(W/2,cy,r*.86+R()*io(q)),ph);
 if(v>1.2&&!q)for(let i=0;i<9;i++){const k=(v*.7+rnd(i))%1;glow(W/2+(rnd(i+4)-.5)*r+Math.sin(k*6+i)*14,cy-k*r*1.7,30+30*k,'#ffffff',.3*(1-k)*seg(v,1.2,1.6))}
 if(l<1&&v>.35){const a=back(seg(v,.35,.95));x.save();x.translate(W/2,cy+r*.5-l*H*.75);x.rotate(l*.25);x.scale(a,a);const g=x.createLinearGradient(-r,0,r,0);g.addColorStop(0,'#b8bcc2');g.addColorStop(.35,'#fff');g.addColorStop(1,'#8f959d');x.fillStyle=g;x.beginPath();x.arc(0,0,r*.98,Math.PI,0);x.closePath();x.fill();x.beginPath();x.roundRect(-r*1.08,-4,r*2.16,16,8);x.fill();disc(0,-r-8,13);x.fill();x.restore()}},
alltag(v,ph){const s=io(seg(v,.1,1.7)),q=seg(v,1.9,2.9),y=H*.78-s*H*.34;bg(s<.5?'#5b6fa8':'#f7b65a','#ffe2ad');x.globalAlpha=1-s;bg('#34477f','#f2a47c');x.globalAlpha=1;
 x.save();x.translate(W/2,y);x.rotate(v*.25);x.fillStyle='#fff6d2';x.globalAlpha=.34*s;for(let i=0;i<14;i++){x.rotate(TAU/14);x.beginPath();x.moveTo(-9,0);x.lineTo(-46,-R());x.lineTo(46,-R());x.lineTo(9,0);x.fill()}x.restore();x.globalAlpha=1;glow(W/2,y,W*.7,'#fff0b8',.9);x.fillStyle='#ffd25e';disc(W/2,y,W*.17+s*W*.05);x.fill();
 for(const[c,h,k]of[['#d98d5b',.70,0],['#b9683f',.80,2],['#8a4730',.89,4]]){x.fillStyle=c;x.beginPath();x.moveTo(0,H);for(let a=0;a<=W;a+=12)x.lineTo(a,H*h+Math.sin(a/70+k)*20);x.lineTo(W,H);x.fill()}
 if(q)clip(()=>disc(W/2,y,W*.22+R()*io(q)),()=>{ph();x.globalAlpha=1-seg(q,.1,.8);x.fillStyle='#ffd25e';x.fillRect(0,0,W,H);x.globalAlpha=1})}};
const mask={date:p=>heart(W/2,H*.46,R()*1.5*p*p),treffen:p=>{x.beginPath();const r=R()*.62*io(p);x.arc(0,H*.45,r,0,TAU);x.moveTo(W+r,H*.45);x.arc(W,H*.45,r,0,TAU)},besonders:p=>disc(W/2,H*.4,R()*io(p)),ausflug:p=>{x.beginPath();const e=io(p)*(W+80)-40;x.moveTo(-50,-9);for(let b=0;b<=H+20;b+=16)x.lineTo(e+Math.sin(b/46)*22,b);x.lineTo(-50,H+20);x.lineTo(-50,-9)},essen:p=>disc(W/2,H*.5,R()*io(p)),alltag:p=>disc(W/2,H*1.05,R()*1.25*io(p))};
const amb={
date(v){for(let i=0;i<9;i++){const k=(v*.12+rnd(i))%1;x.globalAlpha=.75*Math.sin(k*Math.PI);x.fillStyle=i%2?'#ffd0d2':'#ff8fa0';heart(rnd(i+8)*W+Math.sin(v+i)*14,H*(1.02-k),6+rnd(i+2)*9);x.fill()}},
treffen(v){for(let i=0;i<14;i++)glow((rnd(i)*W+v*9)%W,rnd(i+40)*H,10+14*rnd(i+3),i%2?'#ffb27a':'#ff9fb8',.35*Math.abs(Math.sin(v+i)))},
besonders(v){for(let i=0;i<46;i++){const k=(v*.13*(1+rnd(i))+rnd(i+5))%1;x.globalAlpha=Math.abs(Math.sin(v*4+i*2))*.95;x.fillStyle='#ffdf94';x.fillRect(rnd(i+20)*W+Math.sin(v+i)*9,k*H,2.6,2.6)}},
ausflug(v){for(let i=0;i<9;i++){const k=(v*.1+rnd(i))%1;x.save();x.translate(rnd(i+6)*W+Math.sin(v*1.3+i)*34,k*H*1.1-20);x.rotate(v+i);x.fillStyle=['#d98032','#c45a2c','#a9a13c'][i%3];x.beginPath();x.ellipse(0,0,9,4.4,0,0,TAU);x.fill();x.restore()}},
urlaub(v){for(let i=0;i<3;i++)cloud((rnd(i)*W*1.5+v*20*(i+1))%(W*1.7)-W*.35,H*(.13+.12*i),.55,.34)},
essen(v){for(let i=0;i<8;i++){const k=(v*.22+rnd(i))%1;glow(rnd(i+4)*W+Math.sin(k*6+i)*20,H*(1-k*.6),34+50*k,'#ffffff',.17*Math.sin(k*Math.PI))}},
alltag(v){x.save();x.translate(W*1.02,-20);x.fillStyle='#ffefb5';for(let i=0;i<5;i++){x.globalAlpha=.13+.05*Math.sin(v+i);x.beginPath();x.moveTo(0,0);const a=1.75+i*.27+.03*Math.sin(v*.6);x.lineTo(Math.cos(a)*R(),Math.sin(a)*R());x.lineTo(Math.cos(a+.12)*R(),Math.sin(a+.12)*R());x.fill()}x.restore();x.globalAlpha=1}};

const frame=()=>{if(!cur)return;x.setTransform(S[0],0,0,S[3],0,0);x.globalAlpha=1;const k=cur.kind,all=cur.dur;
 if(cur.intro){const v=t*cur.speed,L=cl((t-1.6/cur.speed)/(all-1.6/cur.speed));if(v<3.3)intro[k](v,()=>photo(cur,L));else photo(cur,L);if(v>3)amb[k](v);if(v>2.05&&!hit){hit=true;send('hit')}return}
 const p=seg(t,0,.85),L=t/all;
 if(p>=1||!old)photo(cur,L);
 else{photo(old,1);if(k==='urlaub'){if(p>.5)photo(cur,L);const g=1-Math.abs(p*2-1);for(let i=0;i<12;i++){const s=i%2?1:-1;cloud(W/2+s*(W*.27+(1-out(g))*W*1.3),H*i/11,1.9,1)}}else clip(()=>mask[k](p),()=>photo(cur,L));if(k==='besonders')glow(W/2,H*.4,R(),'#fff1cf',Math.sin(p*Math.PI)*.8)}
 if(cur.type!=='quote')amb[k](t+3)};
const size=()=>{const d=Math.min(2,window.devicePixelRatio||1);W=c.clientWidth||W;H=c.clientHeight||H;c.width=W*d;c.height=H*d;S=[d,0,0,d,0,0]};
const loop=now=>{const dt=Math.min(.05,(now-last)/1000);last=now;if(!held)t+=dt;try{frame()}catch(e){send('error');return}requestAnimationFrame(loop)};
window.S2512={
 photo(id,url){const m=new Image();m.done=new Promise(r=>{m.onload=m.onerror=()=>r()});m.src=url;pics[id]=m},
 keep(ids){for(const k in pics)if(!ids.includes(k))delete pics[k]},
 async go(o){this.tok=o.tok;const m=o.photo&&pics[o.photo];if(m)await Promise.race([m.done,new Promise(r=>setTimeout(r,1500))]);if(this.tok!==o.tok)return;if(!BASE[o.kind])o.kind='date';old=cur;cur=o;t=0;hit=false;frame();send('go:'+o.tok)},
 hold(v){held=v}};
addEventListener('resize',size);size();requestAnimationFrame(n=>{last=n;loop(n)});send('ready');}</script></body></html>`;

/** Sekunden, bis das Foto nach dem Auftakt ganz zu sehen ist (bei Tempo 1) */
export const INTRO_SEC = 3;
