(function(){let e=`
vec3 curve(vec3 x){ vec3 a=x*x, b=a*a; return 15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232; }
vec3 film(vec3 c){
  c = mat3(.842479062,.0423282422,.0423756549,.0784336,.878468636,.0784336,.0792237451,.0791661274,.879142974)*max(c,1e-6);
  c = curve(clamp((log2(c)+12.47393)/16.5,0.,1.));
  float l = dot(c,vec3(.2126,.7152,.0722));
  c = pow(max(c,0.),vec3(1.18)); l = pow(l,1.18);
  c = l+1.30*(c-l);
  return mat3(1.196879005,-.0528968518,-.0529716355,-.0980208811,1.15190313,-.0980434501,-.0990297441,-.0989611768,1.151073673)*c;
}`,t=`
uniform vec3 uTop,uMid,uEdge;
vec3 grad(float h){ h=clamp(h,0.,1.); vec3 a=mix(uEdge,uMid,smoothstep(0.,.30,h)); return mix(a,uTop,smoothstep(.16,.95,h)); }`,n=`
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }`,r=`
uniform sampler2DShadow uShadow; uniform float uTexel;
float grain(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
float shade(vec4 s0){
  vec3 p=s0.xyz*.5+.5; if(p.x<0.||p.y<0.||p.x>1.||p.y>1.||p.z>1.) return 1.;
  float s=0., r=grain(gl_FragCoord.xy)*6.283; mat2 m=mat2(cos(r),sin(r),-sin(r),cos(r));
  const vec2 k[6]=vec2[6](vec2(.0,.35),vec2(.62,.1),vec2(-.5,.45),vec2(-.35,-.62),vec2(.4,-.6),vec2(-.85,-.1));
  for(int i=0;i<6;i++) s+=texture(uShadow,vec3(p.xy+m*k[i]*uTexel*1.9,p.z-.0005));
  return s/6.;
}`,i={part:[`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in float aKind; layout(location=3) in vec2 aUv; layout(location=4) in float aMove;
uniform mat4 uVP,uLight,uMove[8]; uniform vec3 uOrg; uniform float uUnit;
out vec3 vL,vW,vN; out vec2 vUv; out vec4 vS; flat out int vK;
void main(){ vL=aPos*uUnit; vN=aNrm; vec3 p=vL; if(aMove>.5){ mat4 m=uMove[int(aMove-.5)]; p=(m*vec4(p,1.)).xyz; vN=mat3(m)*aNrm; }   // a piece that moves takes its light along
  vW=p+uOrg; vUv=aUv; vK=int(aKind+.5); vS=uLight*vec4(vW+vN*.012,1.); gl_Position=uVP*vec4(vW,1.); }`,`#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vL,vW,vN; in vec2 vUv; in vec4 vS; flat in int vK;
uniform sampler2D uDay,uEve,uLabel,uLive;
uniform vec3 uAmb,uDir,uDirCol,uEye,uPaint,uInk; uniform vec4 uRect;
uniform float uLamp,uDayScale,uEveScale,uExposure,uTime,uSign,uNight,uHasLive,uHover,uRoom,uHasLabel,uSize;
out vec4 o;
${e}${t}${r}
vec3 toLin(vec3 c){ return pow(c,vec3(2.2)); }
void main(){
  vec3 n=normalize(vN), v=normalize(uEye-vW);
  vec3 day=texture(uDay,vUv).rgb*uDayScale, eve=texture(uEve,vUv).rgb*uEveScale;
  float ndl=max(dot(n,uDir),0.), sh=ndl>0.?shade(vS):0.;
  vec3 amb=uAmb*(.86+.28*n.y);
  float inside=uRoom*smoothstep(-.30,-.45,vL.z);
  vec3 c=day*(amb*3.1*(1.-.35*inside)+uDirCol*ndl*sh*2.1)+eve*uLamp;
  // the name, painted on the front of the balcony
  if(uHasLabel>.5 && vL.z>1.0 && vL.y>.09 && vL.y<.845 && vL.x>.14 && vL.x<3.46 && n.z>.2){
    float a=texture(uLabel,vec2((vL.x-.14)/3.32,(vL.y-.075)/.785)).r;
    vec3 light=min(c/max(uPaint,vec3(.012)),vec3(4.)), even=uAmb*1.12+uDirCol*max(uDir.z,0.)*shade(vS)*.84;
    c=mix(c,mix(light,even,.62)*uInk+uInk*uSign*(.10+.16*uHover),a);
  }
  if(vK==2||vK==3){ vec3 r=reflect(-v,n); float f=(vK==3?.35:.05)+.6*pow(1.-max(dot(n,v),0.),5.);
    c+=toLin(grad(r.y*.9+.1))*f*(.30+uAmb.g*.8)*(1.-inside); c+=uDirCol*sh*pow(max(dot(r,uDir),0.),60.)*(vK==3?1.2:.5); }
  if(vK==7){ vec3 h=normalize(v+uDir); float q=dot(normalize(vec3(vL.xy/uSize-uRect.xy,.001)),h.xyz)*7.+dot(n,h)*5.;
    c=c*.5+(.5+.5*cos(6.283*(q+vec3(0.,.33,.67))))*(.10+.5*uAmb.g+uLamp*.25); }
  if(vK==5||vK==8){ vec2 q=(vL.xy/uSize-uRect.xy)/max(uRect.zw,vec2(1e-3));
    if(uHasLive>.5){ vec3 t=toLin(texture(uLive,vec2(q.x,q.y)).rgb); c=c*.05+t*(vK==5?1.9*max(uLamp,.12):1.7*max(uLamp,.55)); }
    else { float f=.95+.05*sin(uTime*7.+sin(uTime*3.1)*2.)*sin(uTime*1.7); c=day*amb*.6+eve*max(uLamp,.42)*f; } }
  o=vec4(film(c*uExposure),1.);
}`],depth:[`#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=4) in float aMove; uniform mat4 uLight,uMove[8]; uniform vec3 uOrg,uSize;
void main(){ vec3 p=aPos*uSize; if(aMove>.5) p=(uMove[int(aMove-.5)]*vec4(p,1.)).xyz; gl_Position=uLight*vec4(p+uOrg,1.); }`,`#version 300 es
precision mediump float; void main(){}`],ground:[`#version 300 es
precision highp float; layout(location=0) in vec2 aP; uniform mat4 uVP,uLight; out vec3 vW; out vec4 vS;
void main(){ vW=vec3(mix(-220.,220.,aP.x),0.,mix(24.,-150.,aP.y)); vS=uLight*vec4(vW+vec3(0.,.01,0.),1.); gl_Position=uVP*vec4(vW,1.); }`,`#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vW; in vec4 vS; out vec4 o;
uniform vec3 uAmb,uDir,uDirCol,uEye; uniform float uExposure,uNight,uSnow,uPath,uTime,uCut,uStand; uniform vec2 uHouse; uniform vec4 uGL[4]; uniform vec3 uGC[4];
uniform vec4 uYear;      // set by yard.js: spring mud, snowdrops, petals, fallen leaves (0 to 1)
${e}${t}${n}${r}
// random numbers that stay random far away from zero
float dice(vec2 i){ uvec2 q=uvec2(ivec2(i))*uvec2(1597334673u,3812015801u); return float((q.x^q.y)*1597334673u)/4294967295.; }
float grains(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(dice(i),dice(i+vec2(1,0)),f.x),mix(dice(i+vec2(0,1)),dice(i+vec2(1,1)),f.x),f.y); }
// a row of blades: broad and dark at the foot, light at the tip, which hides what is behind it
float blades(vec2 p,float n,float lean,float w){ vec2 q=vec2(p.x*n+p.y*lean,p.y*8.); float i=floor(q.x); q.y+=dice(vec2(i,lean))*9.; float y=fract(q.y),k=dice(vec2(i+lean,floor(q.y))); return smoothstep(-.5*w,.22+.5*w,.10+.42*y-abs(fract(q.x)-.5))*(.30+.70*k)*(1.25-.75*y)*smoothstep(1.,.62,y); }
// the lawn. px: metres in one dot of the screen. No stroke is thinner than three dots: twice as far away they are twice as large, so nothing flickers. bend: a little disorder
float lawn(vec2 p,float px,float bend){ float l=log2(max(px*290.,1.)), k=fract(l), s=exp2(-floor(l)), w=min(px*90.*s,.6); vec2 q=p*s+vec2(bend*.030,0.); return max(blades(q,90.,-11.,w)*(1.-k),max(blades(q*.5+.37,90.,7.,w*.5),blades(q*.25+.71,90.,-9.,w*.25)*k)); }
// where water stands in March: middle and half axes, in metres
const vec4 HOLLOW[5]=vec4[5](vec4(-1.9,3.2,.95,.52),vec4(2.4,4.4,.90,.55),vec4(-6.4,1.5,1.2,.48),vec4(9.6,4.0,1.0,.60),vec4(-5.2,5.6,1.3,.70));
// how far a spot is from the middle of the nearest one: 1 is the edge of the water
float hollow(vec2 p){ float q=9.; for(int i=0;i<5;i++) q=min(q,length((p-HOLLOW[i].xy)/HOLLOW[i].zw)); return q; }
// how far out a spot is on a leaf or on a petal with its notch: 1 is the edge, x runs from the foot to the tip
float edge(vec2 g,bool leaf){ return leaf?length(vec2(g.x,g.y/(.55-.25*g.x))):length(vec2(g.x,g.y/(.80+.22*g.x)))+.30*smoothstep(.34,.0,abs(g.y))*step(0.,g.x); }
void main(){
  vec2 p=vW.xz; float d=length(vW-uEye), fine=smoothstep(40.,12.,d), dot_=fwidth(vW.x);      // dot_: metres in one dot of the screen
  float mid=fbm(p*1.1+3.), small=noise(p*9.)*fine, near=smoothstep(9.,3.,d);
  // a path that everybody walks, from the door to the notice board
  float curve=.35*sin(p.y*.55), way=abs(p.x-uPath-curve)+1.1*smoothstep(10.6,12.,p.y), walk=smoothstep(1.05,.45,way+.25*(mid-.5))*step(-1.,p.y);
  vec3 a; float wet=0., shore=0.; vec2 one=vec2(fwidth(way),fwidth(p.y)); float px1=abs(dFdx(vW.x));
  if(uSnow>.5){
    float grit=near>0.?grains(p*38.)*.55+grains(p*97.)*.45:.5;
    vec3 snow=vec3(.80,.835,.88)*(.93+.10*mid+.05*small)*(1.+near*.085*(grit-.5)), trod=vec3(.50,.51,.53)*(.80+.35*mid)*(.92+.16*small);
    a=mix(snow,trod,walk*.62);
    if(fine>0. && p.y>-1.){
      // the shoes of a neighbour, and the paws of the cat
      vec2 q=vec2(p.x-uPath-curve,p.y); float i=floor(q.y/.62), sd=mod(i,2.)*2.-1.; vec2 e=vec2(q.x-sd*.13-.10*(hash(vec2(i,1.))-.5)-1.1,(fract(q.y/.62)-.5)*.62); a*=1.-.34*fine*smoothstep(1.15,.75,length(e/vec2(.055,.15)));
      // from the bench to the notice board, on a phone from the step of the shop
      vec2 to=uHouse.x>8.?vec2(-2.9,.052):vec2(2.95,-.004); q.x=p.x-to.x-to.y*p.y*p.y-.07*sin(p.y*2.1); i=floor(q.y/.17); sd=mod(i,2.)*2.-1.; e=vec2(q.x-sd*.05-.03*(hash(vec2(i,7.))-.5),(fract(q.y/.17)-.5)*.17); vec2 ax=normalize(vec2(2.*to.y*p.y,1.)); e=vec2(e.x*ax.y-e.y*ax.x,e.y*ax.y+e.x*ax.x); float toes=min(length(vec2(abs(e.x)-.011,e.y+.027)),length(vec2(abs(e.x)-.026,e.y+.013))); a*=1.-.42*fine*step(.6,p.y)*step(p.y,min(9.,uStand-.25))*max(smoothstep(1.2,.7,length(e/vec2(.024,.020))),smoothstep(.0125,.0065,toes));
    }
  } else {
    vec3 grass=mix(vec3(.078,.145,.030),vec3(.150,.215,.062),mid);
    grass=mix(grass,mix(vec3(.125,.105,.05),vec3(.15,.17,.07),smoothstep(.38,.60,mid)),uYear.x);
    grass*=mix(vec3(1.),vec3(1.12,.80,.86),uYear.w);      // in autumn it is duller and has a little yellow in it
    // slabs, for the path and in front of the house. The grass hangs over their edge and throws a little shadow there
    float in_=.76-way, front=min(min(p.x,uHouse.x-p.x),1.5-p.y), e=max(in_,front); if(e>-.02&&e<.2) e-=.13*grains(p*vec2(27.,15.))*fine; float slab=clamp(e/max(in_>front?one.x:one.y,.012)+.5,0.,1.)*step(-1.,p.y);
    vec2 tile=p*1.6, soft=vec2(dot_,one.y)*1.6+.002, joint=clamp((abs(fract(tile)-.5)-.472)/soft+.5,0.,1.)*min(vec2(1.),.056/soft); vec3 slabs=vec3(.34,.33,.31)*(.80+.2*mid+.17*dice(floor(tile)))*(1.-.45*max(joint.x,joint.y))*(1.-.42*smoothstep(.14,.0,e)*fine);
    if(slab<1.) grass*=mix(1.,.44+1.22*lawn(p,px1,small),smoothstep(75.,18.,d))*(.86+.28*small);
    // March: water stands in a few hollows, and the ground round it is dark
    if(uYear.x>0.){ float o=.8*(fbm(p*1.6+5.)-.5)+1.2*(1.-uYear.x), q=hollow(p)+o; if(q<1.2){ q+=.09*(grains(p*vec2(31.,9.))-.5)*fine; shore=smoothstep(1.02,.94,hollow(p-vec2(0.,.30))+o+.16*(grains(vec2(p.x*24.,3.))-.5)); wet=(1.-slab)*smoothstep(1.02,.98,q)*mix(.72,1.,smoothstep(1.,.86,q)); } grass*=mix(vec3(1.),vec3(.42,.36,.33),smoothstep(1.7,1.,q)); }
    // under the tree lies what it has dropped, and the wind brings some of it to the edge of the stones
    vec2 r=p-vec2(-5.,-4.2); float tree=exp(-dot(r,r)/18.), fall=uYear.z+uYear.w, many=uYear.z*(.03+.97*tree)+uYear.w*(.10+.90*tree+.35*exp(-pow((p.y-1.75)*3.,2.))*step(-.5,p.x)*step(p.x,uHouse.x+.5));
    if(uYear.w>uYear.z) grass=mix(grass,vec3(.36,.215,.035),smoothstep(.22,.95,many+.55*(mid-.5)+.45*(small-.5))*.72);
    else if(fall>.01){ float drift=noise(p*vec2(1.7,4.6)+11.); grass=mix(grass,vec3(.86,.72,.77),smoothstep(.62,1.32,many+.9*(drift-.5)+.5*(small-.5))*.80); }      // petals lie in drifts, and the grass shows between them
    if(fine>0.){
      vec2 q=p*mix(4.4,8.,step(.01,fall)), i=floor(q), f=fract(q); vec2 s=vec2(dice(i),dice(i+9.)); float k=dice(i+3.);
      if(fall>.01){
        // as large as it is where one looks closely, larger far away, and never over the edge of its own square
        bool leaf=uYear.w>uYear.z; float t=44.*k,C=cos(t),S=sin(t),L=leaf?.38:mix(.17,.080,near); vec2 room=.46-L*sqrt(mix(vec2(leaf?.40:.75),vec2(1.),vec2(C*C,S*S))); f-=.5+(s-.5)*2.*room; mat2 R=mat2(C,S,-S,C);
        vec2 g=R*f/L; float here=step(1.-many*1.1,k)*fine, e=here*smoothstep(1.,mix(.80,.90,near),edge(g,leaf)), under=near>0.?1.-.5*here*near*smoothstep(1.35,.75,edge(R*(f-vec2(.10,.17)*L)/L,leaf)):1., stone=step(k,.75+.25*tree);
        vec3 c=leaf?mix(vec3(.52,.32,.04),vec3(.34,.12,.03),s.x)*(.7+.6*s.y)*(1.+near*(.10*sign(g.y)-.35*smoothstep(.09,.0,abs(g.y)))):mix(vec3(.80,.52,.60),vec3(.84,.76,.78),smoothstep(-1.,.2,g.x));
        grass=mix(grass*under,c,e); slabs=mix(slabs*mix(1.,under,stone),c,e*.8*stone); }
      else {
        // a flower stands up. In front of every spot of the ground there is one row of them: where does the look go through that row, how far to the side and how high?
        float back=((i.y+.88)/4.4-p.y)/(uEye.z-p.y), off=dice(vec2(i.y,5.)); i.x=floor((p.x+(uEye.x-p.x)*back)*4.4+off); s=vec2(dice(i),dice(i+9.)); k=dice(i+3.);
        vec2 c=(i+vec2(.18+.64*s.x-off,.80+.16*s.y))/4.4; back=(c.y-p.y)/(uEye.z-p.y); vec2 v=vec2(p.x+(uEye.x-p.x)*back-c.x,uEye.y*back); float H=min((uYear.y>.01?.095:.060)*(.72+.5*dice(i+5.)),.160*uEye.y/(uEye.z-c.y)); v/=H; float px=min(.6,dot_/H);
        // both grow in groups, and neither in water nor on stones
        float on=uYear.y>.01?step(1.-.75*uYear.y*smoothstep(.50,.68,noise(i*.125+5.)),k):step(.985-.30*smoothstep(.48,.78,noise(i*.095+2.)),k)*(1.-uYear.x); on*=fine*(1.-wet)*(1.-smoothstep(.0,.3,slab))*step(uEye.y*c.y,uCut*(uEye.z-c.y));      // uCut: metres on the page from the foot of the house to the edge above the cellar. No flower stands so low that the edge would divide it
        if(uYear.y>.01){
          // two leaves, a stalk that bends over, and three petals that hang from it
          float leaf=max(smoothstep(.055+px,.02,abs(v.x+.05+.22*v.y*v.y)),smoothstep(.05+px,.02,abs(v.x-.03-.34*v.y*v.y))*step(v.y,.5))*step(0.,v.y)*step(v.y,.72), stalk=smoothstep(.035+px,.01,abs(length((v-vec2(.13,.80))*vec2(1.,.75))-.13))*step(.80,v.y)+smoothstep(.035+px,.01,abs(v.x))*step(0.,v.y)*step(v.y,.80);
          vec2 g=v-vec2(.26,.80); float t=clamp(-g.y/.40,0.,1.), w=.17*sin(3.1416*pow(t,1.35))+.10*px; grass=mix(grass,vec3(.050,.115,.038),on*max(leaf,min(stalk,1.))*(1.-.9*px));
          grass=mix(grass,vec3(.80,.83,.79)*(1.-.30*smoothstep(.05,.0,abs(abs(g.x)-.055*t*2.2))*(1.-px))*(.80+.20*t),on*smoothstep(px*.7,-px*.7,abs(g.x)-w)*step(g.y,0.)*step(-.40,g.y)); }
        else { vec2 g=v-vec2(0.,.62); float l=length(g); bool gold=noise(i*.07+31.)+.35*(s.x-.5)>.60; float ray=cos((gold?13.:9.)*atan(g.x,g.y)+(gold?7.*l:0.)), near2=smoothstep(.22,.05,px); grass=mix(grass,vec3(.13,.21,.06),on*smoothstep(.05+px,.02,abs(v.x))*step(0.,v.y)*step(v.y,.6)); grass=mix(grass,gold?mix(vec3(.60,.33,.015),vec3(.80,.55,.05),smoothstep(.06,.24,l))*(1.-.24*near2*(.5-.5*ray)*smoothstep(.08,.2,l)):l<.16?vec3(.72,.47,.03)*(1.15-l):vec3(.74,.74,.70)*(.86+.14*ray),on*smoothstep(.40+px,.33,l*(1.+near2*.17*(.5-.5*ray)))); }
      }
    }
    a=mix(grass,slabs,slab);
  }
  a*=1.+smoothstep(1.,8.,p.y)*mix(.30*uSnow,-.34-.16*uSnow,uNight);      // close to the visitor: bright snow by day, and room for the lamps at night
  // the house stands in the way of half the sky
  float w=max(p.y+1.05,0.), side=p.x<0.?-p.x:p.x>uHouse.x?p.x-uHouse.x:0.; float far=length(vec2(w,side));
  float open=1.-.5*(1.-far/sqrt(far*far+uHouse.y*uHouse.y))*smoothstep(-14.,-1.,p.y+(p.y>-1.?20.:0.)); open*=1.-.42*exp(-far*1.3)*step(-11.,p.y);
  float roll=1.+.16*uSnow*(fbm(p*.5+vec2(.25,0.))-fbm(p*.5))*4., lit=shade(vS);
  vec3 c=a*(uAmb*1.5*open+uDirCol*max(uDir.y,0.)*lit*roll);
  vec3 v=normalize(vW-uEye), r=reflect(v,normalize(vec3((small-.25)*.05,1.,(mid-.5)*.05))), lamps=vec3(0.);
  vec3 warm=vec3(0.);
  for(int i=0;i<4;i++){ vec3 l=vec3(uGL[i].x,uGL[i].z,uGL[i].y)-vW; float r2=dot(l,l); warm+=uGC[i]*uGL[i].w*max(l.y,0.)/(r2*sqrt(r2)+.4); if(wet>0.) lamps+=uGC[i]*uGL[i].w*pow(max(dot(r,l)/sqrt(r2),0.),60.)*.03; }
  c+=a*warm*mix(vec3(1.),vec3(.54,.60,.78),uNight*(1.-lit));
  // March: what stands behind a puddle is seen in it. Under the far bank that is the bank, then the wall of the house or the sky, and in the evening the light of the shop and of the door. The wind draws lines on it
  if(wet>0.){
    float wind=noise(p*vec2(1.7,23.)+uTime*vec2(.10,.42))*.6+noise(p*vec2(4.3,61.)-uTime*vec2(.16,.70))*.4, line=smoothstep(.40,.80,wind), x=vW.x-r.x*vW.z/min(r.z,-.01), wall=smoothstep(-.4,.4,x)*smoothstep(.4,-.4,x-uHouse.x), shop=smoothstep(-.4,.8,x)*smoothstep(4.1,2.9,x), pane=shop+.9*smoothstep(1.5,.4,abs(x-uPath));
    vec3 sky=pow(grad(r.y*.9+.04+.16*wind),vec3(2.2))*(.40+uAmb.g*.8), house=mix(vec3(.27,.28,.28),vec3(.09,.19,.18),shop*.7)*(uAmb*1.1+uDirCol*max(uDir.z,0.)*.8)*(1.-.62*uNight);
    house=mix(house,sky,line*.55*(1.-uNight))+pane*uNight*vec3(.25,.165,.06)*(.10+.80*line*line);
    float f=.16+.80*pow(1.-max(-v.y,0.),3.); c=mix(c,mix(c*.7+sky*.10,c*.25+(mix(sky,house,wall)+lamps)*f,shore),wet); }
  if(uSnow>.5){ vec2 q=p*90.*exp2(floor(log2(max(9./d,1.))+.5)); c+=step(.9965,dice(floor(q)))*smoothstep(.55,.15,length(fract(q)-.5))*fine*uDirCol*.8*lit; }
  vec3 g=film(c*uExposure), haze=mix(uEdge,uMid,.35); g=mix(g,haze*mix(.96,.62,uNight),1.-exp(-max(d-25.,0.)/mix(190.,120.,uNight)));
  o=vec4(g+(hash(gl_FragCoord.xy)-.5)/255.,1.);
}`],soft:[`#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=3) in vec2 aUv; uniform mat4 uVP; uniform vec3 uOrg; uniform float uUnit; uniform vec4 uBox; out vec2 vUv,vP;
void main(){ vUv=aUv; vP=(aPos.xz*uUnit-uBox.xy)/(uBox.zw-uBox.xy); vec4 q=uVP*vec4(aPos*uUnit+uOrg+vec3(0.,.012,0.),1.); gl_Position=q; }`,`#version 300 es
precision highp float; in vec2 vUv,vP; uniform sampler2D uDay; uniform float uDayScale; out vec4 o;
void main(){ vec2 e=smoothstep(0.,.16,min(vP,1.-vP)); float k=mix(1.,clamp(texture(uDay,vUv).g*uDayScale/.74,0.,1.),e.x*e.y); o=vec4(vec3(pow(k,.75)),1.); }`],pane:[`#version 300 es
precision highp float; layout(location=0) in vec2 aP; uniform mat4 uVP; uniform vec3 uOrg; uniform vec4 uPane; out vec3 vW; out vec2 vQ;
void main(){ vQ=aP; vW=uOrg+vec3(mix(uPane.x,uPane.z,aP.x),mix(uPane.y,uPane.w,aP.y),-.162); gl_Position=uVP*vec4(vW,1.); }`,`#version 300 es
precision highp float; in vec3 vW; in vec2 vQ; uniform vec3 uEye,uDir,uDirCol; uniform float uLamp,uNight,uSeed; out vec4 o;
${t}
void main(){
  vec3 v=normalize(uEye-vW); vec3 n=normalize(vec3(sin(vQ.x*3.+uSeed)*.012,sin(vQ.y*2.+uSeed*1.7)*.02,1.)), r=reflect(-v,n);
  float f=.10+.75*pow(1.-max(v.z,0.),4.);
  float h=r.y*1.1+.16+.05*sin(vQ.x*4.+uSeed*3.);
  float far=smoothstep(.13,.15,h+.03*sin(floor(vQ.x*7.+uSeed*5.)*2.4));
  vec3 s=mix(uEdge*.38,grad(h),far);
  float c=max(dot(r,uDir),0.), g=pow(c,4200.)+.17*pow(c,380.);      // a small bright sun with a soft edge
  float a=f*mix(1.25,.75,uNight)*mix(1.,.45,uLamp);
  o=vec4(s*a+pow(uDirCol,vec3(.45))*g*.9,clamp(a+g*.6,0.,1.));
}`],halo:[`#version 300 es
precision highp float; layout(location=0) in vec2 aP; uniform mat4 uVP; uniform vec4 uAt; out vec2 vQ;
void main(){ vQ=aP*2.-1.; gl_Position=uVP*vec4(uAt.xyz+vec3(vQ*uAt.w,0.),1.); }`,`#version 300 es
precision highp float; in vec2 vQ; uniform vec3 uCol; uniform float uLamp; out vec4 o;
void main(){ float d=dot(vQ,vQ); float a=exp(-d*5.)*.55+exp(-d*38.)*.5; a*=smoothstep(1.,.5,d); o=vec4(uCol*a*uLamp,0.); }`],sky:[`#version 300 es
precision highp float; layout(location=0) in vec2 aP; out vec2 vP; void main(){ vP=aP; gl_Position=vec4(aP*2.-1.,.99999,1.); }`,`#version 300 es
precision highp float; in vec2 vP; out vec4 o;
uniform vec4 uView;      // left, bottom, width, height of the picture in metres on the plane of the balconies
uniform vec3 uEye,uGlow,uDirCol,uAmb,uWood;      // uWood: how bare, how yellow and how freshly green the forest is
uniform vec4 uMoonPos; uniform float uMoonAge,uTime,uNight,uCloud,uAspect,uSide,uSnow,uPix,uDaylight;
${t}${n}
// a row of houses: returns 1 inside one, roof is how far below its roof we are
float row(vec2 p,float seed,float w,float lo,float hi,out float roof){
  float i=floor(p.x/w), f=fract(p.x/w), h=lo+(hi-lo)*pow(hash(vec2(i,seed)),1.5); h=floor(h/2.9)*2.9+1.2;
  float in_=step(.08,f)*step(f,.72+.2*hash(vec2(i,seed+4.))); roof=h-p.y; return step(p.y,h)*in_; }
void main(){
  vec3 at=vec3(uView.x+uView.z*vP.x,uView.y+uView.w*vP.y,0.), d=normalize(at-uEye); float up=d.y/max(-d.z,.05), asp=uAspect;
  float h=clamp(up*.95+.02,0.,1.); vec3 c=grad(h);
  c+=uGlow*exp(-max(up,0.)*3.6)*smoothstep(-1.5,1.3,d.x/max(-d.z,.1)*uSide);
  vec2 g=vec2(d.x,d.y)/max(-d.z,.1)*46.+9.; float px=46.*uPix/uEye.z;   // measured outside: compilers move fwidth to where it breaks
  if(uNight>.01){ vec2 id=floor(g),f=fract(g)-.5; float k=hash(id);
    if(k>.84){ vec2 off=(vec2(hash(id+3.1),hash(id+7.7))-.5)*.7; float b=pow(hash(id+1.9),6.);
      float tw=.80+.20*sin(uTime*(.6+k*2.)+k*40.); float e=1.-smoothstep(0.,max(.045+.07*b,px*1.15),length(f-off));
      c+=mix(vec3(.75,.85,1.),vec3(1.,.86,.7),hash(id+5.5))*e*(.35+1.2*b)*tw*uNight*smoothstep(.02,.3,h); } }
  vec2 m=vec2((vP.x-uMoonPos.x)*asp,vP.y-uMoonPos.y); float R=uMoonPos.z, md=length(m)/R;   // the moon, as full as it is tonight
  if(uMoonPos.w>.01){ c+=vec3(.50,.60,.95)*exp(-length(m)*8.)*.20*uMoonPos.w*(.3+.7*(.5-.5*cos(uMoonAge)));
    if(md<1.05){ vec3 mn=vec3(m/R,sqrt(max(0.,1.-md*md))), l=vec3(sin(uMoonAge),0.,-cos(uMoonAge));
      float lit=smoothstep(-.06,.14,dot(mn,l)), sea=fbm(m/R*2.3+7.)*.55+fbm(m/R*6.)*.2; vec3 mc=mix(vec3(1.,.98,.93),vec3(.70,.72,.78),smoothstep(.30,.52,sea));
      c=mix(c,mix(c*1.05+vec3(.015,.02,.035),mc,lit),smoothstep(1.02,.97,md)*uMoonPos.w); } }
  if(up>.0){ vec2 cp=vec2(d.x/max(-d.z,.1),-1.)*(1.1/(up+.22)); cp.x+=uTime*.006; float n=fbm(cp*vec2(1.0,1.5)+3.); float cl=smoothstep(.70-uCloud*.36,1.0-uCloud*.20,n+.10*(1.-up));
    float lit=clamp(fbm(cp*vec2(1.0,1.5)+vec2(3.06,3.07))-n+.5,0.,1.);
    vec3 hi=mix(mix(uMid*1.12+uGlow*.35,mix(vec3(1.),uEdge,.25)+uGlow*.5,uDaylight),uMid*1.35+.02,uNight), lo=mix(uMid*.86+uEdge*.12,uTop*1.5,uNight);
    c=mix(c,mix(lo,hi,lit),cl*mix(.72,.40,uNight)*smoothstep(0.,.10,up)); }
  // the town and the forest: every row is as far away as it says
  for(int k=0;k<5;k++){
    float D=k==0?3400.:k==1?1500.:k==2?760.:k==3?330.:150.; vec3 p=uEye+d*(D/max(-d.z,.02)); float y=p.y,on=0.,roof=9.,hz=k==0?.80:k==1?.66:k==2?.50:k==3?.30:.12; vec3 b;
    vec3 haze=mix(uEdge,uMid,.35), lightOn=uAmb*1.05+uDirCol*.16;
    if(k<2){ float r=(k==0?95.:46.)*(.55+fbm(vec2(p.x*(k==0?.0011:.0019)+4.+float(k)*9.,1.))); on=step(y,r); roof=r-y; float t=fbm(vec2(p.x*.02,y*.05)); b=mix(mix(mix(vec3(.13,.17,.14),vec3(.27,.19,.10),uWood.y*.8),vec3(.165,.148,.132),uWood.x*.85),vec3(.50,.55,.62),uSnow*(.25+.55*t)); }
    else if(k==4||k==2){ float s=k==4?1.:3.4, q=p.x/s, big=k==4?1.:.9, cr=0., tw=noise(vec2(q*2.1,y/s*.8))*1.1+noise(vec2(q*5.,y/s*1.6))*.8; vec2 who; for(int j=1;j>=0;j--){ float w=7.+4.*float(j), i=floor(q/w+float(j)*.5), f=fract(q/w+float(j)*.5)-.5, top=5.5+4.5*hash(vec2(i,2.+float(j)))-float(j)*1.2-pow(abs(f)*2.,2.4)*5.; cr=max(cr,top); if(j>0||y/s<top*big+tw) who=vec2(i,j); }      // who: the tree that is seen here, the front row before the back row
      cr=cr*big+tw; roof=cr-y/s; float aa=fwidth(y)/s; on=smoothstep(-aa,aa,roof)*mix(1.,smoothstep(.0,2.2,roof)*.5+.5,max(uSnow,uWood.x*.8)); float dense=smoothstep(0.,3.4,roof); float t=noise(vec2(q*.9,y/s*1.1))*.7+noise(vec2(q*3.3,y/s*2.6))*.3;
      if(on>.0){ float own=hash(who+vec2(float(k)*7.,2.)), fir=step(.80,hash(who+vec2(float(k)*3.,9.)));      // every tree turns in its own week, the firs never do
      vec3 leaf=mix(mix(vec3(.08,.13,.05),vec3(.16,.22,.08),t),mix(vec3(.11,.18,.05),vec3(.23,.32,.09),t),uWood.z*(1.-fir));
      leaf=mix(leaf,mix(vec3(.25,.11,.03),vec3(.44,.28,.055),smoothstep(.30,.70,own))*(.50+.95*t),smoothstep(.0,.35,uWood.y-own*.62)*(1.-fir));
      leaf=mix(leaf,mix(vec3(.115,.092,.075),vec3(.225,.186,.152),t),uWood.x*(1.-fir));
      b=mix(leaf,mix(vec3(.17,.145,.135),vec3(.52,.53,.57),smoothstep(.40,.72,t)*(1.-.5*dense)),uSnow); } }
    else { on=row(vec2(p.x+(k==3?-14.:20.),y),float(k)*3.,k==3?31.:26.,9.,k==3?30.:38.,roof); float t=hash(vec2(floor((p.x-14.)/31.),7.)); b=mix(vec3(.46,.42,.37),vec3(.52,.48,.45),t); b=mix(b,vec3(.86,.89,.94),uSnow*step(roof,.9)); }
    if(on>.01){ b*=lightOn; b=pow(b/(b+.72)*1.32,vec3(.4545)); b=mix(b,haze*mix(1.,.72,uNight),hz*mix(1.,.55,uNight));
      if(k==3){ vec2 w=vec2(p.x/3.4,y/2.9), wi=floor(w), wf=fract(w); float px=fwidth(w.x), fade=smoothstep(.9,.25,px), pane=step(.25,wf.x)*step(wf.x,.78)*step(.30,wf.y)*step(wf.y,.74)*step(1.2,roof), hs=hash(wi+float(k)*17.);
        b=mix(b,b*.74,pane*fade*(1.-uNight)*.85); b+=pane*step(.72,hs)*mix(vec3(1.,.72,.36),vec3(.80,.88,1.),step(.95,hs))*uNight*.62*mix(.35,1.,fade); }
      if(k==1&&uNight>.01){ vec2 g2=vec2(p.x/14.,y/9.); float hs=hash(floor(g2)); vec2 f=fract(g2)-.5; b+=step(.86,hs)*smoothstep(.30,.0,length(f))*vec3(1.,.74,.42)*uNight*.55*step(y,60.); }
      c=mix(c,b,min(on,1.)); }
  }
  c+=(hash(gl_FragCoord.xy)-.5)/200.;
  o=vec4(c,1.);
}`]},a=e=>{let t=e.getExtension(`WEBGL_debug_renderer_info`);return/swiftshader|llvmpipe|softpipe|basic render|software/i.test(String(e.getParameter(t?t.UNMASKED_RENDERER_WEBGL:e.RENDERER)))},o=(e,t)=>e.getContext(`webgl2`,{alpha:!1,antialias:!0,powerPreference:`default`,failIfMajorPerformanceCaveat:!t});function s(e,[t,n]){e.getExtension(`KHR_parallel_shader_compile`);let r=e.createProgram();for(let[i,a]of[[e.VERTEX_SHADER,t],[e.FRAGMENT_SHADER,n]]){let t=e.createShader(i);e.shaderSource(t,a),e.compileShader(t),e.attachShader(r,t)}return e.linkProgram(r),r}async function c(e,t,n=2e4){let r=e.getExtension(`KHR_parallel_shader_compile`),i=performance.now(),a=()=>performance.now()-i<n,o=e=>new Promise(t=>setTimeout(t,e));if(r){for(;a()&&t.some(t=>!e.getProgramParameter(t,r.COMPLETION_STATUS_KHR));)await o(20);return}let s=e.fenceSync?.(e.SYNC_GPU_COMMANDS_COMPLETE,0);for(e.flush(),await o(60);s&&a()&&e.getSyncParameter(s,e.SYNC_STATUS)===e.UNSIGNALED;)await o(20);s&&e.deleteSync(s)}let l=async e=>new Uint8Array(await new Response(e.body.pipeThrough(new DecompressionStream(`gzip`))).arrayBuffer());function u(e){let t=new DataView(e.buffer).getUint32(0,!0),n=JSON.parse(new TextDecoder().decode(e.subarray(4,4+t))),r=4+t,i=n.v,a=new Int16Array(i*4),o=new Int8Array(i*4),s=new Uint16Array(i*2),c=[1e9,1e9,1e9],l=[-1e9,-1e9,-1e9],u=(t,n,a,o)=>{let s=0;for(let c=0;c<i;c++){let l=e[r+c]|e[r+i+c]<<8;s+=l&1?-(l+1>>1):l>>1,t[c*n+a]=s*o}r+=2*i};for(let e=0;e<3;e++){u(a,4,e,1);for(let t=0;t<i;t++){let n=a[t*4+e];n<c[e]&&(c[e]=n),n>l[e]&&(l[e]=n)}}for(let t=0;t<4;t++){let n=0;for(let a=0;a<i;a++)o[a*4+t]=n=n+e[r+a]<<24>>24;r+=i}for(let e=0;e<2;e++)u(s,2,e,4);let d=n.i,f=n.wide?new Uint32Array(d):new Uint16Array(d),p=0;for(let t=0;t<d;t++){let i=e[r+t]|e[r+d+t]<<8;n.w===3&&(i|=e[r+2*d+t]<<16),f[t]=p-i,i||p++}if(r+=d*n.w,n.moves){let t=0;for(let n=0;n<i;n++)a[n*4+3]=t=t+e[r+n]&255}return{head:n,pos:a,nrm:o,uv:s,idx:f,box:[c.map(e=>e/n.unit),l.map(e=>e/n.unit)]}}let d={imageOrientation:`flipY`,premultiplyAlpha:`none`,colorSpaceConversion:`none`},f=async(e,t)=>{let n=await fetch(e),r=await n.blob();if(!n.ok||!r.size)throw Error(e);if(t)try{return await createImageBitmap(r,{...d,resizeWidth:t,resizeHeight:t,resizeQuality:`high`})}catch{}try{return await createImageBitmap(r,d)}catch{}let i=new Image;i.src=URL.createObjectURL(r);try{return await i.decode(),await createImageBitmap(i,d)}finally{URL.revokeObjectURL(i.src)}},p=async(e,t=3)=>{for(let n=1;;n++)try{return await e()}catch(e){if(n===t)throw e;await new Promise(e=>setTimeout(e,250*n*n))}};async function m(e,t,n=`/block/`){let r=(t.webp?`.webp?`:`.avif?`)+t.h,i=n+(t.small?`m/`:``)+e,a=t.small?0:t.size,[o,s,c]=await Promise.all([p(async()=>{let r=await fetch(n+e+`.gz.bin?`+t.h);if(!r.ok)throw Error(e);return u(await l(r))}),p(()=>f(i+`-d`+r,a)),t.e?p(()=>f(i+`-e`+r,a)):null]);return{mesh:o,day:s,eve:c}}async function h(e){let t=typeof OffscreenCanvas>`u`?null:o(new OffscreenCanvas(1,1),e);if(!t)return`unknown`;if(!e&&a(t))return`weak`;if(navigator.userAgentData){let e=Object.values(i).map(e=>s(t,e));await c(t,e,1e4),e.forEach(e=>t.getProgramParameter(e,t.LINK_STATUS))}return`ok`}self.onmessage=async({data:e})=>{if(e.wake)return postMessage({card:await h(e.wake.any).catch(()=>`unknown`)});try{let t=await m(e.id,e.info,e.base),n=t.mesh;postMessage({id:e.id,part:t},[n.pos.buffer,n.nrm.buffer,n.uv.buffer,n.idx.buffer,t.day,...t.eve?[t.eve]:[]])}catch(t){postMessage({id:e.id,error:String(t?.message||t)})}}})();