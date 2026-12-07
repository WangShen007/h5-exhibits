// An orthographic material table. Nothing here is a frame of a cutting animation.
window.ClayTable = (() => {
  'use strict';
  const M=ClayModel,{add,sub,mul,dot,cross,unit,clamp}=M;
  const eye=unit([-.42,.78,.71]), right0=unit(cross([0,1,0],eye)), up0=cross(eye,right0);
  const key=unit([-.57,.98,.34]), I=[1,0,0,0,1,0,0,0,1];
  const rotate=(m,p)=>[m[0]*p[0]+m[3]*p[1]+m[6]*p[2],m[1]*p[0]+m[4]*p[1]+m[7]*p[2],m[2]*p[0]+m[5]*p[1]+m[8]*p[2]];
  function rotation([x,y,z],theta){
    const s=Math.sin(theta),c=Math.cos(theta),b=1-c;
    return [c+x*x*b,y*x*b+z*s,z*x*b-y*s,x*y*b-z*s,c+y*y*b,z*y*b+x*s,x*z*b+y*s,y*z*b-x*s,c+z*z*b];
  }
  const vert=`
    attribute vec3 position, normal, info;
    uniform mat3 spin;
    uniform vec3 shift, right, up, eye;
    uniform vec2 centre, scale;
    varying vec3 materialPoint, worldNormal, surface;
    varying float height;
    void main(){
      vec3 w=spin*position+shift;
      materialPoint=position; worldNormal=spin*normal; surface=info; height=w.y;
      gl_Position=vec4((vec2(dot(w,right),dot(w,up))-centre)*scale,-dot(w,eye)*.08,1.);
    }`;
  const frag=`
    precision highp float;
    uniform sampler2D skin, layers, grain;
    uniform vec3 eye, light;
    uniform float floorY;
    varying vec3 materialPoint, worldNormal, surface;
    varying float height;
    const float TAU=6.2831853;
    vec2 skinUV(float x,float angle){
      return vec2(.50+.19*x+.029*sin(angle*1.7+x),
                  .5+.445*sin(angle+.52*x+.21*sin(1.66*x)+.16*sin(2.*angle)));
    }
    float band(float t,float mid,float width,float feather){
      return 1.-smoothstep(width-feather,width+feather,abs(t-mid));
    }
    // A pale fold has a clean lip and a dragged, brown-tinted margin. Some of
    // the outer slip survives as a very fine line where the fold opens out.
    float fold(float t,float mid,float width,float pressure){
      float s=(t-mid)/width;
      float body=smoothstep(-1.08,-.78,s)*(1.-smoothstep(.34,.67,s));
      float bleed=smoothstep(-1.90,-.94,s)*(1.-smoothstep(.05,1.44,s));
      return .79*body+.21*bleed+.21*pressure*band(s,1.49,.13,.08)
             -.16*pressure*band(s,-.46,.08,.055);
    }
    // A packet is a nested set of clay boundaries. Its section atlas stores distances
    // through those boundaries, never surface colour or pixels from the museum photo.
    vec3 sectionClay(vec3 p,vec2 q,out float relief){
      float x=p.x;
      vec3 fine=texture2D(grain,vec2(.79*p.z+.40*p.x+.07*p.y,
                                   -.83*p.y+.31*p.x)+vec2(.18,.37)).rgb-.5;
      vec3 fleck=texture2D(grain,vec2(.26*p.z-.42*p.x+.28*p.y,
                                     .38*p.y+.42*p.x)+vec2(.71,.13)).rgb-.5;
      float radius=length(q);
      vec2 r=vec2(q.x,-q.y);
      r-=max(0.,1.-radius*radius)*vec2(.064*sin(1.4*x),.059*sin(1.08*x));
      float press=.054*sin(1.24*x);
      r*=vec2(1.+press,1.-press);
      // Little twist at the waist; the ends have turned farther under the palm.
      float a=.437+.21*x+.51*(x-.72*sin(1.38*x))+.065*(1.-cos(1.8*x));
      a+=.035*(r.x*r.x-r.y*r.y)*sin(1.3*x)+.017*sin(x+3.*r.y);
      vec2 f=mat2(cos(a),sin(a),-sin(a),cos(a))*r;
      f+=vec2(.006*sin(12.*f.y+1.2*x)+.003*sin(24.*f.x+7.*f.y),
              .005*sin(10.*f.x-.9*x)+.003*cos(17.*f.y-9.*f.x));
      f+=.011*vec2(fine.g+.4*fleck.r,fleck.g-.3*fine.r);
      vec3 strata=texture2D(layers,.5+.495*f).rgb;
      float t=1.1*strata.r-.10,shoulder=2.*strata.b-1.;
      // A stratum can thin to a thread or thicken along the billet. A lengthwise
      // cut follows the actual turning layers, rather than a projection of the end.
      float slip=(.027*sin(2.*x+3.6*f.x)+.014*sin(1.6*x-5.*f.y))*sin(3.14159*t);
      t+=slip+.051*fine.g+.028*fleck.g+.014*fine.r;
      float outer=smoothstep(-.72,.50,shoulder+.33*sin(2.*x+5.*f.y));
      float first=fold(t,.235,.076+.029*shoulder,outer);
      float middle=fold(t,.527,.074+.023*sin(1.6*x-5.3*f.y)-.015*shoulder,1.-outer);
      float last=fold(t,.799,.061+.025*sin(2.*x+5.*f.x+3.*f.y),outer);
      float hair=band(t,.915+.019*shoulder,.013+.007*outer,.008)*(.26+.74*outer);
      float mineral1=.62+.31*outer+.16*fleck.g;
      float lamina=.145+mineral1*max(.58*first,max(.54*middle,.53*last))+.22*hair;
      float white=mix(.79,lamina,smoothstep(-.055,.048,t));
      white=mix(white,strata.g,smoothstep(.953,.993,1.1*strata.r-.1));
      // The same microscopic inclusions and matte break on either face of a cut.
      float mineral=.64*fine.r+.14*fine.g+.12*fleck.g;
      float body=.40*fine.g+.30*fleck.g+.10*sin(6.*f.x-3.*f.y+1.2*x);
      float speck=max(fine.b+.5,.56*(fleck.b+.5));
      vec3 umber=vec3(.350,.190,.115)+vec3(.154,.108,.084)*body;
      vec3 buff=vec3(.923,.804,.654)+vec3(.075,.096,.106)*body;
      relief=.40*fine.r+.08*fleck.g-.14*speck;
      vec3 dough=mix(umber,buff,white)+mineral*vec3(.34,.31,.26);
      return mix(dough,vec3(.29,.17,.10),speck*(.28+.34*white));
    }
    void main(){
      vec3 p=materialPoint,n=normalize(worldNormal);
      float x=p.x,side=surface.z;
      float radius=1.-.031*x/2.33-.029*(x/2.33)*(x/2.33);
      vec2 q=vec2(p.z/.94,p.y/.815)/radius;
      float theta=side<.5?surface.y*TAU:atan(q.y,q.x+.000001);
      vec2 bark=skinUV(x,theta);
      vec3 colour=texture2D(skin,bark).rgb;
      float relief=texture2D(skin,bark+vec2(.0018,-.0011)).g-colour.g;
      if(side>.5){
        float bevel=clamp((abs(x)-2.18)/.15,0.,1.);
        vec2 inner=q/(1.-.136*(1.-sqrt(max(0.,1.-bevel*bevel)))/radius);
        float grainRelief;
        vec3 core=sectionClay(p,inner,grainRelief);
        float seam=smoothstep(.956,.989,length(inner)/(1.+.019*cos(3.*theta+.36)+.010*sin(2.*theta+.41)+.0035*cos(5.*theta-.52)));
        relief=mix(grainRelief,relief,seam);
        colour=mix(core,colour,seam);
        if(side<1.5)colour=mix(colour,vec3(.66,.47,.35),.18);
        else colour=colour*vec3(1.025,1.028,1.04)+vec3(.011,.009,.006);
      }
      float diffuse=max(0.,dot(n,light)+clamp(relief,-.19,.19)*.70);
      float sky=.5+.5*n.y, nv=max(0.,dot(n,eye));
      float contact=1.-.13*exp(-max(0.,height-floorY)*4.6);
      vec3 lit=colour*(.46+.19*sky+.43*diffuse+.072*nv)*contact;
      lit+=vec3(.025,.048,.044)*(1.-diffuse)*(1.-.6*sky);
      vec3 h=normalize(light+eye);
      lit+=vec3(1.,.87,.72)*(.028*pow(max(0.,dot(n,h)),24.)+.015*pow(1.-nv,3.)*sky);
      gl_FragColor=vec4(lit,1.);
    }`;
  function shader(gl,type,text){
    const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  async function texture(gl,url,slot,tile=false){
    const img=new Image();img.src=url;await img.decode();
    const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+slot);gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    const wrap=tile?gl.REPEAT:gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
    const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
    if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }
  async function init(canvas,shadow) {
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,powerPreference:'low-power'});
    if(!gl)throw Error('webgl');
    const pen=shadow.getContext('2d'),program=gl.createProgram();
    gl.attachShader(program,shader(gl,gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl,gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
    const u={},attrs=['position','normal','info'].map(name=>gl.getAttribLocation(program,name));
    for(const name of ['spin','shift','right','up','eye','centre','scale','light','floorY','skin','layers','grain'])u[name]=gl.getUniformLocation(program,name);
    gl.uniform3fv(u.eye,eye);gl.uniform3fv(u.light,key);gl.uniform1i(u.skin,0);gl.uniform1i(u.layers,1);gl.uniform1i(u.grain,2);
    await Promise.all([texture(gl,claySamples.skin,0),texture(gl,clayFields.layers,1),texture(gl,clayFields.grain,2,true)]);
    function upload(mesh){
      const data=new Float32Array(mesh.tris.length*27);
      let j=0;for(const tri of mesh.tris)for(const v of tri){data.set(v,j);j+=9;}
      const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      return {buffer,count:mesh.tris.length*3};
    }
    const stock=M.cane(),whole=upload(stock),floorY=Math.min(...stock.outline.map(p=>p[1]));
    gl.uniform1f(u.floorY,floorY);
    let cut=null,parts=[],right=right0,up=up0,w=1,h=1,k=1,cx=0,cy=0,poly=[],restScale=1,restCentre=[0,0],progress=0;
    function resize(){
      const box=canvas.getBoundingClientRect();w=box.width;h=box.height;
      const d=Math.min(2.25,devicePixelRatio||1),small=matchMedia('(max-width: 760px) and (orientation: portrait)').matches;
      canvas.width=Math.max(1,Math.round(w*d));canvas.height=Math.max(1,Math.round(h*d));
      shadow.width=Math.max(1,Math.round(w));shadow.height=Math.max(1,Math.round(h));
      gl.viewport(0,0,canvas.width,canvas.height);
      const roll=small?.40:.01;
      right=add(mul(right0,Math.cos(roll)),mul(up0,-Math.sin(roll)));
      up=add(mul(right0,Math.sin(roll)),mul(up0,Math.cos(roll)));
      gl.uniform3fv(u.right,right);gl.uniform3fv(u.up,up);
      frame(stock.outline,false);restScale=k;restCentre=[cx,cy];
      poly=M.hull(stock.outline.map(screen));render(progress);
    }
    function frame(points,limit){
      let l=1e9,b=1e9,r=-1e9,t=-1e9;
      for(const p of points){
        const x=dot(p,right),y=dot(p,up);l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y);
      }
      k=Math.min(w*.876/(r-l),h*.78/(t-b),limit?restScale:Infinity);cx=(l+r)/2;cy=(t+b)/2;
    }
    function screen(p){return [w*.5+(dot(p,right)-cx)*k,h*.5-(dot(p,up)-cy)*k];}
    function split(a,b){
      const v=unit(sub(b,a)),along=add(mul(right,v[0]),mul(up,-v[1])),normal=unit(cross(along,eye));
      const through=add(mul(right,cx+(a[0]-.5*w)/k),mul(up,cy-(a[1]-.5*h)/k));
      cut=M.bisect(stock,normal,dot(through,normal),along,eye);
      if(!cut)return null;
      parts=cut.parts.map(upload);
      // Angle of the visible stroke to the projected cane axis, not a physical bevel angle.
      const axis=unit([right[0],-up[0]]);
      return {angle:Math.acos(clamp(Math.abs(dot(axis,v)),0,1))*180/Math.PI,
              wholeFlower:cut.ring.every(p=>Math.abs(p[0])<M.length-.0001)};
    }
    function clearCut(){
      for(const p of parts)gl.deleteBuffer(p.buffer);cut=null;parts=[];progress=0;render(0);
    }
    function poses(p){
      if(!cut||p===0)return [{spin:I,shift:[0,0,0],cloud:stock.support,draw:whole}];
      return cut.parts.map((part,i)=>{
        const s=part.sign,axis=unit(cross(mul(cut.normal,-s),eye));
        const angle=1.12*p,spin=rotation(axis,angle);
        let shift=sub(cut.hinge,rotate(spin,cut.hinge));
        const cloud=part.support.map(v=>add(rotate(spin,v),shift));
        let inner=Infinity;for(const v of cloud)inner=Math.min(inner,s*(dot(v,cut.normal)-cut.offset));
        const glide=mul(cut.normal,s*(Math.max(0,-inner)+.19*p));
        const bottom=Math.min(...cloud.map(v=>v[1]))+glide[1];
        // Set each piece back onto the table along a view ray: no jump at the incision.
        const settle=add(glide,mul(eye,(floorY-bottom+.034*Math.sin(Math.PI*p))/eye[1]));
        shift=add(shift,settle);
        return {spin,shift,cloud:cloud.map(v=>add(v,settle)),draw:parts[i]};
      });
    }
    function shadowPath(points,blur,opacity){
      const h=M.hull(points);if(h.length<3)return;
      pen.save();pen.fillStyle='rgba(4,14,15,'+opacity+')';pen.filter='blur('+blur.toFixed(1)+'px)';
      pen.beginPath();pen.moveTo(h[0][0],h[0][1]);for(let i=1;i<h.length;i++)pen.lineTo(h[i][0],h[i][1]);
      pen.closePath();pen.fill();pen.restore();
    }
    function shadows(poses) {
      pen.clearRect(0,0,w+1,h+1);
      for(const {cloud} of poses) {
        const cast=[],feet=[];
        for(const v of cloud){
          const high=Math.max(0,v[1]-floorY);
          cast.push(screen(sub(v,mul(key,high/key[1]*.86))));
          if(high<.32)feet.push(screen([v[0],floorY,v[2]]));
        }
        shadowPath(cast,k*.107,.51);shadowPath(feet,k*.047,.73);
      }
    }
    function render(p=progress){
      progress=p;const pose=poses(p);
      if(p>0&&cut)frame(pose.flatMap(part=>part.cloud),true);
      else {k=restScale;[cx,cy]=restCentre;}
      shadows(pose);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(u.centre,cx,cy);gl.uniform2f(u.scale,2*k/w,2*k/h);
      for(const v of pose){
        gl.uniformMatrix3fv(u.spin,false,v.spin);gl.uniform3fv(u.shift,v.shift);
        gl.bindBuffer(gl.ARRAY_BUFFER,v.draw.buffer);
        attrs.forEach((id,i)=>{gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,3,gl.FLOAT,false,36,12*i);});
        gl.drawArrays(gl.TRIANGLES,0,v.draw.count);
      }
    }
    resize();
    function trace(){
      if(!cut)return null;
      const ordered=cut.ring.slice().sort((a,b)=>dot(a,cut.along)-dot(b,cut.along));
      return [ordered[0],ordered.at(-1)].map(p=>[w*.5+(dot(p,right)-restCentre[0])*restScale,h*.5-(dot(p,up)-restCentre[1])*restScale]);
    }
    return {resize,render,split,clearCut,trace,get silhouette(){return poly;},get scale(){return k;}};
  }
  return {init};
})();
