import * as T from 'three';
import {R,SURFACE,D,zone,ground,rng,dist,have,center} from './world.mjs';
const B=new T.BoxGeometry(1,1,1), C=new T.CylinderGeometry(.71,1,1,9), S=new T.IcosahedronGeometry(1,0), SP=new T.IcosahedronGeometry(1,1), Q=new T.ConeGeometry(1,1,9), U=new T.TorusGeometry(1,.085,7,48), PL=new T.PlaneGeometry(1,1);
const stash=new Map(), v3=(x,y,z)=>new T.Vector3(x,y,z);
export function mat(c,glow=0){let k=c+':'+glow;if(!stash.has(k))stash.set(k,new T.MeshStandardMaterial({color:c,flatShading:true,roughness:.88,emissive:glow?c:0,emissiveIntensity:glow}));return stash.get(k);}
export function mesh(g,o,c,x,y,z,sx=1,sy=1,sz=1,angle=0,glow=0){let m=new T.Mesh(o,mat(c,glow));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.y=angle;g.add(m);return m;}
const box=(g,c,x,y,z,w,h,d,a=0)=>mesh(g,B,c,x,y,z,w,h,d,a);
const rock=(g,c,x,y,z,w,h,d,a=0)=>mesh(g,S,c,x,y,z,w,h,d,a);
const column=(g,c,x,y,z,w,h)=>mesh(g,C,c,x,y,z,w,h,w);
const ring=(g,c,x,y,z,r,t=0)=>{const m=mesh(g,U,c,x,y,z,r,r,r,0,.12);m.rotation.z=t;return m};
function cutbeam(g,c,a,b,w){let A=new T.Vector3(...a),D=new T.Vector3(...b).sub(A);const m=box(g,c,0,0,0,w,D.length(),w);m.position.copy(A.addScaledVector(D,.5));m.quaternion.setFromUnitVectors(v3(0,1,0),D.normalize());return m}
function slab(g,c,x,y,z,w,h,d){return mesh(g,C,c,x,y,z,w,h,d);}
export function water(g,c,x,y,z,wx,wz){
 const uniforms={phase:{value:0},tint:{value:new T.Color(c)}};
 const m=new T.Mesh(new T.CircleGeometry(1,72),new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 p;uniform float phase;uniform vec3 tint;void main(){float a=p.x*27.+p.y*9.;float b=p.y*32.-p.x*9.;float w=sin(a+phase*.65+sin(b*.4-phase*.35)*1.4)*.5+sin(b-phase*.72)*.5;float crest=smoothstep(.83,1.,w);vec3 col=mix(tint*.54,tint*1.36,.53+w*.25)+vec3(.25,.40,.38)*crest;float rim=smoothstep(.80,.98,length(p));gl_FragColor=vec4(col,.91-rim*.3);}`}));
 m.position.set(x,y,z);m.rotation.x=-Math.PI/2;m.scale.set(wx,wz,1);g.add(m);return m;
}
export function marker(g,color,x,y,z,kind='record'){
 const a=new T.Group();a.position.set(x,y,z);g.add(a);
 if(kind==='plant'){for(let j=0;j<5;j++){const q=j*1.26;mesh(a,Q,color,Math.sin(q)*.47,.42,Math.cos(q)*.47,.24,.95,.24,q,.15);}return a;}
 if(kind==='portal'){ring(a,color,0,2.15,0,2.25);column(a,0x3b393b,-2,1,0,.38,2);column(a,0x3b393b,2,1,0,.38,2);slab(a,0x605964,0,.14,0,2.9,.28,1.65);return a;}
 if(kind==='site'){for(let j=0;j<5;j++)column(a,0x7c796c,Math.cos(j*1.26)*1.5,.4,Math.sin(j*1.26)*1.5,.22,.8+j*.15); return a;}
 if(kind==='supply'){box(a,0x5b4632,0,.44,0,1.03,.88,.82);box(a,color,0,.78,0,1.1,.13,.89);for(const x of [-.32,.32])box(a,0xa68052,x,.48,.44,.10,.68,.06);return a;}
 column(a,0x54504d,0,.44,0,.5,.88);const gem=mesh(a,SP,color,0,1.16,0,.44,.55,.44,0,.52);gem.userData.spin=true;
 if(kind==='secret'){ring(a,color,0,.95,0,.71);a.scale.setScalar(.8);}
 return a;
}
function lodge(g,x,y,z,col,roof,turn=0){
 const a=new T.Group();a.position.set(x,y,z);a.rotation.y=turn;g.add(a);
 box(a,0x52534c,0,.35,0,7.4,.7,5.6);
 box(a,col,0,2.04,0,7,3.5,5.25);
 for (const q of [-1,1]) {
   const roofFace=box(a,roof,0,4.27,q*1.43,7.6,.20,3.33);roofFace.rotation.x=q*.44;
   for(let k=-6;k<=6;k++){const d=box(a,0xb17757,k*.55,4.38,q*1.43,.052,.06,3.38);d.rotation.x=q*.44;}
 }
 for(const x of [-3.44,3.44]){
   let m=mesh(a,new T.CylinderGeometry(1,1,1,3,1,false,Math.PI/6),col,x,3.92,0,1,.20,3.04);m.rotation.z=Math.PI/2;
 }
 box(a,0x2a231d,0,1.25,2.67,1.2,2.3,.10);
 for(const q of [-2.35,2.35]){box(a,0x302824,q,2.30,2.69,1.22,1.28,.10);mesh(a,B,0xffc574,q,2.32,2.76,.90,.92,.04,0,.75);box(a,0x352b20,q,2.30,2.79,.08,1.18,.04);box(a,0x352b20,q,2.30,2.79,1.04,.09,.04);}
 for(const q of [-3.3,3.3])box(a,0x4d392b,q,2.1,2.75,.22,3.55,.15);
 box(a,0x7d6b5a,2.5,4.85,-1.4,.6,2.6,.58);box(a,0x504035,2.5,6.08,-1.4,.77,.18,.75);
 return a;
}
export function figure(g,x,y,z,color,spec=0,enemy=false){
 const a=new T.Group();a.position.set(x,y,z);g.add(a);
 const legs=[-.19,.19].map((q)=>{let leg=new T.Group();leg.position.set(q,.75,0);mesh(leg,B,enemy?0x40324a:0x383b42,0,-.34,0,.24,.7,.27);box(leg,0x26262d,0,-.69,.08,.25,.14,.4);a.add(leg);return leg;});
 const cloth=enemy?color:0x71615c;const torso=mesh(a,C,color,0,1.1,0,.60,.75,.34,0,enemy?.19:0);torso.rotation.y=Math.PI/8;
 box(a,0x413437,0,.94,0,.85,.10,.58);
 const head=mesh(a,SP,enemy?color:[0xcf996e,0x9d6856,0xe0ba92,0xa2764d][spec%4],0,1.82,0,.26,.31,.25,0,enemy?.32:0);
 for(const q of [-.088,.088])mesh(a,S,enemy?0xffcf90:0x302528,q,1.87,.215,.035,.026,.03,0,enemy?1.4:0);
 if(enemy){for(const q of [-.21,.21]){const m=mesh(a,Q,0x6e6980,q,2.12,0,.12,.43,.12);m.rotation.z=q*1.2;}}
 else{mesh(a,C,0x332c39,0,2.01,0,.31,.13,.29);mesh(a,Q,cloth,0,2.15,0,.27,.31,.26);}
 const arms=[-.48,.48].map(q=>{const a2=new T.Group();a2.position.set(q,1.39,0);mesh(a2,C,cloth,0,-.25,0,.17,.54,.17);a.add(a2);return a2;});
 a.userData.parts={legs,arms,head,torso};return a;
}
export function landmark(g,i,x,y,z){
 const o=new T.Group();g.add(o);o.position.set(x,y,z);
 const a=R[i].accent,c=[0xbbaa77,0x665e4f,0xc3d9da,0x69897e,0x5f4a52,0x5d5681,0x9caa94,0xddb074,0xdfab71,0x8474a5][i];
 const anim=[];
 slab(o,c,0,.19,0,9,.38,8.5);slab(o,0x54494f,0,.43,0,5.6,.15,5.6);
 for(let j=0;j<11;j++){const th=j*6.283/11;box(o,a,Math.cos(th)*5.2,.53,Math.sin(th)*5.2,.61,.11,.21,Math.PI/2-th);}
 if(i===0){
   lodge(o,-10,0,-3,0xd6b580,0x674635,.18);column(o,c,0,5.5,0,2.1,10.4);slab(o,0x986446,0,9.5,0,2.5,.42,2.5);mesh(o,Q,0x845743,0,11.1,0,2.6,2.8,2.6);
   const arm=new T.Group();o.add(arm);arm.position.set(0,7.2,1.75);ring(arm,0xd4b985,0,0,0,1.3);
   for(let j=0;j<4;j++){let s=new T.Group();s.rotation.z=j*Math.PI/2;arm.add(s);box(s,0x694833,0,1.9,0,.20,4.1,.18);box(s,0xbda67c,0,3.0,0,.91,2.35,.13);}anim.push({m:arm,k:'sail'});
 }else if(i===1){
   column(o,0x514435,0,10,1,3.1,20);for(let j=0;j<8;j++){let th=j*.785;const m=mesh(o,C,0x605142,Math.cos(th)*3,3,1+Math.sin(th)*3,1.15,8.5,1.2,th);m.rotation.z=.41;rock(o,0x355c47,Math.cos(th)*5.9,17+j%3*2,Math.sin(th)*5.9,5.6,4.3,5.3,th);}rock(o,0x375640,0,23,1,9,4,9);ring(o,a,0,3.1,3.3,2.7);
   for(let j=0;j<4;j++)cutbeam(o,0x695e49,[-4+j*2.7,1,2],[j-1.5,9,-.5],.72);
 }else if(i===2 || i===9){
   for(let j=0;j<8;j++){const th=j*.785;const x=Math.cos(th)*5.3,z=Math.sin(th)*5.3;column(o,c,x,3.55,z,.54,6.3);slab(o,a,x,6.66,z,.77,.3,.77);}
   let r=ring(o,a,0,7,0,5.4);r.rotation.x=Math.PI/2;
   const orb=mesh(o,SP,a,0,9.3,0,1.25,1.25,1.25,0,.7);anim.push({m:orb,k:'spin'});
   for(let j=0;j<3;j++){let m=ring(o,a,0,9.35,0,3.2+j*1.05,.6*j);m.rotation.x=.5+j*.62;anim.push({m,k:'spin'});}
   if(i===9)for(let j=0;j<6;j++){let th=j*1.047;const m=rock(o,c,Math.cos(th)*15,5+j%2*3,Math.sin(th)*15,3.2,4,2.3,th);anim.push({m,k:'spin'});}
 }else if(i===3||i===7){
   for(let j=0;j<4;j++)box(o,c,0,.54+j*.42,0,12-j*.95,.6,11-j*1.1);
   for(const x of [-4,-2,2,4]) for(const z of [-2,2]){column(o,c,x,3.8,z,.46,5.6);box(o,0x887269,x,6.8,z,1.1,.36,1.1);}
   box(o,c,0,7.1,0,10,.6,6.25);mesh(o,Q,i===7?0x8e553c:0x4f7d76,0,8.7,0,6.3,2.9,4.0,.785);
   ring(o,a,0,4.6,2.7,1.58);
   for(let j=0;j<8;j++){let th=j*.785;let m=mesh(o,SP,a,Math.cos(th)*7,.72,Math.sin(th)*7,.34,.42,.34,0,.65);anim.push({m,k:'spin'});}
 }else if(i===4){
   for(const x of [-4.4,4.4]){box(o,c,x,4,0,3.3,8,5.7);column(o,0x513d46,x,9.6,-1,1.28,4.2);slab(o,0x836252,x,12.0,-1,1.46,.45,1.46);}
   box(o,0x86645e,0,6.65,0,7.7,2.4,5.1);ring(o,a,0,3.25,2.65,2.35);
   for(let j=0;j<7;j++){const q=mesh(o,B,a,-3+j,1.19,2.81,.38,.77,.11,0,.95);anim.push({m:q,k:'pulse'});}
 }else if(i===5){
   for(let j=0;j<15;j++){const th=j*2.4,rd=2+j%4*1.5;const m=mesh(o,SP,j%2?a:0x665ad6,Math.cos(th)*rd,3.5+j%6,Math.sin(th)*rd, .7+j%3*.35, 2.1+j%5, .82+j%2*.45,th,.32);m.rotation.z=.16;}
   ring(o,a,0,4.3,4.7,3.0);const prism=mesh(o,SP,a,0,13.4,0,2.2,3.8,1.9,0,.8);anim.push({m:prism,k:'spin'});
 }else if(i===6){
   column(o,c,0,7.8,0,2.5,15.6);slab(o,0x3e514c,0,13.1,0,3.25,.55,3.25);slab(o,c,0,15.65,0,3.1,.45,3.1);
   for(let j=0;j<8;j++){const a=j*.785;column(o,0xd4bd9c,Math.cos(a)*2.34,14.35,Math.sin(a)*2.34,.18,2.8);}
   mesh(o,Q,0x654f53,0,17.0,0,3.16,2.75,3.16);mesh(o,SP,0xffebbe,0,14.32,0,.92,1.1,.92,0,1.3);
   const ray=mesh(o,new T.ConeGeometry(4,54,24,1,true),a,0,14.35,0,1,1,1,0);
   ray.material=new T.MeshBasicMaterial({color:a,transparent:true,opacity:.23,side:T.DoubleSide,depthWrite:false});ray.rotation.x=Math.PI/2;ray.position.z=-26;anim.push({m:ray,k:'ray'});
 }else if(i===8){
   for(const x of [-4.9,4.9]) {for(let q=0;q<7;q++)box(o,c,x,1+q*1.02,0,2.46-q*.10,.96,4.5-q*.09);slab(o,0x9f674f,x,8.14,0,2.4,.51,2.2);}
   for(let j=0;j<=12;j++){const th=j*Math.PI/12;const m=box(o,c,Math.cos(th)*4.94,7.2+Math.sin(th)*4.85,0,1.72,1.42,3.09);m.rotation.z=th-Math.PI/2;}
   box(o,0xc59965,0,2.62,-1.3,8.4,5.25,.4);ring(o,0xf7dd9c,0,4.4,2.0,1.74);
 }
 return anim;
}
const palettes={
 stalk:[0xa88b46,0xc2a44e,0xd8b957,0x7d7843],pine:[0x203e3a,0x315848,0x38664a,0x58845a],ice:[0x9ab5c4,0xe0e8db,0x6f96b9,0xb5d8ed],
 mangrove:[0x38664b,0x2c5050,0x377d62,0x85a578],basalt:[0x382d39,0x4f3a45,0x523648,0x2e273d],crystal:[0x7765c4,0x6455b5,0xa77ef0,0x79d8d0],
 coast:[0x3b6463,0x63897f,0x788979,0x8a9b85],amber:[0xb34133,0xdb6034,0xe9a959,0xfbc064],dune:[0x9c795c,0xd1a873,0xe5bc82,0x756d54],astral:[0x6c63ae,0xa78adc,0x8674ac,0x7174ab]
};
function batch(g,geo,seq,glow=0){
 const m=new T.InstancedMesh(geo,new T.MeshStandardMaterial({color:0xffffff,flatShading:true,roughness:.92,emissive:0x684f81,emissiveIntensity:glow}),seq.length);
 const q=new T.Object3D();
 for(let i=0;i<seq.length;i++){const [x,y,z,w,h,d,a,c,tilt=0]=seq[i];q.position.set(x,y,z);q.scale.set(w,h,d);q.rotation.set(0,a,tilt);q.updateMatrix();m.setMatrixAt(i,q.matrix);m.setColorAt(i,new T.Color(c));}g.add(m);return m;
}
export function flora(g,i,x0,z0,l){
 const rand=rng(i*971+901), r=R[i], palette=palettes[r.grove], rocks=[], cones=[], trunks=[],balls=[],grass=[], count=l===0?175:145;
 for(let k=0;k<count;k++){
   const x=x0+(rand()-.5)*(l===0?142:114),z=z0+(rand()-.5)*(l===0?138:110);
   if(l===0&&zone(x,z)!==i||dist(x,z,x0,z0)<16||l===2&&dist(x,z,0,0)>52)continue;
   if(l===0&&(Math.abs(x-x0)<2.4||Math.abs(z-z0)<3.0))continue;
   const y=ground(x,z,l),a=rand()*6.28,c=palette[k%4],t=.55+rand()*1.25;
   if([1,7].includes(i)||(i===3&&k%3===0)||(i===6&&k%4===0)){
      const h=(i===1?8.5:i===7?5.5:3.3)*t;
      trunks.push([x,y+h*.41,z,t*.245,h*.83,t*.245,a,0x5c473c]);
      if(i===1||i===6)for(let p=0;p<3;p++)cones.push([x,y+h*(.57+p*.23),z,t*(2.4-p*.40),h*.47,t*(2.4-p*.4),a,c]);
      else for(let p=0;p<4;p++)balls.push([x+Math.cos(a+p*1.57)*t,y+h*.80+p*.18,z+Math.sin(a+p*1.57)*t,2.05*t,1.5*t,1.75*t,a,palette[(k+p)%4]]);
   }else if([2,4,5,9].includes(i)){
      const h=(i===5?4.0:i===4?3.3:2.0)*t;rocks.push([x,y+h*.48,z,t,h,t,a,c,.09*(k%3-1)]);
      if(k%4===0)cones.push([x+.83,y+h*.37,z+.33,t*.53,h*1.1,t*.53,a,r.accent,.21]);
   }else if(i===8&&k%7===0){
      trunks.push([x,y+1.1*t,z,.34*t,2.2*t,.34*t,a,0x538066]);balls.push([x+.45*t,y+1.2*t,z,.61*t,.22*t,.35*t,a,0x60866f]);
   }else{const f=i===0?.4:.68;grass.push([x,y+f*t*.43,z,(i===8?.55:.29)*t,f*t,(i===8?.55:.35)*t,a,c,.25]);if(k%6===0)rocks.push([x,y+.25,z,1.2*t,.55*t,.77*t,a,c]);}
 }
 if(l===0&&[0,1,3,6,7,8].includes(i)){
   const fine=[], blossoms=[];
   for(let j=0;j<(i===0?2200:980);j++){
     const X=x0+(rand()-.5)*129,Z=z0+(rand()-.5)*121,d=dist(X,Z,x0,z0);
     if(d<8.6||Math.abs(X-x0)<2.1||Math.abs(Z-z0)<2.1||zone(X,Z,0)!==i)continue;
     let Y=ground(X,Z), dim=.21+rand()*.64,ang=rand()*6.28,c=palette[j%4];
     fine.push([X,Y+dim*.34,Z,.035+rand()*.07,dim,.037+rand()*.06,ang,c,.30+(rand()-.5)*.5]);
     if(j%11===0)blossoms.push([X,Y+dim*.57,Z,.105,.09,.104,ang,i===3?0x78ecb7:i===7?0xef9e50:0xedd9a4]);
   }
   batch(g,Q,fine);batch(g,S,blossoms,i===3?.24:0);
 }
 if(i===0){
   for(const [cx,cz] of [[-21,-13],[27,18],[21,-30]])for(let row=0;row<6;row++){
     const x=cx+row*1.80;
     for(let seg=0;seg<6;seg++){const z=cz+seg*2.7;box(g,seg%2?0x8d7950:0x83704b,x,ground(x,z)+.006,z,1.1,.10,2.75,0);}
   }
 }
 if(i===2||i===5||i===9){
   for(let k=0;k<13;k++){
     let th=k*2.399,j=(i===2?27:24)+(k%4)*5;
     const X=x0+Math.cos(th)*j,Z=z0+Math.sin(th)*j;
     if(i===9&&dist(X,Z,0,0)>33)continue;
     const Y=ground(X,Z,l),s=1.8+rand()*3.3;
     rock(g,palette[k%4],X,Y+s*.8,Z,s,s*1.8,s*.64,th);
   }
 }
 for(const [geom,list] of [[C,trunks],[S,rocks],[Q,cones],[SP,balls],[Q,grass]])if(list.length)batch(g,geom,list,i===5?.15:0);
}
export function landscape(g,l){
 if(l===0){
   const n=141,geo=new T.PlaneGeometry(500,495,n,n);geo.rotateX(-Math.PI/2);const p=geo.attributes.position,cols=[];
   for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),h=ground(x,z);p.setY(i,h);
     const a=R[zone(x,z)];const co=new T.Color(a.soil);const spots=.95+.09*Math.sin(x*.31)*Math.cos(z*.42)+.05*Math.sin((x+z)*1.8);
     const d=Math.min(...SURFACE.map(j=>{const q=R[j];return Math.min(Math.abs(x-q.x),Math.abs(z-q.z));}));
     co.multiplyScalar(spots+(d<1.8?.18:0));cols.push(co.r,co.g,co.b);}
   geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.computeVertexNormals();g.add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.94,flatShading:true})));
   const rand=rng(1441);for(let j=0;j<24;j++){let a=j*.2618,rad=260+rand()*28;const y=rand()*21;rock(g,j%3===0?0x6f7880:0x586d77,Math.cos(a)*rad,y-1,Math.sin(a)*rad,19+rand()*21,24+rand()*45,18+rand()*22,a);}
 }else if(l===1){
   const geo=new T.PlaneGeometry(135,135,48,48);geo.rotateX(-Math.PI/2);const p=geo.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,ground(p.getX(i),p.getZ(i),l));geo.computeVertexNormals();g.add(new T.Mesh(geo,mat(0x383455)));
   const rand=rng(740);for(let j=0;j<38;j++){let a=j*.165,d=63+rand()*10;rock(g,0x29233d,Math.cos(a)*d,7,Math.sin(a)*d,7+rand()*3,31+rand()*13,10,a);rock(g,0x363052,Math.cos(a)*d*.78,26+rand()*4,Math.sin(a)*d*.78,17,7,15,a);}
 }else if(l===2){
   for(const [x,z,w] of [[0,0,34],[48,0,18],[-43,0,18],[0,54,15],[0,-50,11],[46,-44,11]]){slab(g,0x625383,x,-.55,z,w,1,w*.88);const m=mesh(g,Q,0x36304f,x,-8,z,w*.95,16,w*.85);m.rotation.x=Math.PI;}
   for(const [x,z,w,d] of [[35,0,25,4],[-33,0,25,4],[0,38,4,31],[0,-36,4,20]])box(g,0x9f8db5,x,-.08,z,w,.52,d);
   const rand=rng(1131);for(let j=0;j<65;j++){const a=rand()*6.28,b=rand()*6.28,rad=92+rand()*68;mesh(g,S,j%4===0?0xffcfab:0xa9a0ff,Math.cos(a)*rad,Math.sin(b)*70,Math.sin(a)*rad,.24+rand()*.71,.29,.31,0,.9);}
 }else{
   box(g,0x67616c,0,-.25,0,37,.5,45);
   for(const [x,z,w,d] of [[-18,0,1,44],[18,0,1,44],[0,-22,36,1],[0,22,36,1]]){box(g,0x464254,x,2.7,z,w,5.4,d);}
   box(g,0x38364b,0,6,0,37,1,45);
   for(const x of [-15,15])for(let z=-18;z<=18;z+=6){column(g,0x7e7182,x,2.6,z,.41,5.3);mesh(g,SP,R[D[l-3][0]].accent,x+(x>0?-.48:.48),2,z,.32,.54,.32,0,.7);}
   for(let j=0;j<7;j++)box(g,0x846d87,0,.01,-18+j*6,5,.08,1.7);
 }
}
export function village(g,i,x,z,collision){
 const c=R[i].form==='light'?0x9f9a82:i===8?0xcc9d69:0xc8ab77;
 for(const [dx,dz,a] of [[-11,4,.12],[11,7,-.35],[-14,-6,1.25],[12,-7,-.36],[0,-13,Math.PI]]){
   const y=ground(x+dx,z+dz);lodge(g,x+dx,y,z+dz,c,i===6?0x587687:0x825850,a);collision.push([x+dx,z+dz,3.1]);
 }
 for(const side of [-1,1])for(let k=0;k<4;k++){const xx=x+side*5,zz=z+k*3.6-7;const h=ground(xx,zz);column(g,0x6a554a,xx,h+1.25,zz,.12,2.5);mesh(g,SP,0xffcf94,xx,h+2.3,zz,.22,.34,.22,0,1.1);}
}

export function landmarksDetail(g,i,x,z,l){
 const G=ground(x,z,l), accent=R[i].accent;const rand=rng(5471+i);
 if(i===0){
   for(const [a,b] of [[-21,8],[-21,11],[-21,14],[19,-14],[19,-18],[19,-22]]){
     const X=x+a,Z=z+b,Y=ground(X,Z);column(g,0x6d5238,X,Y+.55,Z,.12,1.1);
     cutbeam(g,0x8c7250,[X,Y+.76,Z],[X,ground(X,Z+3)+.76,Z+3],.12);
   }
   const p=new T.Group();p.name='vale-orchard';p.userData.persistent=7;g.add(p);
   for(let j=0;j<8;j++){const X=x-12+j*2.9,Z=z+12+Math.sin(j)*1.1,Y=ground(X,Z);
     column(p,0x5f4533,X,Y+.72,Z,.21,1.5);mesh(p,SP,0xc38b4a,X,Y+2.0,Z,.98,1.1,1.1);}
 }else if(i===2){
   for(let j=0;j<8;j++){
     const m=mesh(g,SP,j%2?0xc4e9e6:0x8093bc,x+23+j*.74,ground(x+23,z-26)+3.1+j*.29,z-26+Math.sin(j)*2,.65,3.6+j*.43,.75,j*.23,.15);
     m.rotation.z=-.16;
   }
 }else if(i===3){
   const ruin=new T.Group();ruin.name='exposed-mire-stair';ruin.userData.persistent=3;g.add(ruin);
   const X=x+23,Z=z+3;
   for(let j=0;j<7;j++)box(ruin,0x728c7d,X,ground(X,Z)+j*.045,Z-j*1.15,2.5,.23+j*.09,1.22);
   for(const q of [-1,1])column(ruin,0x607d66,X+q*1.7,ground(X,Z)+1.4,Z-7,.44,2.8);
   ring(ruin,accent,X,ground(X,Z)+2.2,Z-7,1.3);
 }else if(i===4){
   for(let j=0;j<7;j++){
     const X=x-18+j*5.4,Z=z-20+Math.cos(j)*2;column(g,0x52434d,X,ground(X,Z)+2.1,Z,.57,4.2);
     cutbeam(g,0x8c5f4d,[X,ground(X,Z)+3.7,Z],[X,ground(X,Z)+3.7,Z+6.2],.34);
   }
 }else if(i===5){
   for(let j=0;j<7;j++){let a=j*6.283/7;const X=x+Math.cos(a)*21,Z=z+Math.sin(a)*21;
     cutbeam(g,0x706092,[X,ground(X,Z),Z],[X*.75+Math.cos(a)*9,13,Z*.75+Math.sin(a)*9],.55);
   }
 }else if(i===6){
   const X=x-19,Z=z+19,Y=ground(X,Z);
   const hull=new T.Group();hull.rotation.y=.7;hull.rotation.z=.16;hull.position.set(X,Y,Z);g.add(hull);
   for(let j=0;j<9;j++){
     const w=2.6*Math.sin(Math.PI*(j+1)/10);box(hull,0x5a463b,0,.29,j-4,w,.36,1.1);
     for(const q of [-1,1]){let m=box(hull,0x8a6647,q*w*.43,.67,j-4,.14,.84,.99);m.rotation.z=q*.34;}
   }
   cutbeam(hull,0x6d4631,[0,.2,0],[1.58,4.4,-.54],.17);cutbeam(hull,0xa48c71,[1.64,3.95,-.54],[-.51,3.03,-.43],.08);
 }else if(i===7){
   for(let j=0;j<17;j++){
     const a=j*.37,q=12+Math.sin(j)*2,X=x+Math.cos(a)*q,Z=z+Math.sin(a)*q,Y=ground(X,Z);
     const m=mesh(g,SP,0xca9269,X,Y+.39,Z,.40,.63,.38,a);m.rotation.z=rand()*.32;
   }
 }else if(i===8){
   for(let j=0;j<9;j++){let X=x-11+j*2.5,Z=z-11-j*.82;column(g,0xb88563,X,ground(X,Z)+.88,Z,.36,1.8);}
 }else if(i===9){
   for(const [X,Z] of [[-43,0],[48,0],[0,54],[0,-50],[46,-44]]){
     const m=ring(g,0xbfa6e7,X,6+rand()*3,Z,3.7+rand());m.rotation.x=.3+rand();
   }
 }
}
