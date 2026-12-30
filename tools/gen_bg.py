# 重新產生三張傳說主題的主畫面背景（assets/bg-*.jpg），需要 playwright
import base64, pathlib
from playwright.sync_api import sync_playwright

JS = r"""
(kind) => {
const W=1280,H=720,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
let s=7;const R=(a=1,b=0)=>{s=(s*16807)%2147483647;return b+(s/2147483647)*(a-b);};
const sky=(stops)=>{const l=g.createLinearGradient(0,0,0,H);stops.forEach(([o,col])=>l.addColorStop(o,col));g.fillStyle=l;g.fillRect(0,0,W,H);};
const glow=(x,y,r,col)=>{const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,col);q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2);};
const dot=(x,y,r,col)=>{g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,7);g.fill();};
const poly=(p,col)=>{g.fillStyle=col;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();};
const ridge=(base,amp,col,step=60)=>{const p=[[0,H]];for(let x=0;x<=W+step;x+=step)p.push([x,base-R(amp)]);p.push([W+step,H]);poly(p,col);};
const roof=(x,y,w,col)=>{g.fillStyle=col;g.beginPath();g.moveTo(x-w,y);g.quadraticCurveTo(x-w*.6,y-w*.1,x-w*.35,y-w*.34);g.lineTo(x+w*.35,y-w*.34);g.quadraticCurveTo(x+w*.6,y-w*.1,x+w,y);g.closePath();g.fill();};
const pagoda=(x,y,n,w,col,lit)=>{for(let i=0;i<n;i++){const ww=w*(1-i*.13),yy=y-i*w*.62;g.fillStyle=col;g.fillRect(x-ww*.45,yy-w*.34,ww*.9,w*.36);roof(x,yy-w*.3,ww,col);g.fillStyle=lit;for(let k=-1;k<=1;k++)g.fillRect(x+k*ww*.24-3,yy-w*.22,6,w*.14);}g.fillStyle=col;g.fillRect(x-2,y-n*w*.62-w*.5,4,w*.5);};
const waves=(y0,col)=>{g.strokeStyle=col;g.lineWidth=2;for(let i=0;i<70;i++){const y=y0+R(H-y0),x=R(W),l=R(90,20);g.beginPath();g.moveTo(x,y);g.lineTo(x+l,y);g.stroke();}};
if(kind==='sakura'){
  sky([[0,'#140a26'],[.55,'#4a1f45'],[.78,'#8a3a5e'],[1,'#1a0c1c']]);
  for(let i=0;i<160;i++)dot(R(W),R(330),R(1.6,.4),'rgba(255,240,250,'+R(.8,.2)+')');
  glow(560,250,330,'rgba(255,190,215,.45)');dot(560,250,132,'#ffe9f0');dot(520,215,26,'rgba(230,180,200,.35)');dot(600,290,38,'rgba(230,180,200,.3)');
  ridge(520,90,'#3a1a3c',110);poly([[120,560],[430,330],[740,560]],'#2c1432');poly([[372,373],[430,330],[490,375],[455,366],[430,392],[405,368]],'#f3dbe6');
  ridge(575,45,'#22102a',70);pagoda(830,570,4,66,'#160a1c','#ffc978');
  const l=g.createLinearGradient(0,570,0,H);l.addColorStop(0,'#3d1b3f');l.addColorStop(1,'#0e0712');g.fillStyle=l;g.fillRect(0,570,W,H-570);
  for(let i=0;i<22;i++){g.fillStyle='rgba(255,214,230,'+(.3-i*.011)+')';const w=170-i*5;g.fillRect(560-w/2+R(30,-30),578+i*6,w,3);}
  waves(575,'rgba(255,170,205,.18)');
  const branch=(x,y,a,len,th)=>{const x2=x+Math.cos(a)*len,y2=y+Math.sin(a)*len;g.strokeStyle='#1c0b14';g.lineWidth=th;g.lineCap='round';g.beginPath();g.moveTo(x,y);g.quadraticCurveTo((x+x2)/2+R(20,-20),(y+y2)/2+R(20,-20),x2,y2);g.stroke();
    if(th<11)for(let i=0;i<26;i++){const bx=x2+R(52,-52),by=y2+R(38,-38),r=R(9,3.5),col=['#ffd3e2','#ff9fc0','#e46f9c','#fff0f5'][Math.floor(R(4))];for(let k=0;k<5;k++)dot(bx+Math.cos(k*1.256)*r*.7,by+Math.sin(k*1.256)*r*.7,r*.6,col);dot(bx,by,r*.25,'#ffe27a');}
    if(th>4){branch(x2,y2,a-R(.8,.25),len*.74,th*.62);branch(x2,y2,a+R(.8,.25),len*.7,th*.58);}};
  branch(-20,330,-.62,150,34);branch(W+20,210,3.55,145,28);branch(-10,40,.12,110,15);
  for(let i=0;i<130;i++){g.save();g.translate(R(W),R(H));g.rotate(R(7));g.fillStyle='rgba(255,183,207,'+R(.85,.3)+')';g.beginPath();g.ellipse(0,0,R(8,3),R(4,2),0,0,7);g.fill();g.restore();}
}
if(kind==='ice'){
  sky([[0,'#01061a'],[.42,'#082a5a'],[.7,'#2f7fa8'],[.8,'#9fdcec'],[1,'#051424']]);
  for(let i=0;i<300;i++)dot(R(W),R(380),R(1.6,.3),'rgba(235,250,255,'+R(.95,.2)+')');
  for(let i=0;i<14;i++){const x=R(W),y=R(250,10),r=R(9,4);g.strokeStyle='rgba(230,250,255,.85)';g.lineWidth=1;g.beginPath();g.moveTo(x-r,y);g.lineTo(x+r,y);g.moveTo(x,y-r);g.lineTo(x,y+r);g.stroke();}
  g.globalCompositeOperation='lighter';
  [['40,255,180',150,70,.3],['60,190,255',225,60,.24],['170,110,255',100,45,.22],['255,120,210',60,26,.14]].forEach(([rgb,base,amp,al],k)=>{for(let x=0;x<=W;x+=3){const y=base+Math.sin(x/190+k*1.7)*amp+Math.sin(x/53+k*3)*13,h=R(210,110)*(.75+.25*Math.sin(x/90+k));const l=g.createLinearGradient(0,y-h,0,y+40);l.addColorStop(0,'rgba('+rgb+',0)');l.addColorStop(.86,'rgba('+rgb+','+al*R(1,.55)+')');l.addColorStop(1,'rgba('+rgb+',0)');g.fillStyle=l;g.fillRect(x,y-h,3,h+40);}});
  g.globalCompositeOperation='source-over';
  glow(800,150,200,'rgba(200,240,255,.55)');dot(800,150,62,'#eefbff');dot(778,132,13,'rgba(160,205,230,.4)');dot(822,170,18,'rgba(160,205,230,.35)');
  g.strokeStyle='rgba(220,248,255,.35)';g.lineWidth=2;g.beginPath();g.arc(800,150,104,0,7);g.stroke();
  const HY=575;
  const range=(peaks,dark,lit,snow)=>{peaks.forEach(([x,y,w])=>{
    const edge=(x0,y0,x1,y1,n,j)=>{const p=[];for(let i=0;i<=n;i++){const t=i/n;p.push([x0+(x1-x0)*t+(i&&i<n?R(j,-j):0),y0+(y1-y0)*t+(i&&i<n?R(j,-j):0)]);}return p;};
    const L=edge(x-w,HY,x,y,7,13),Rt=edge(x,y,x+w,HY,7,13),mid=edge(x,y,x+w*.1,HY,6,24);
    poly([...L,...Rt],dark);poly([...L,...mid.slice(1),[x-w,HY]],lit);
    if(snow){const h=HY-y;poly([[x,y],[x-w*.27,y+h*.27],[x-w*.18,y+h*.24],[x-w*.14,y+h*.4],[x-w*.05,y+h*.27],[x+w*.02,y+h*.46]],'#f4fcff');poly([[x,y],[x+w*.02,y+h*.46],[x+w*.08,y+h*.25],[x+w*.17,y+h*.36],[x+w*.2,y+h*.22],[x+w*.28,y+h*.28]],'#a9d4ea');}});};
  range([[60,360,260],[430,335,300],[900,350,280],[1240,330,300]],'#163d66','#22568a',false);
  range([[250,265,300],[640,300,330],[1060,255,320]],'#123254','#2c6795',true);
  glow(640,520,330,'rgba(160,235,255,.32)');
  const spire=(x,h,w)=>{poly([[x-w,HY],[x-w*.8,HY-h*.72],[x,HY-h],[x+w*.8,HY-h*.72],[x+w,HY]],'rgba(195,238,255,.92)');poly([[x,HY-h],[x+w*.8,HY-h*.72],[x+w,HY],[x,HY]],'rgba(80,160,210,.85)');g.fillStyle='#fff7c8';for(let k=1;k<4;k++)g.fillRect(x-2,HY-h*.18*k,4,9);dot(x,HY-h-3,3,'#ffffff');};
  [[570,78,13],[602,118,16],[640,168,21],[680,108,16],[712,70,13],[622,80,10],[660,92,10]].forEach(a=>spire(...a));
  const l=g.createLinearGradient(0,HY,0,H);l.addColorStop(0,'#8fd6ea');l.addColorStop(.18,'#2a6c95');l.addColorStop(1,'#030e1d');g.fillStyle=l;g.fillRect(0,HY,W,H-HY);
  g.save();g.globalAlpha=.34;g.translate(0,HY*2);g.scale(1,-1);g.drawImage(c,0,240,W,HY-240,0,240,W,HY-240);g.restore();
  [[800,'230,250,255',110],[640,'170,235,255',150],[330,'80,255,200',190]].forEach(([x,rgb,w])=>{for(let i=0;i<24;i++){g.fillStyle='rgba('+rgb+','+(.34-i*.012)+')';const ww=w-i*3;g.fillRect(x-ww/2+R(36,-36),HY+5+i*6,ww,2);}});
  waves(HY+4,'rgba(220,248,255,.2)');
  g.strokeStyle='rgba(225,250,255,.45)';g.lineWidth=1.5;for(let i=0;i<22;i++){let x=R(W),y=R(H,600);g.beginPath();g.moveTo(x,y);for(let k=0;k<5;k++){x+=R(64,-64);y+=R(24,-8);g.lineTo(x,y);}g.stroke();}
  const pine=(x,y,h)=>{for(let i=0;i<6;i++){const w=h*(.34-i*.042),yy=y-i*h*.15;poly([[x-w,yy],[x,yy-h*.27],[x+w,yy]],'#041222');poly([[x-w*.5,yy-h*.13],[x,yy-h*.27],[x+w*.5,yy-h*.13],[x,yy-h*.17]],'rgba(225,246,255,.85)');}};
  for(let i=0;i<16;i++)pine(R(260,-10),R(645,592),R(180,70));for(let i=0;i<12;i++)pine(R(W+20,1070),R(645,592),R(170,70));
  const crystal=(x,y,len,w,a)=>{g.save();g.translate(x,y);g.rotate(a);const q=g.createLinearGradient(0,0,len,0);q.addColorStop(0,'rgba(60,140,210,.95)');q.addColorStop(1,'rgba(235,252,255,.95)');poly([[0,-w],[len*.72,-w*.7],[len,0],[len*.72,w*.7],[0,w]],q);poly([[0,0],[len,0],[len*.72,w*.7],[0,w]],'rgba(10,60,110,.35)');g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=1.6;g.beginPath();g.moveTo(0,-w);g.lineTo(len*.72,-w*.7);g.lineTo(len,0);g.lineTo(0,0);g.stroke();g.restore();};
  [[30,H+15,-1.57],[W-30,H+15,-1.57]].forEach(([x,y],s)=>{glow(x,y-90,190,'rgba(120,220,255,.35)');[[-.62,150,22],[.62,165,24],[-.3,230,28],[.34,205,26],[0,285,34],[-.95,100,17],[.95,110,18]].forEach(([a,len,w])=>crystal(x+a*40,y,len,w,-1.57+a*(s?.9:1)));});
  for(let x=0;x<W;x+=R(26,12)){const h=R(52,8)*(x>250&&x<1030?.45:1),w=R(8,3);poly([[x-w,0],[x+w,0],[x+R(2,-2),h]],'rgba(205,240,255,'+R(.85,.45)+')');}
  for(let i=0;i<260;i++)dot(R(W),R(H),R(2.4,.6),'rgba(240,252,255,'+R(.85,.25)+')');
  for(let i=0;i<22;i++){const x=R(W),y=R(H),r=R(11,5);g.strokeStyle='rgba(240,252,255,'+R(.75,.35)+')';g.lineWidth=1.4;g.beginPath();for(let k=0;k<6;k++){const a=k*1.047;g.moveTo(x,y);g.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);}g.stroke();}
}
if(kind==='dragon'){
  sky([[0,'#120302'],[.5,'#4a0b06'],[.76,'#8c2a0c'],[1,'#170503']]);
  glow(640,330,470,'rgba(255,176,60,.42)');dot(640,330,150,'rgba(255,206,110,.3)');
  const cloud=(x,y,r)=>{for(let i=0;i<6;i++){const cx=x+i*r*.85,cy=y+(i%2)*r*.3;dot(cx,cy,r*(1-Math.abs(i-2.5)*.14),'rgba(120,45,14,.55)');g.strokeStyle='rgba(255,200,90,.5)';g.lineWidth=2.5;g.beginPath();for(let t=0;t<11;t+=.3){const q=r*.7*(1-t/13);const px=cx+Math.cos(t)*q,py=cy+Math.sin(t)*q;t?g.lineTo(px,py):g.moveTo(px,py);}g.stroke();}};
  cloud(-30,210,44);cloud(880,120,38);cloud(130,490,30);cloud(990,450,42);
  const pt=(t)=>[1330-t*1400,150+Math.sin(t*9.2+.6)*92+t*40];
  for(let i=300;i>=0;i--){const t=i/300,[x,y]=pt(t),r=8+30*Math.pow(1-t,.55);if(i%6===0){const[ax,ay]=pt(t+.01),a=Math.atan2(ay-y,ax-x)-1.57;poly([[x+Math.cos(a-.5)*r*.8,y+Math.sin(a-.5)*r*.8],[x+Math.cos(a)*r*1.9,y+Math.sin(a)*r*1.9],[x+Math.cos(a+.5)*r*.8,y+Math.sin(a+.5)*r*.8]],'#e8562a');}
    dot(x,y,r,i%8<4?'#e6b23e':'#c58a22');if(i%4===0){g.strokeStyle='rgba(90,40,5,.6)';g.lineWidth=2;g.beginPath();g.arc(x,y,r*.6,.4,2.7);g.stroke();}}
  const[hx,hy]=pt(0);g.save();g.translate(hx-120,hy+6);
  g.strokeStyle='#ffe2a0';g.lineCap='round';for(const k of[-1,1]){g.lineWidth=9;g.beginPath();g.moveTo(20,k*26);g.quadraticCurveTo(70,k*86,120,k*70);g.stroke();g.lineWidth=4;g.beginPath();g.moveTo(-58,k*12);g.bezierCurveTo(-120,k*30,-110,k*90,-168,k*78);g.stroke();}
  g.fillStyle='#e6b23e';g.beginPath();g.ellipse(0,0,66,44,0,0,7);g.fill();g.beginPath();g.ellipse(-48,4,34,26,0,0,7);g.fill();
  poly([[-72,14],[-20,26],[-44,44]],'#7a1408');for(let i=0;i<5;i++)poly([[-66+i*11,18+i*2],[-61+i*11,31+i*2],[-56+i*11,20+i*2]],'#fff6dc');
  for(const k of[-1,1]){dot(-8,k*19,12,'#fff8e0');dot(-12,k*19,6,'#b01a08');}for(let i=0;i<9;i++)poly([[40,-40+i*10],[92+R(30),-48+i*12],[46,-28+i*10]],'#e8562a');
  g.restore();
  ridge(610,35,'#230805',80);
  [[120,640,120],[1150,640,130],[330,660,80],[950,665,70]].forEach(([x,y,w])=>{g.fillStyle='#120302';g.fillRect(x-w*.7,y-w*.3,w*1.4,H);roof(x,y-w*.25,w,'#120302');roof(x,y-w*.62,w*.7,'#120302');g.fillRect(x-w*.4,y-w*.64,w*.8,w*.3);g.strokeStyle='#d9a23a';g.lineWidth=2.5;g.beginPath();g.moveTo(x-w,y-w*.25);g.lineTo(x+w,y-w*.25);g.stroke();for(let k=-2;k<=2;k++){glow(x+k*w*.26,y-w*.06,16,'rgba(255,190,80,.9)');}});
  for(let i=0;i<190;i++)dot(R(W),R(H),R(2.4,.5),'rgba(255,214,110,'+R(.8,.2)+')');
}
const v=g.createRadialGradient(W/2,H/2,250,W/2,H/2,820);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.55)');g.fillStyle=v;g.fillRect(0,0,W,H);
return c.toDataURL('image/jpeg',.82).split(',')[1];
}
"""
root = pathlib.Path(__file__).resolve().parent.parent
with sync_playwright() as p:
    page = p.chromium.launch().new_page()
    for kind in ("sakura", "ice", "dragon"):
        (root / "assets" / f"bg-{kind}.jpg").write_bytes(base64.b64decode(page.evaluate(JS, kind)))
