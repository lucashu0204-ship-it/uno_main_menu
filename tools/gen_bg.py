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
  sky([[0,'#020b1a'],[.5,'#0b2f55'],[.75,'#2a6c92'],[1,'#051424']]);
  for(let i=0;i<220;i++)dot(R(W),R(360),R(1.7,.3),'rgba(235,250,255,'+R(.9,.2)+')');
  [['90,255,205',120],['110,190,255',190],['185,140,255',80]].forEach(([rgb,base],k)=>{for(let x=0;x<=W;x+=7){const y=base+Math.sin(x/170+k*2)*55+Math.sin(x/61+k)*16,h=R(190,90);const l=g.createLinearGradient(0,y-h*.7,0,y+h*.5);l.addColorStop(0,'rgba('+rgb+',0)');l.addColorStop(.6,'rgba('+rgb+',.2)');l.addColorStop(1,'rgba('+rgb+',0)');g.fillStyle=l;g.fillRect(x,y-h*.7,7,h*1.2);}});
  const peak=(x,y,w,col,side)=>{poly([[x-w,590],[x,y],[x+w,590]],col);poly([[x,y],[x-w*.3,y+(590-y)*.3],[x-w*.12,y+(590-y)*.25],[x,y+(590-y)*.42],[x+w*.13,y+(590-y)*.24],[x+w*.3,y+(590-y)*.3]],'#dff4ff');poly([[x,y],[x+w,590],[x+w*.18,590]],side);};
  peak(230,300,330,'#1d4a6e','rgba(3,18,34,.4)');peak(640,240,390,'#285d85','rgba(3,18,34,.38)');peak(1060,320,320,'#1a4466','rgba(3,18,34,.4)');
  const l=g.createLinearGradient(0,575,0,H);l.addColorStop(0,'#5ea6c8');l.addColorStop(.25,'#1c4f74');l.addColorStop(1,'#04111f');g.fillStyle=l;g.fillRect(0,575,W,H-575);waves(580,'rgba(220,248,255,.22)');
  g.strokeStyle='rgba(225,250,255,.35)';g.lineWidth=1.5;for(let i=0;i<14;i++){let x=R(W),y=R(H,600);g.beginPath();g.moveTo(x,y);for(let k=0;k<4;k++){x+=R(70,-70);y+=R(26,-8);g.lineTo(x,y);}g.stroke();}
  const pine=(x,y,h)=>{for(let i=0;i<5;i++){const w=h*(.34-i*.045),yy=y-i*h*.17;poly([[x-w,yy],[x,yy-h*.3],[x+w,yy]],'#06182a');poly([[x-w*.45,yy-h*.16],[x,yy-h*.3],[x+w*.45,yy-h*.16]],'rgba(210,240,255,.75)');}};
  for(let i=0;i<12;i++)pine(R(250,-10),R(640,590),R(190,80));for(let i=0;i<8;i++)pine(R(W+20,1110),R(640,590),R(170,70));
  const crystal=(x,y,len,w,a,col)=>{g.save();g.translate(x,y);g.rotate(a);poly([[0,-w],[len*.75,-w*.55],[len,0],[len*.75,w*.55],[0,w]],col);g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=1.5;g.beginPath();g.moveTo(0,0);g.lineTo(len,0);g.stroke();g.restore();};
  [[0,H,-1],[W,H,-2.14]].forEach(([x,y,a])=>{for(let i=0;i<9;i++)crystal(x,y,R(230,90),R(26,12),a+R(.75,-.75),'rgba('+(i%2?'150,215,255':'220,246,255')+',.62)');});
  for(let i=0;i<230;i++)dot(R(W),R(H),R(2.6,.6),'rgba(240,252,255,'+R(.85,.25)+')');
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
