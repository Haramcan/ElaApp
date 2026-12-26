// Malt die Szene der Start-Animation als Bilder nach assets/intro (nur bei Änderungen nötig): node scripts/intro-art/gen.js
const {chromium}=require('playwright');const fs=require('fs');const {execSync}=require('child_process');
const R=__dirname+'/../../';process.chdir(fs.mkdtempSync(require('os').tmpdir()+'/art-'));const src=fs.readFileSync(R+'scripts/intro-art/flyArt.ts','utf8');
const X={};for(const m of src.matchAll(/export const (\w+) = ("(?:[^"\\]|\\.)*");/g))X[m[1]]=JSON.parse(m[2]);
const f=(p)=>'data:font/ttf;base64,'+fs.readFileSync(R+'node_modules/@expo-google-fonts/'+p).toString('base64');
const HEART='M12 21 C5 15 1 11.5 1 7 A5.5 5.5 0 0 1 12 4.4 A5.5 5.5 0 0 1 23 7 C23 11.5 19 15 12 21Z';
const WING='M44 28 C36 4 14 -4 4 6 C-3 14 6 26 20 30 C8 34 2 46 10 56 C18 64 34 52 44 34Z';
const wing=(c1,c2,id,mir)=>`<g ${mir?'transform="translate(92 0) scale(-1 1)"':''}><path d="${WING}" fill="url(#${id})" stroke="#5A2E38" stroke-width="1.4"/><ellipse cx="12" cy="12" rx="2.6" ry="2.6" fill="#FFF6EC"/><ellipse cx="14" cy="52" rx="2" ry="2" fill="#FFF6EC"/></g>`;
const fly=(c1,c2)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 92 64" width="46" height="32"><defs><radialGradient id="g" cx="80%" cy="45%" r="90%"><stop offset="0" stop-color="${c1}"/><stop offset=".6" stop-color="${c2}"/><stop offset="1" stop-color="#8E3F52"/></radialGradient></defs>${wing(c1,c2,'g')}${wing(c1,c2,'g',1)}<rect x="43" y="12" width="6" height="40" rx="3" fill="#4A2A32"/></svg>`;
const glow=(c,o,cx,cy,r,inv)=>`<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" style="display:block"><defs><radialGradient id="g" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${c}" stop-opacity="${inv?0:o}"/><stop offset="${inv?.55:.35}" stop-color="${c}" stop-opacity="${inv?0:o*.45}"/><stop offset="1" stop-color="${c}" stop-opacity="${inv?o:0}"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`;
const fc='M1 21 V1 H21 M5 21 V5 H21 M1 1 L8 8';
const cover=`<style>@font-face{font-family:F;src:url(${f('fraunces/400Regular_Italic/Fraunces_400Regular_Italic.ttf')})}@font-face{font-family:I;src:url(${f('inter/400Regular/Inter_400Regular.ttf')})}</style>
<div style="width:250px;height:330px;position:relative;border-radius:2px 9px 9px 2px;overflow:hidden;background:linear-gradient(90deg,rgba(0,0,0,.32),rgba(0,0,0,0) 8%),linear-gradient(135deg,#B85A6F,#8E3F52);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;box-sizing:border-box">
<div style="position:absolute;inset:16px;border:1.5px solid rgba(235,205,150,.75);border-radius:3px"></div><div style="position:absolute;inset:22px;border:.8px solid rgba(235,205,150,.55);border-radius:2px"></div>
<svg width="22" height="22" viewBox="0 0 22 22" style="position:absolute;left:16px;top:16px"><path d="${fc}" stroke="#EBCD96" fill="none"/></svg><svg width="22" height="22" viewBox="0 0 22 22" style="position:absolute;right:16px;bottom:16px;transform:rotate(180deg)"><path d="${fc}" stroke="#EBCD96" fill="none"/></svg>
<svg width="36" height="32" viewBox="0 0 24 22"><path d="${HEART}" fill="none" stroke="#EBCD96" stroke-width="1.3"/><path d="M12 17 C7 13 4.5 10.5 4.5 7.5" fill="none" stroke="#EBCD96" stroke-width=".6"/></svg>
<div style="font:46px/1.25 F;color:#EED39E;letter-spacing:2px;text-shadow:0 1px 0 rgba(0,0,0,.35)">2512</div><div style="width:60px;height:1px;background:rgba(235,205,150,.7)"></div><div style="font:9px/1.25 I;letter-spacing:3.5px;color:rgba(238,211,158,.9)">UNSERE GESCHICHTE</div></div>`;
// name, breite, hoehe, faktor, html, deckend, qualitaet
const J=[['landschaft',390,844,2.4,X.LANDSCAPE,1,82],['sockel',390,900,1.5,X.PEDESTAL,0,86],['pfeiler-l',78,844,2,X.PILLAR_L,0,86],['pfeiler-r',78,844,2,X.PILLAR_R,0,86],['tor-l',134,644,2.4,X.WING_L,0,88],['tor-r',134,644,2.4,`<div style="transform:scaleX(-1)">${X.WING_R}</div>`,0,88],
['licht',195,422,1,glow('#FFEFD6',.9,'50%','60%','62%'),0,90],['schein',175,215,1,glow('#FFECC8',.75,'50%','50%','50%'),0,90],['vignette',195,422,1,glow('#281419',.35,'50%','50%','75%',1),0,90],
['schmetterling-1',46,32,4,fly('#F2C2A8','#D47F8F'),0,90],['schmetterling-2',46,32,4,fly('#F6D9C4','#E8A9B5'),0,90],
...[['#E8A9B5',1],['#F2C9D1',2],['#D9939F',3]].map(([c,n])=>['herz-'+n,24,22,3,`<svg viewBox="0 0 24 22" width="24" height="22" style="display:block"><path d="${HEART}" fill="${c}"/></svg>`,0,90]),
['einband',250,330,4,cover,0,90],
['schatten',120,120,1.5,`<div style="position:absolute;inset:20px;background:#321E19;filter:blur(8px)"></div>`,0,90]];
(async()=>{const b=await chromium.launch();const out=R+'assets/intro';fs.mkdirSync(out,{recursive:true});
for(const [n,w,h,k,html,op,q] of J){const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:k});const p=await c.newPage();await p.setContent(`<body style="margin:0;overflow:hidden;background:transparent">${html}</body>`);await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:n+'.png',omitBackground:!op});await c.close();
execSync(`python3 -c "from PIL import Image;im=Image.open('${n}.png');im=im.convert('${op?'RGB':'RGBA'}');im.save('${out}/${n}.webp',quality=${q},method=6,alpha_quality=95)"`);}
await b.close();})();
