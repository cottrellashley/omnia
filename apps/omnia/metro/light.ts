// Buildings, routes, shadows and vegetation share the same metre frame and the same dated occupation.
const coverage = `
uniform sampler2D epochs;
uniform vec4 history;
uniform sampler2D urban;
float decade(vec2 at,float i){
  vec2 tile=vec2(mod(i,4.),floor(i*.25));
  vec2 cell=clamp(at/80000.+.5,vec2(.5/160.),vec2(1.-.5/160.));
  return textureLod(urban,(tile+cell)/vec2(4.,3.),0.).r;
}
float proportion(vec2 at,float year){
  vec4 sample4=textureLod(epochs,at/80000.+.5,0.);
  sample4.a=max(0.,2.*sample4.a-1.);
  vec4 fractions=sample4*sample4;
  // A missing cell says nothing about the age of a rural building.
  float share=dot(fractions,history)/max(.0001,fractions.a);
  float mass=mix(1.,clamp(share,0.,1.),smoothstep(.001,.023,fractions.a));
  if(year>=1970.)return mass;
  float t=clamp((year-1870.)*.1,0.,10.);
  float then=mix(decade(at,floor(t)),decade(at,floor(t)+1.),fract(t));
  float last=decade(at,10.);
  return mass*mix(1.,clamp(then/max(.01,last),0.,1.),smoothstep(.03,.45,last));
}
float confidence(float year){
  return (.62*smoothstep(1825.,1870.,year)+.38*smoothstep(1935.,1975.,year))*(1.-smoothstep(2020.,2026.,year));
}
`;
export const vertex = `#version 300 es
precision highp float;
${coverage}
layout(location=0) in vec4 point;
layout(location=1) in vec2 tags;
layout(location=2) in vec2 detail;
uniform vec4 bounds;
uniform vec4 tile;
uniform vec4 camera;
uniform vec4 region;
uniform vec4 season;
uniform vec4 sun;
out vec2 rel;
out vec2 part;
out vec2 uv;
out float altitude;
flat out vec3 info;
out float life;
void main(){
 vec4 p=vec4(bounds.xy+point.xy*bounds.zw,point.z/32.,tags.x);
 vec4 attr=vec4(tags.y,point.w/65535.,detail);
 float k=(sun.z>0.5)?7.:p.w;
 float year=season.x;
 float seed=attr.y;
 float h=p.z;
 part=p.xy*tile.z;
 vec2 local=part+tile.xy;
 rel=local+camera.xy;
 float tilt=season.z;
 float heightMix=1.-smoothstep(800.,3700.,region.w);
 vec2 offset=rel-region.xy;
 float d=length(offset);
 // A stable settlement front, elongated along the Strand during the move to Lundenwic.
 float littoral=sun.x==5.?smoothstep(425.,585.,year)*(1.-smoothstep(880.,1080.,year)):0.;
 vec2 delta=mix(offset,vec2(.54*offset.x,1.55*(offset.y-.26*offset.x)),littoral);
 float reach=length(delta);
 vec2 unitOffset=delta/max(1.,reach);
 float lanes=(.11*sin(dot(unitOffset,vec2(3.1,6.)))+.10*cos(dot(unitOffset,vec2(8.,-2.)))+.087*sin(dot(offset,vec2(.0085,.012))))*(1.-smoothstep(1200.,1880.,year));

 float near=region.z;
 life=smoothstep(-.18,.14,(near-reach)/max(100.,near)+lanes+.37*(seed-.5));
 if(near<1.)life=0.;
 life=mix(life,1.,smoothstep(1930.+60.*seed,2025.,year));
 float start=mix(1680.,2018.,seed);
 float masonry=smoothstep(start,start+4.,year);
 float built=mix(min(h,3.+4.*seed),h,masonry);
 if(sun.x==1.){
    float redevelopment=1896.+seed*90.;
    life=mix(life,1.,smoothstep(1770.,1891.,year))*(1.-smoothstep(redevelopment,redevelopment+4.,year));
    built=min(h,5.+seed*11.);
 }
 if(sun.x==3.)life*=smoothstep(1896.+seed*90.,1900.+seed*90.,year);
 if(sun.x==2.){
    float growth=smoothstep(47.,200.,year);
    life=(1.-smoothstep(mix(150.,1220.,growth),mix(290.,1500.,growth),d))*(1.-smoothstep(390.,465.,year));
    if(k==4. && attr.x>=4.)life=max(life,smoothstep(47.,50.,year)*(1.-smoothstep(390.,465.,year)));
    if(attr.x==6.)life*=smoothstep(183.,206.,year);
    float fire=smoothstep(60.,61.,year)*(1.-smoothstep(61.,79.,year));
    if(k>=5.)life*=1.-.92*fire;
    built=h;
 }
 if((sun.x==0.||sun.x==3.)&&year>1825.&&year<2020.&&k>=4.){
   float share=proportion(rel,year);
   float progress=(k==4.||k==9.)?sqrt(share):share;
   float occupied=smoothstep(-.08,.08,progress*1.16-seed-.08);
   float historical=mix(life,occupied*mix(life,1.,smoothstep(1840.,1975.,year)),confidence(year));
   life=sun.x==3.?min(life,historical):historical;
 }
 if((attr.x==11.||attr.x==12.) && k>=5.){
    built=h;
    life=smoothstep(70.,80.,year);
 }
 if(sun.x==6.){life=1.;built=h;}
 float lift=heightMix*built*life;
 float depth=k;
 if(k==4.) depth=attr.x>=4.?4.4:3.8+attr.x*.1;
 if(sun.x==2. && k<4.)depth=3.+.1*k;
 if(k==9.){
   float t=fract(season.y*7./max(length(attr.zw),1.)+seed);
   local+=attr.zw*(t-.5);
   local.y-=h*tilt;
   life*=smoothstep(0.,.06,min(t,1.-t))*smoothstep(sun.y,sun.y+40.,year);
   depth=5.+h;
 }else if(k==7.){
   local+=vec2(-.58,-.38)*lift;
   depth=4.55;
 }else if(k==8.){
   local.x+=attr.z*h*.34;
   local.y-=attr.w*h*.86;
   depth=5.+h*attr.w;
 }else if(k>4.){
   local.y-=lift*tilt;
   depth=5.+lift+.005*step(5.5,k);
 }
 altitude=lift;
 uv=attr.zw;
 info=vec3(k,attr.xy);
 gl_Position=vec4(local*camera.zw, .95-depth*.0018,1.);
}`;
export const fragment = `#version 300 es
precision highp float;
${coverage}
in vec2 rel;
in vec2 part;
in vec2 uv;
in float altitude;
in float life;
flat in vec3 info;
uniform vec4 tile;
uniform vec4 region;
uniform vec4 season;
uniform vec4 sun;
uniform vec4 theme;
uniform sampler2D land;
out vec4 result;
float hash(vec2 q){
 vec3 p=fract(q.xyx*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float grain(vec2 q){
 vec2 i=floor(q),u=fract(q);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);
}
vec3 roof(float s){
 vec3 warm=mix(vec3(.68,.42,.30),vec3(.90,.74,.54),s);
 vec3 cool=mix(vec3(.33,.39,.47),vec3(.84,.82,.76),s);
 return mix(cool,warm,step(theme.x,fract(s*13.8)));
}
void main(){
 float k=info.x,style=info.y,seed=info.z;
 if(k>0. && k<5. && (min(part.x,part.y)<-.07||max(part.x,part.y)>tile.w+.07))discard;
 float wide=region.w,year=season.x;
 float modern=smoothstep(1550.,1910.,year);
 float town=life;
 float pixel=max(.1,fwidth(rel.x));
 float grit=.54*grain(rel*.014)+.28*grain(rel*.035)+.18*grain(rel*.15)-.5;
 float light=1.;
 vec3 color;
 float alpha=1.;
 float sunlit=sun.w;
 if(k<=3.) {
  if(k==2. && year<1500. && sun.x!=2.)discard;
  vec3 mask=texture(land,rel/80000.+.5).rgb;
  float distanceToCentre=length(rel-region.xy);
  float front=region.z*(.97+.24*grit+.32*(grain(rel*.001)-.5));
  float settled=smoothstep(-.15,.15,(front-distanceToCentre)/max(200.,region.z));
  if(region.z<=0. || sun.x==4.)settled=0.;
  float city=mix(max(settled*.55,settled*mask.r),mask.r,smoothstep(1880.,2025.,year));
  if(year>1825. && year<2026.)city=mix(city,mask.r*proportion(rel,year)*mix(settled,1.,smoothstep(1840.,1975.,year)),confidence(year));
  if(k==3. && sun.x!=2. && ((style==1.&&year<1770.)||(style==2.&&year<1500.)))discard;
  if(year<1500.)city*=smoothstep(850.,1500.,year);
  float cover=mix(.28+.38*grain(rel*.0016),mask.g,smoothstep(1460.,1950.,year));
  float plants=clamp(cover+grit*.4,0.,1.);
  vec3 grass=mix(vec3(.54,.61,.355),vec3(.15,.33,.245),plants);
  grass=mix(grass,vec3(.69,.58,.37),theme.y*.63*(1.-plants));
  grass*=.91+.15*grain(rel*.003)+.16*grit+.068*grain(rel*.35);
  color=mix(grass,vec3(.584,.55,.482)+grit*.092,smoothstep(.025,.7,city));
  // A fine-grained land-use sketch remains while the vector streets stream.
  float mesh=clamp(city*1.35,0.,1.)*mix(1.,.26,season.w*(1.-smoothstep(3000.,4400.,wide)));
  vec2 block=mat2(.95,-.312,.312,.95)*rel;
  float cell=hash(floor(block/vec2(14.,21.)));
  vec2 gap=abs(fract(block/vec2(14.,21.))-.5);
  float street=1.-smoothstep(.34,.49,max(gap.x,gap.y));
  float coarse=smoothstep(5.,23.,pixel);
  if(wide>3800.){
    float roofDensity=hash(floor(block/max(15.,pixel)));
    float urbanNoise=grain(rel/70.)-.5;
    color+=city*(.095*(roofDensity-.5)+.16*urbanNoise);
    color.r+=city*.042;
  }
  color=mix(color,mix(roof(cell),vec3(.64,.59,.53)+.14*(cell-.5),coarse),mesh*mix(street,.49,coarse)*mix(1.,.52,coarse));
  light=city*(.18+.56*cell);
  if(sun.x==2. && k==1.)color=mix(color,vec3(.74,.57,.36)+.11*grit,life*.83);
  if(k==2.) {
    color=mix(vec3(.45,.61,.31),vec3(.23,.42,.25),style==1.?.92:.12)*(.96+.15*grit);
    if(style==2.) color+=.024*sign(sin(rel.y*.55));
    light=.01;
  }
  if(k==3. || (k==0. && mask.b>.49 && (year>1700.||wide>14500.||season.w<.8))){

    float rip=grain(rel*vec2(.034,.24)+season.y*.006);
    color=mix(vec3(.09,.282,.401),vec3(.174,.414,.49),.35+.3*grain(rel*.00023)+.17*grain(rel*.0015)+.13*grain(rel*.009));
    color+=.044*(rip-.5)+.023*grit;
    light=.01;
  }
 }else if(k==4.){
   float a=abs(uv.y);
   if((sun.x==5.||sun.x==4.) && style>=4.)discard;
   if(town<.04 || (sun.x!=2. && ((style>=3.&&style<4.&&year<1910.) || (style>=4.&&year<1650.))))discard;
   float road=mod(style,4.);
   vec3 asphalt=mix(vec3(.55,.431,.29),mix(vec3(.34,.34,.36),vec3(.62,.62,.6),smoothstep(.0,1.,pixel)),modern);
   color=mix(asphalt,vec3(.81,.76,.645),smoothstep(.72,.84,a));
   if(wide>4400.)color=mix(color,vec3(.895,.80,.63),.5);
   if(road==0.)color=vec3(.739,.67,.545);
   if(road>=1. && a<.024 && year>1910. && pixel<.28 && fract(uv.x*.2)<.52) color=vec3(.91,.829,.58);
   if(style>=4. && a>.88) color=vec3(.299,.263,.22);
   light=(road>.5?.18:.05)+.28*step(.68,a);
   alpha=town*(sun.x==2.?1.:mix(.35,1.,modern));
 }else if(k==7.){
   if(altitude<=.01 || town<.08) discard;
   color=vec3(.059,.113,.193);alpha=.35*sunlit*min(town,altitude);light=0.;
 }else if(k==9.){
   if(town<.05||wide>1850.)discard;
   color=mix(vec3(.17,.26,.36),vec3(.89,.84,.78),seed);
   if(seed>.75)color=vec3(.63,.24,.16);
   if(style==2.)color=vec3(.16,.2,.225);
   if(style==1.)color*=1.21;
   alpha=town;
   light=.18;
 }else if(k==8.){
   if(sun.x!=2. && year<1500.)discard;
   vec2 q=vec2(uv.x,(uv.y-.6)*2.47);
   float l=dot(q,q)+.13*(grain(q*6.+seed*51.)-.5);
   if(l>1.){
     if(abs(uv.x)>.085 || uv.y>.45)discard;
     color=vec3(.309,.244,.174);
   }else{
     color=mix(vec3(.11,.30,.19),vec3(.51,.63,.27),seed);
     color*=1.13-.33*l+.22*q.x+.16*q.y+.36*(grain(q*5.3+seed)-.5);
   }
   light=.02;
 }else{
  if(town<.04)discard;
  alpha=smoothstep(.04,.41,town);
  if(sun.x==1. && wide>5000.)alpha*=mix(1.,.26,smoothstep(5000.,14000.,wide));
  float pat=fract(36.21*seed);
  color=roof(seed);
  light=.01;
  if(k==5.){
    if(altitude<.01) discard;
    color=mix(vec3(.68,.447,.314),vec3(.96,.848,.69),pat);
    if(style==2. && year>1910.) color=mix(color,vec3(.36,.56,.68),.68);
    color*=.52+.51*uv.y;
    vec2 row=vec2(uv.x/2.85,altitude/3.35);
    vec2 win=fract(row);
    float pane=smoothstep(.14,.23,win.x)*(1.-smoothstep(.7,.79,win.x))*smoothstep(.17,.25,win.y)*(1.-smoothstep(.76,.84,win.y));
    float lit=hash(floor(row)+seed*3.);
    if(sun.x==2. && style>=6.)pane=0.;
    color=mix(color,mix(vec3(.107,.17,.26),vec3(.41,.57,.63),lit),.89*pane);
    if(altitude<2.5 && fract(row.x*.3)<.18)color*=.58;
    color*=1.-.24*step(.929,win.y);
    light=pane*step(.47,lit);
  }else{
    if(style==1.||year<1820.)color=mix(color,vec3(.68,.346,.22),.53);
    if(style==2.)color=mix(color,vec3(.37,.52,.60),.45);
    if(style==4.)color=mix(color,vec3(.75,.76,.75),.65);
    if(style==1.||year<1820.)color*=.87+.15*sign(uv.y)+.037*cos(uv.x*11.);
    else if(pixel<.85){
      vec2 b=abs(fract(uv*.08)-.5);
      float vent=step(max(b.x,b.y),.074);
      color=mix(color,vec3(.48,.5,.51),vent);
      color*=1.-.047*step(.477,max(b.x,b.y));
    }
    if(sun.x==2. && (style==6.||style==8.))color=vec3(.76,.685,.548);
    light=.16;
  }
 }
 float haze=grain(rel*.0005);
 if(sun.x==2. && (k==5.||k==6.)){
   if(style==9.)color=mix(vec3(.23,.125,.066),vec3(.49,.31,.16),seed);
   if(style==10.)color=mix(vec3(.73,.235,.125),vec3(.98,.856,.58),step(.5,seed));
   if(style==7.&&k==5.)color=mix(vec3(.778,.654,.51),vec3(.97,.86,.685),uv.y);
 }

 if((style==11.||style==12.) && (k==5.||k==6.)){
   color=mix(vec3(.68,.49,.32),vec3(.93,.793,.61),.5+.25*grit+.23*seed);
   if(k==5.){
     color*=.54+.45*uv.y;
     vec2 bay=vec2(fract(uv.x/6.5)-.5,fract(altitude/11.5));
     bool arch=length(vec2(bay.x,max(0.,bay.y-.53)*1.78))<.337 && bay.y>.1;
     if(style==11. && altitude<34.5 && arch)color*=.34;
     if(style==12.)color*=.81+.105*sin(altitude*6.);
   }
   light=0.;
 }
 if(sun.x==6. && style>=13.){
   color=style==15.?vec3(.15,.42,.56):style==14.?vec3(.81,.72,.57):vec3(.65,.56,.46);
   if(k==5.)color*=.51+.49*uv.y;
   if(style==14.&&altitude>6.&&k==5.&&fract(uv.x*.26)<.27&&fract(altitude*.16)<.58)color*=.49;
   light=.03;
 }
 color*=.945+.095*haze+.044*(hash(floor(gl_FragCoord.xy))-.5);
 color*=theme.z;
 color=mix(color,vec3(dot(color,vec3(.28,.59,.13))),theme.w);
 color=mix(color*vec3(.10,.17,.31)+vec3(.96,.62,.27)*light*smoothstep(1780.,1920.,year),color,sunlit);
 result=vec4(color,alpha);
}`;
