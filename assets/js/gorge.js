// Camera-space distances use the same logical pixels as the simulation.
// No simulation randomness is consumed by the scenery.
window.createGorge=function(c,art,cascade,scale){
 'use strict';
 const {sin,cos,PI,abs,min,max}=Math;
 const clamp=v=>min(1,max(0,v)),fract=v=>v-Math.floor(v);
 const ease=v=>clamp(v)**2*(3-2*clamp(v));
 const random=n=>fract(43758.5453*sin(12.9898*n+6.173));
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function canvas(w,h){
  const tile=document.createElement('canvas');
  tile.width=w;tile.height=h;
  return tile
 }
 // Fade the edges once. The overlap is hidden in the trunks on both banks.
 const w=1152,advance=948;
 function feather(image){
  const layer=canvas(image.width,image.height),g=layer.getContext('2d');
  g.drawImage(image,0,0);
  const alpha=g.createLinearGradient(0,0,image.width*(w-advance)/w,0);
  alpha.addColorStop(0,'transparent');alpha.addColorStop(.35,'#ffffff18');
  alpha.addColorStop(.65,'#ffffffe9');alpha.addColorStop(1,'white');
  g.globalCompositeOperation='destination-in';g.fillStyle=alpha;
  g.fillRect(0,0,image.width,image.height);
  return layer
 }
 const views=[art.dawnwood,feather(art.falls),feather(art.citadel)];
 const pan=(advance*2+w-960)/4320;
 // A soft porous density field, cached at startup. Drift three independently
 // scaled slices past each other to break up the outline of the spray.
 const vapour=canvas(320,160),mist=vapour.getContext('2d');
 for(let i=0;i<160;i++){
  const x=70+random(i)*180,y=56+random(i+41)*48;
  const g=mist.createRadialGradient(x,y,0,x,y,22+random(i+87)*34);
  g.addColorStop(0,'#f1fffb40');g.addColorStop(1,'#c6f9ff00');
  mist.fillStyle=g;mist.fillRect(x-60,y-60,120,120)
 }
 const ray=canvas(256,480),rg=ray.getContext('2d');
 for(let i=0;i<30;i++){
  const x=10+random(i)*218,r=4+random(i*3)*35;
  const g=rg.createLinearGradient(x-r,0,x+r,0);
  g.addColorStop(0,'#fff0c800');g.addColorStop(.5,'#fff0c83c');g.addColorStop(1,'#fff0c800');
  rg.fillStyle=g;rg.fillRect(x-r,0,r*2,480)
 }
 const fade=rg.createLinearGradient(0,0,0,480);
 fade.addColorStop(0,'white');fade.addColorStop(.49,'#ffffff91');fade.addColorStop(1,'transparent');
 rg.globalCompositeOperation='destination-in';rg.fillStyle=fade;rg.fillRect(0,0,256,480);
 function shafts(origin,time,strength){
  c.save();c.globalCompositeOperation='screen';
  for(let i=0;i<3;i++){
   c.save();c.translate(origin+(i-1)*174+12*sin(time*.007+i),0);
   c.transform(1,0,.7+(i-1)*.22+.026*sin(time*.009+i),1,0,0);
   c.globalAlpha=strength*(.53+.27*sin(i*7+time*.017));
   c.drawImage(ray,-97,0,205,476);c.restore()
  }
  c.restore()
 }
 // Waterfalls run in panorama coordinates. A second turbulent stream runs
 // behind the white crest, with separate velocities on each side of the lip.
 function falls(x,time){
  if(x>1000||x< -380)return;
  c.save();c.translate(x,0);
  for(const [a,b,width,height,slope,speed] of [
   [0,98,19,160,-.06,2.4],[41,105,20,191,-.05,2.8],[90,97,52,201,-.14,3.1],
   [140,91,84,254,-.24,4.6],[139,93,53,233,-.19,3.6],[216,73,18,177,-.13,2.4],
   [277,54,24,168,-.25,3.8],[325,44,18,134,-.12,2.6]]){
   c.save();c.translate(a,b);c.transform(1,0,slope,1,0,0);
   c.beginPath();c.rect(0,0,width,height);c.clip();c.globalAlpha=.66;
   const dy=(time*speed)%320;
   c.drawImage(cascade,0,dy-320,width,320);c.drawImage(cascade,0,dy,width,320);
   c.restore()
  }
  c.globalCompositeOperation='screen';
  for(let i=0;i<11;i++){
   const u=fract(i*.618+time*(.003+.00033*(i%4)));
   const radius=85+112*u;
   c.globalAlpha=.29*sin(PI*u);
   c.drawImage(vapour,142+90*sin(i*87)-radius-u*58,322-u*91-radius*.4,radius*2,radius)
  }
  c.restore()
 }
 function trunk(x,y,width,flip){
  if(x< -width||x>960+width)return;
  c.save();c.translate(x,y);c.scale(flip,1);
  c.drawImage(art.kapok,-width/2,-height(width),width,height(width));
  c.restore()
 }
 function height(width){return max(568,width*2.79)}
 function sky(cam,time,day){
  const offset=cam*pan,late=ease((day-.59)/.38),clock=reduced?0:time;
  for(let i=0;i<views.length;i++){
   const x=i*advance-offset;
   if(x<960&&x+w>0)c.drawImage(views[i],x,-4,w,490)
  }
  falls(advance+669-offset,time);
  c.save();
  const depth=c.createLinearGradient(0,154,0,480);
  depth.addColorStop(0,'#07323600');depth.addColorStop(.57,'#08333238');depth.addColorStop(1,'#041f27cd');
  c.fillStyle=depth;c.fillRect(0,154,960,326);
  // Hide the joins with hanging rainforest vegetation at greater speed
  // than the distant skyline. All silhouettes stay behind the play plane.
  trunk(1060-cam*.484,548,287,1);
  trunk(2076-cam*.502,538,288,-1);
  c.globalCompositeOperation='screen';
  for(let i=0;i<7;i++){
   c.globalAlpha=(.105+.045*sin(clock*.01+i))*(1-.49*late);
   const x=fract(i*.396+clock*.00021-cam*.00037);
   c.drawImage(vapour,x*1550-544,158+99*random(i+31)+23*sin(clock*.005+i),571,191)
  }
  c.restore();
  shafts(185-offset,clock,.63);
  if(cam>760&&cam<3200)shafts(1290-offset,clock,.38*ease((cam-760)/350)*(1-ease((cam-2600)/600)));
  afterglow(cam,clock);
  if(late>0){
   c.save();c.globalAlpha=late*.52;c.globalCompositeOperation='screen';
   for(const [x,y] of [[1956,159],[2890,129],[2933,118]]){
    const r=25+sin(time*.26+x)*3+sin(time*.067)*5;
    const g=c.createRadialGradient(x-offset,y,0,x-offset,y,r);
    g.addColorStop(0,'#ffad52');g.addColorStop(1,'#ff520000');
    c.fillStyle=g;c.fillRect(x-offset-r,y-r,r*2,r*2)
   }
   c.restore()
  }
 }
 // Build the entire suspension span once so the cable tangent is continuous
 // across panel joints. During collapse only the leading cut has to move.
 function suspension({span,count}){
  const width=span*count,tile=canvas(width*scale,160*scale);
  const g=tile.getContext('2d');g.scale(scale,scale);g.translate(0,110);
  const line=(color,size,...points)=>{
   g.beginPath();g.strokeStyle=color;g.lineWidth=size;
   g.moveTo(...points[0]);for(const pt of points.slice(1))g.lineTo(...pt);g.stroke()
  };
  const rail=x=>-39-51*(2*x/width-1)**2;
  const rope=(x,y,a,b,r)=>{
   line('#19190f',r+1.4,[x,y],[a,b]);
   line('#78572c',r,[x,y],[a,b]);
   line('#edcb80',r*.27,[x,y-r*.32],[a,b-r*.32]);
   g.setLineDash([1,3]);line('#201804a8',r,[x,y],[a,b]);g.setLineDash([])
  };
  for(let i=0;i<count;i++){
   const x=i*span;
   rope(x,19,x+span/2,29,2);rope(x+span/2,29,x+span,19,2);
   for(let j=0;j<4;j++){
    const a=x+j*span/4,b=a+span/4;
    rope(a,rail(a),b,rail(b),4);
    rope(a,rail(a)*.48,b,rail(b)*.48,1.7);
    if(j%2===0)rope(a,rail(a)-3,a,18,j?1.5:2.5)
   }
   const y=rail(x)-10;
   g.fillStyle='#2a1a10';g.fillRect(x,y,8,30-y);
   g.fillStyle='#866337';g.fillRect(x+1,y,3,29-y);
   for(let j=0;j<22;j++){
    const v=y+random(i*32+j)*(-y+19);
    g.fillStyle=j%2?'#26160799':'#ffdd833c';g.fillRect(x+random(j)*6,v,1,6)
   }
   for(const v of [y+6,y/2,14]){
    for(let k=0;k<4;k++)line(k%2?'#92714a':'#cea667',1.9,[x-1,v+k*2],[x+9,v+k*2-1])
   }
   g.fillStyle='#2f2117';g.fillRect(x,-4,span,20);
   for(let j=0;j<6;j++){
    const seed=6*i+j,l=span/6,a=x+j*l,v=random(seed)*2-1;
    g.save();g.translate(a,v);g.rotate((random(14+seed)-.5)*.09);
    g.fillStyle='#24160a';g.fillRect(0,0,l,11);
    const grad=g.createLinearGradient(0,-10,0,12);
    for(const [pos,tint] of [[0,'#866442'],[.4,'#d1a56d'],[.45,'#ffe1a6'],[.52,'#9e6737'],[1,'#3a2817']])grad.addColorStop(pos,tint);
    g.fillStyle=grad;g.beginPath();g.moveTo(0,10);g.lineTo(0,0);g.lineTo(3,-9);g.lineTo(l+2,-9);g.lineTo(l-1,0);g.lineTo(l-1,10);g.fill();
    g.fillStyle='rgba(15,12,6,'+random(seed)*.45+')';g.fill();
    for(let k=0;k<23;k++){
     const u=random(k*11+seed)*10,v=random(seed*28+k)*17-8;
     line(k%3?'#30170168':'#ffcd855e',.55,[u,v],[min(u+random(k)*7,l),v+.36])
    }
    g.fillStyle='#251a12';g.fillRect(l/2,3,2,2);g.restore()
   }
   rope(x,15,x+span,15,4);
   for(let k=0;k<9;k++){
    const a=x+random(i*9+k)*span;
    const end=16+random(k*11+i)*25;
    line('#27210e',1,[a,16],[a-1,end]);
    for(let b=16;b<end;b+=3){
     g.fillStyle=b<21?'#566023':'#364518';
     g.fillRect(a-1,b,3*sin(b),2)
    }
   }
  }
  g.fillStyle='#261b12';g.fillRect(width-11,-103,11,137);
  g.fillStyle='#865a35';g.fillRect(width-9,-102,4,134);
  for(const y of [-94,-48,11])for(let i=0;i<4;i++)rope(width-14,y+i*3,width,y+i*3-2,2);
  return tile
 }
 function crossing(tile,river,elapsed){
  const {span,count,deck}=river;
  const cut=min(count,max(0,1+Math.floor(elapsed/river.interval)));
  if(cut===count)return;
  const x=span*cut,width=(count-cut)*span;
  c.drawImage(tile,x*scale,0,width*scale,tile.height,x,deck-110,width,160);
  if(!cut)return;
  const age=elapsed%river.interval;
  c.save();c.translate(x+2,deck);
  for(const y of [-39-51*(2*cut/count-1)**2,15]){
   c.beginPath();c.moveTo(0,y);
   c.quadraticCurveTo(-24,y+age*1.3,-42+sin(age*.24)*14,y+min(49,age*3));
   c.strokeStyle='#21190e';c.lineWidth=3;c.stroke();c.strokeStyle='#ad864e';c.lineWidth=1;c.stroke()
  }
  c.restore()
 }
 // Mirror the waterfall panorama in narrow bands. Depth compresses the
 // reflection while two travelling waves pull neighbouring samples apart.
 function water(cam,left,width,y,time){
  const source=art.falls;
  const u=source.width/w,v=source.height/490;
  const start=left-cam*(1-pan)-advance;
  for(let j=0;j<32;j++){
   const wave=sin(j*.76+time*.061)+.46*sin(j*4.14-time*.112);
   const sx=max(0,min(w-width,start+wave*(4+j*.45)));
   const sy=383-9*j+wave*9;
   c.drawImage(source,sx*u,sy*v,width*u,11*v,0,y+2*j,width,2)
  }
 }
 function ripple(x,y,age){
  if(age<0||age>68)return;
  c.save();c.globalAlpha=1-age/68;c.strokeStyle='#d6fffb';c.lineWidth=1.2;
  for(const lag of [0,9,15]){
   const r=(age-lag)*1.6;if(r<=0)continue;
   c.beginPath();c.ellipse(x+age*.4,y+6,r,r*.12,0,0,PI*2);c.stroke()
  }
  c.restore()
 }
 // Evening backlight picks out the edges of the storm, leaving the ground
 // dark enough for the hostile rounds to read against it.
 function afterglow(cam,clock){
  const x=2528-cam*pan;
  if(x>1340)return;
  c.save();c.globalCompositeOperation='screen';
  c.translate(x,105);c.scale(1,.43);
  const sun=c.createRadialGradient(0,0,0,0,0,369);
  sun.addColorStop(0,'#ffe1a8ca');sun.addColorStop(.17,'#ff9c5c78');
  sun.addColorStop(.53,'#ff763e27');sun.addColorStop(1,'#ff704000');
  c.fillStyle=sun;c.fillRect(-369,-369,738,738);
  c.restore();
  c.save();c.translate(x,105);c.scale(-.82,.73);
  shafts(0,clock,.31);c.restore()
 }
 // Scattered light just below the armour. The core draws charge from the
 // two nacelles during the last 26 ticks of each volley.
 function reactor(b,t){
  const charge=b.fire||b.defeat?0:clamp(1-b.cd/26);
  const heat=.18+(1-b.hp/64)*.4+charge*.36;
  c.save();c.globalCompositeOperation='screen';
  c.globalAlpha=heat;c.drawImage(flare,b.x-216,b.y-229,432,394);
  c.save();c.translate(b.x,390);c.scale(1,.092);
  c.drawImage(flare,-194,-184,388,368);c.restore();
  for(const sign of [-1,1]){
   for(let i=0;i<21;i++){
    const q=fract(i*.618+t*.016);
    const x=b.x+sign*(101+11*sin(q*10+i));
    const y=b.y-55+190*q;
    if(y>387)continue;
    c.globalAlpha=heat*(1-q)*.9;
    c.fillStyle=i%3?'#ff7820':'#fff0ad';
    c.fillRect(x,y,1+random(i),1+q*5)
   }
  }
  c.restore()
 }
 function charge(b,t){
  if(b.cd>=26||b.fire||b.defeat)return;
  const u=clamp(1-b.cd/26);
  c.save();c.translate(b.x,b.y-56);c.globalCompositeOperation='lighter';
  c.globalAlpha=u*(reduced?.35:.71);
  for(const sign of [-1,1]){
   c.beginPath();c.moveTo(sign*98,0);
   for(let j=1;j<=17;j++){
    const q=j/17;
    c.lineTo(sign*98*(1-q),sin(q*PI)*(13*sin(q*PI+t*.17)+14*(random(j+Math.floor(t/3))-.5)))
   }
   c.lineWidth=4;c.strokeStyle='#f9541938';c.stroke();
   c.lineWidth=1;c.strokeStyle='#ffb555';c.stroke()
  }
  c.scale(1,.066);c.drawImage(flare,-190,-155,380,310);c.restore()
 }
 const flare=canvas(192,192),fg=flare.getContext('2d');
 const light=fg.createRadialGradient(96,96,0,96,96,96);
 light.addColorStop(0,'#fff5bd');light.addColorStop(.13,'#ffac42');
 light.addColorStop(.33,'#ff530cc2');light.addColorStop(.63,'#ff46003d');light.addColorStop(1,'#ff370000');
 fg.fillStyle=light;fg.fillRect(0,0,192,192);
 function wake(x,y,t,amount,width){
  c.save();c.globalCompositeOperation='screen';c.globalAlpha=.25*amount;
  c.drawImage(vapour,x-150,y-58,300,94);
  c.strokeStyle='#d6f7ff';c.lineWidth=1.2;c.beginPath();
  for(let i=0;i<50;i++){
   const age=(t+17*i)%(21+i%13);
   if(age>11)continue;
   const dx=x+(random(i)-.5)*width,dy=y+random(i+21)*4-2;
   c.moveTo(dx,dy);c.lineTo(dx-age*.49,dy-.17*age*(11-age));c.lineTo(dx+3,dy)
  }
  c.stroke();c.restore()
 }
 function blastLight(x,y,age,power=1){
  if(age<0||age>=32)return;
  const u=age/32,r=power*(64+160*u);
  c.save();c.globalCompositeOperation='screen';c.globalAlpha=(1-u)**2*(reduced?.31:.92);
  c.translate(x,y);c.drawImage(flare,-r,-r,2*r,2*r);
  c.scale(1,.07);c.drawImage(flare,-r*1.6,-r,3.2*r,r*2);c.restore()
 }
 // Moss trails and small epiphytes grow down over the cut rock. Bake each
 // variant separately, so the wind can tug it about the top attachment.
 function roots(seed){
  const tile=canvas(144,220),g=tile.getContext('2d');
  for(let j=0;j<9;j++){
   const length=28+random(seed+j*18)*167,x=16+random(seed+7*j)*106;
   const arc=y=>x+8*sin(y*.049+j)+.035*y;
   g.beginPath();g.moveTo(x,0);
   for(let y=0;y<length;y+=3)g.lineTo(arc(y),y);
   g.strokeStyle='#201a0c';g.lineWidth=2.8;g.stroke();
   g.strokeStyle='#645826';g.lineWidth=1.15;g.stroke();
   for(let y=6;y<length;y+=7){
    const a=random(11*j+y+seed),size=(1-y/length*.5)*(.54+a*.72);
    g.save();g.translate(arc(y),y);g.rotate(.86*(a>.5?1:-1));g.scale(size,size);
    g.beginPath();g.moveTo(0,0);g.bezierCurveTo(10,1,6,11,0,17);
    g.quadraticCurveTo(-12,1,0,0);
    g.fillStyle=['#1d2c0d','#2e4213','#51641e','#374814'][j%4];g.fill();
    g.fillStyle='#9eaa454d';g.beginPath();g.moveTo(0,0);g.bezierCurveTo(10,1,6,11,0,17);g.fill();
    g.restore()
   }
  }
  return tile
 }
 const vines=[roots(33),roots(12),roots(197)];
 // A repeating shadow field at a scale larger than any platform. It slides
 // with the wind in world coordinates, independently of camera motion.
 const shade=canvas(1024,128),sg=shade.getContext('2d');
 for(let i=0;i<85;i++){
  const x=random(i)*1024,y=random(i+56)*128,r=19+random(i*2)*83;
  for(const dx of [-1024,0,1024]){
   if(x+dx+r<0||x+dx-r>1024)continue;
   const g=sg.createRadialGradient(x+dx,y,0,x+dx,y,r);
   g.addColorStop(0,'#031714ab');g.addColorStop(.5,'#02190f72');g.addColorStop(1,'#00160c00');
   sg.fillStyle=g;sg.fillRect(x+dx-r,y-r,2*r,2*r)
  }
 }
 function cliff(x,y,width,time,late){
  const clock=reduced?0:time,base=y>320;
  c.save();c.translate(x,y);
  if(base){
   c.save();c.globalAlpha=.56-.34*late;
   c.beginPath();c.rect(4,-5,width-8,122);c.clip();
   const dx=-1024*fract((x+12*sin(clock*.019)+7*sin(clock*.031))/1024);
   for(let i=0;i<2;i++)c.drawImage(shade,dx+i*1024,-5+2*sin(clock*.022),1024,128);
   c.restore()
  }
  const n=base?Math.floor(width/90):2;
  for(let i=0;i<n;i++){
   const seed=i*13+x;
   const pos=(i+random(seed)*.8+.1)*width/n;
   c.save();c.translate(pos,base?9:14);
   c.rotate(.042*sin(clock*.036+seed)+.037*sin(clock*.021-(x+pos)*.008));
   const h=(base?68:33)*(1+.77*random(seed+8));
   c.drawImage(vines[Math.floor(random(seed+6)*3)],-h*.32,0,h*.64,h);
   c.restore()
  }
  c.restore()
 }
 function drift(cam,time,storm){
  if(reduced)return;
  c.save();
  // Tumble with the gust; thin to an edge as the blade rolls over.
  for(let i=0;i<23;i++){
   const rate=.3+random(i)*.44;
   const u=fract(i*.371+time*rate/530),a=sin(time*.027+i*1.13);
   const x=fract(i*.618+(time*rate*.54-cam*(.68+.037*(i%5)))/1220)*1220-130+46*a;
   const y=-36+517*u+9*sin(time*.061+i);
   c.save();c.translate(x,y);c.rotate(a+time*.026+i);
   c.scale(.75+random(i),.92*cos(time*.05+i));
   c.globalAlpha=(.45+.32*random(45+i))*clamp(8*u)*clamp(8-8*u);
   c.fillStyle=storm?'#a27b45':i%3?'#a7a944':'#f5b54a';
   c.beginPath();c.moveTo(-4,0);c.quadraticCurveTo(0,-4,5,0);c.quadraticCurveTo(0,4,-4,0);c.fill();
   c.fillStyle='#3d3b1a9a';c.fillRect(-3,0,7,.7);c.restore()
  }
  c.restore()
 }
 function scuff(x,y,dir,tick,wet){
  if(reduced||tick>18)return;
  const u=tick/19;
  c.save();c.translate(x,y);c.scale(dir,1);c.globalAlpha=(1-u)*.23;
  c.drawImage(vapour,-25-55*u,-14-31*u,34+62*u,18+21*u);
  c.globalAlpha=1-u;
  for(let i=0;i<8;i++){
   const px=-u*(12+random(i)*45),py=-u*(1-u)*(12+random(i+83)*38);
   c.fillStyle=wet?'#d6faff':i%2?'#c3ad62':'#aeb64a';
   c.fillRect(px,py,1.5+random(i)*1.1,1+random(i+65))
  }
  c.restore()
 }
 return {cliff,drift,scuff,sky,suspension,crossing,water,ripple,reactor,charge,wake,blastLight}
};
