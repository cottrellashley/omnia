/** Each lookup is a pure function of local metres, the calendar and the immutable release.
 * Growth and the old shore are illustrative. Integer roof and crossing dates stay discrete. */
export const timeMap = `
uniform highp sampler2D development,datedRoofs,crossings,footprints,waterfront;
uniform vec4 years,metres,mixes;
uniform vec2 cut;
float fleck(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
            mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fringe(vec2 d){return 1.-smoothstep(.408,.499,max(abs(d.x),abs(d.y)));}
vec2 liveRoof(vec2 uv){
 vec3 packedRoof=floor(texture(datedRoofs,uv).rgb*255.+.5);
 float built=packedRoof.r*256.+packedRoof.g;
 float here=step(1.,packedRoof.b)*step(built,years.x);
 return vec2(here,here*packedRoof.b/255.);
}
void chronology(vec2 pos,float width,inout float water,inout float roads,inout float road,
 inout vec3 photo,out vec2 roof){
 roof=vec2(0.);
 vec2 p=pos*vec2(1.,-1.);
 vec2 region=p/metres.x;
 float coverage=fringe(region)*(1.-smoothstep(1.,2.,width/metres.x))*mixes.x;
 if(coverage<=0.)return;
 float y=years.x;
 float modern=smoothstep(years.z-48.,years.z,y);
 float progress=clamp((y-years.y)/(years.z-years.y),0.,1.);
 vec3 terrain=texture(development,.5+region).rgb;
 float date=mix(years.y,years.z,(round(terrain.r*255.)-1.)/254.);
 float a=fleck(p/480.),b=fleck(p/118.),c=fleck(p/28.);
 float grain=fleck(p/6.);
 float released=step(.002,terrain.r);
 float settled=released*smoothstep(-3.,12.,y-date);
 float dense=settled*smoothstep(-2.,58.,y-date)*(.43+.57*terrain.g);
 vec2 croft=mat2(.91,-.414,.414,.91)*p/vec2(175.,95.);
 float field=hash(floor(croft));
 float forest=smoothstep(.34,.73,a*.43+b*.24+c*.19+terrain.b*.35+(.78-progress)*.22);
 float farm=smoothstep(.28,.64,field*.46+a*.4+progress*.34)*(1.-.91*forest);
 vec3 greens=mix(vec3(.345,.477,.202),vec3(.057,.192,.125),forest);
 vec2 hedges=abs(fract(croft)-.5);
 vec3 crop=mix(vec3(.84,.605,.307),vec3(.597,.722,.322),hash(floor(croft)+17.));
 greens=mix(greens,crop,farm*(1.-.72*smoothstep(.452,.5,max(hedges.x,hedges.y))));
 float canopy=smoothstep(.32,.72,grain*.72+fleck(p/14.)*.28);
 greens*=.36+.33*b+.39*c+.19*grain+.4*forest*canopy;
 // Blocks grow on a stable grid. These are an aggregate city texture outside the measured patch.
 vec2 q=mat2(.873,.488,-.488,.873)*pos;
 vec2 parcel=floor(q/vec2(13.,24.));
 float row=hash(parcel),lot=hash(floor(q/vec2(67.,198.)));
 float occupation=step(row,.24+.65*dense+.16*lot);
 vec3 earth=mix(vec3(.29,.218,.159),vec3(.564,.407,.272),b);
 vec3 brick=mix(vec3(.53,.294,.166),vec3(.935,.789,.57),hash(parcel+8.));
 vec3 slate=mix(vec3(.227,.244,.26),vec3(.785,.757,.697),hash(parcel+21.));
 vec3 town=mix(earth,mix(brick,slate,smoothstep(.57,.96,progress)),.77*occupation);
 vec2 edge=fract(q/vec2(13.,24.));
 float side=1.-smoothstep(.05,.31,min(edge.x,edge.y));
 town*=.68+.28*lot+.27*c+.14*grain-.38*side*occupation;
 vec2 parcelEdge=abs(p)-cut;
 float core=step(.01,metres.z)*(1.-smoothstep(0.,14.,max(parcelEdge.x,parcelEdge.y)));
 vec3 block=mix(town,earth*(.825+.36*grain),core);
 vec3 historical=mix(greens,block,settled*(.58+.4*terrain.g));
 // Contemporary air photos stay as evidence at the present. Older dates never tint a future skyline.
 vec3 land=mix(historical,photo,modern*(.96-.32*core));
 vec2 d=p/metres.y;
 float close=fringe(d)*mixes.z*(1.-smoothstep(.78,1.6,width/metres.y));
 if(close>0.){
   vec2 coords=.5+d;
   vec2 e=vec2(.000137,.000061);
   vec2 f=vec2(-e.y,e.x);
   vec2 stamp=.25*(liveRoof(coords+e)+liveRoof(coords-e)+liveRoof(coords+f)+liveRoof(coords-f));
   roof=vec2(stamp.x*close,stamp.y/max(.001,stamp.x));
 }
 if(metres.z>0.){
   vec2 local=p/metres.z;
   if(max(abs(local.x),abs(local.y))<.5){
     vec4 plan=texture(footprints,local+.5);
     if(plan.a>0.)roof=vec2(plan.a,plan.r);
   }
 }
 // Draw the measured flat plan right up to the point where faces take over.
 roof.x*=coverage*(1.-core*(1.-smoothstep(840.,2100.,width)));
 float alignment=settled*(1.-smoothstep(.77,1.,progress)*.08);
 float start=round(texture(crossings,.5+region).r*255.);
 float bridge=step(.5,start)*mixes.y;
 float open=step(years.w+start,y);
 float network=mix(mix(alignment*(.44+.56*progress),1.,modern),open,bridge);
 float shallows=0.;
 if(metres.w>0.){
   vec2 coast=p/metres.w;
   vec3 edges=texture(waterfront,.5+coast).rgb;
   edges.g=texture(waterfront,.5+coast+vec2(b-.5,c-.5)*.003).g;
   float middle=smoothstep(.32,.54,progress), recent=smoothstep(.78,.96,progress);
   vec3 weights=vec3(recent,(1.-recent)*(1.-middle),(1.-recent)*middle);
   float dry=dot(edges,weights);
   float localMix=coverage*fringe(coast)*mixes.w*(1.-smoothstep(2.1,3.6,width/metres.w));
   water=mix(water,1.-dry,localMix);
   vec2 nearBank=.5+coast+(vec2(c,grain)-.5)*.0024;
   shallows=localMix*dot(textureLod(waterfront,nearBank,4.).rgb,weights);
 }
 // Let a bridge cross water. Keep the rest of the network on dry land.
 float access=network*mix(1.-water,1.,bridge);
 roads*=mix(1.,access,coverage);
 road*=mix(1.,access,coverage);
 float hard=max(roads,road);
 vec3 street=mix(vec3(.718,.596,.393),vec3(.176,.186,.199),smoothstep(.52,.92,progress));
 land=mix(land,street,hard*.87*(1.-modern));
 vec3 roofTop=mix(vec3(.325,.306,.29),vec3(.896,.815,.68),roof.y);
 roofTop=mix(vec3(.716,.376,.202),roofTop,.36+.64*progress);
 land=mix(land,roofTop,roof.x*(.95-.42*modern));
 vec3 sea=mix(vec3(.052,.21,.305),vec3(.069,.28,.344),a*.56+.34*b+.1*c);
 sea+=.012*fleck(p/vec2(67.,6.));
 sea+=vec3(.161,.323,.245)*smoothstep(.018,.54,shallows)*(.48+grain*.8);
 sea=mix(sea,street,hard);
 photo=mix(photo,mix(land,sea,water),coverage);
 roof.x*=1.-water;
}`;
