(() => {
  'use strict';
  const $=id=>document.getElementById(id), M=ClayModel,work=$('work'),body=document.body,root=document.documentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const copy={
    zh:{
      title:'一片，一朵。｜绞胎切泥台',raw:'绞胎 · 切泥',paired:'绞胎 · 对纹',joined:'绞胎 · 合缝',
      ready:'从泥条的一边，直划到另一边。',outside:'线没有碰到泥。',short:'还没划穿，泥条仍是整的。',skim:'线擦过了边，没有切开。',cancel:'线已收起。',retry:'换个地方，再划穿一次。',
      across:'同一朵花，留在两面。',corner:'切到花边，两面仍然对纹。',bias:'斜切，瓣里的细纹舒展开来。',along:'顺着泥条，花瓣成了长纹。',shut:'合回去，两面的泥纹接上了。',bearing:'刀迹与画面中泥条长轴的夹角',
      opening:'切口正在翻开。',closing:'沿着原来的切口，对合。',rewind:'泥条归位。',join:'对合',open:'展开',key:'方向键移线，空格落线或收线。',
      keys:'从边缘直划穿泥条。键盘：方向键移光标，按空格落线，再用方向键划过泥条；再按空格收线。Shift 加方向键细移，Esc 取消。',
      aria:'可自由下刀的绞胎泥条',doneAria:'已剖开的两块绞胎泥，切口可以对合',notes:'关闭手记',loading:'正在备泥…',
      failed:'切泥台未能打开。请保留工坊文件夹，并用启用 WebGL 的浏览器重开。'
    },en:{
      title:'Flowers by the slice · A clay cutting table',raw:'The marbled cane',paired:'The cut faces',joined:'The seam',
      ready:'Draw straight through, edge to edge.',outside:'The wire missed the clay.',short:'The wire stopped short. The cane is still whole.',skim:'The wire grazed the edge.',cancel:'Wire lifted.',retry:'Try another cut, edge to edge.',
      across:'One flower on both faces.',corner:'Even at the edge, the folds match.',bias:'An oblique cut opens out the folds.',along:'Cut lengthwise and petals become ribbons.',shut:'The folds meet at the seam.',bearing:'Angle of the stroke to the cane axis on screen',
      opening:'The cut is opening.',closing:'Bringing the faces together.',rewind:'Returning the cane.',join:'Rejoin',open:'Open',key:'Arrows move the wire. Space sets or lifts it.',
      keys:'Draw through from edge to edge. On a keyboard, move with the arrow keys, press Space to set the wire, then move across the cane. Space lifts the wire, Shift moves in fine steps, Escape cancels.',
      aria:'Marbled cane for freehand cutting',doneAria:'Two pieces of marbled clay with matching cut faces',notes:'Close field notes',loading:'Preparing the clay…',
      failed:'Could not open the table. Keep the workshop folder with this file and use a browser with WebGL enabled.'
    }
  };
  let lang=root.dataset.read,table=null,state='loading',notice='',result=null,drag=null,cursor=null,progress=0,clock=0;
  function message(){
    if(state==='ready')return notice||'ready';
    if(state==='open')return result.angle<24?'along':result.angle>68?(result.wholeFlower?'across':'corner'):'bias';
    return ({loading:'loading',error:'failed',opening:'opening',joining:'closing',joined:'shut',rewind:'rewind'})[state];
  }
  function paintText(){
    const t=copy[lang],paired=!!result;root.lang=lang==='en'?'en':'zh-CN';root.dataset.read=lang;document.title=t.title;
    body.dataset.state=state;
    $('plateNumber').textContent=paired?'II.':'I.';$('plateName').textContent=paired?(state==='joined'?t.joined:t.paired):t.raw;
    $('message').textContent=t[message()];$('keyhelp').textContent=t.keys;
    $('actions').hidden=!paired;$('again').disabled=$('join').disabled=state==='rewind';
    $('join').textContent=['joined','joining'].includes(state)?t.open:t.join;
    $('language').setAttribute('aria-label',lang==='en'?'切换到中文':'Read in English');
    $('contestMark').alt=lang==='en'?'8th Central Plains Advertising Art Competition':'第八届中原广告艺术大赛';
    $('closeNote').setAttribute('aria-label',t.notes);work.setAttribute('aria-label',paired?t.doneAria:t.aria);
    $('clays').hidden=paired;$('impression').hidden=!paired;
    if(paired)$('impression').title=t.bearing+' · '+Math.round(result.angle)+'°';
  }
  function registration(){
    if(!result)return;
    const poly=table.silhouette,line=table.trace(),xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]);
    const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y,pad=.035*w;
    $('register').setAttribute('viewBox',[x-pad,y-pad,w+2*pad,h+2*pad].join(' '));
    const coords=p=>p.map(n=>n.toFixed(2)).join(' ');
    $('outline').setAttribute('d','M'+poly.map(coords).join('L')+'Z');
    $('knifeprint').setAttribute('d','M'+coords(line[0])+'L'+coords(line[1]));$('angle').textContent=Math.round(result.angle)+'°';
  }
  function run(to,duration,next,done){
    cancelAnimationFrame(clock);const from=progress,start=performance.now();
    state=next;paintText();
    function step(now){
      const t=reduced.matches||from===to?1:M.clamp((now-start)/(duration*Math.sqrt(Math.abs(to-from))),0,1);
      const s=t*t*(3-2*t),f=1-Math.pow(1-s,1.26);
      progress=from+(to-from)*f;table.render(progress);
      if(t<1)clock=requestAnimationFrame(step);else{clock=0;done();paintText();}
    }
    clock=requestAnimationFrame(step);
  }
  function again(){
    if(!result||state==='rewind')return;
    run(0,720,'rewind',()=>{table.clearCut();result=null;state='ready';notice='retry';
      if(document.activeElement===$('again'))work.focus({preventScroll:true});});
  }
  function toggle(){
    if(!result||state==='rewind')return;
    const open=['joined','joining'].includes(state);
    run(open?1:0,open?900:730,open?'opening':'joining',()=>{state=open?'open':'joined';});
  }
  function thread(a,b){
    const g=$('thread'),d='M'+a.join(' ')+'L'+b.join(' '),ang=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
    g.style.transition='none';g.setAttribute('opacity',1);
    $('wire').setAttribute('d',d);$('underside').setAttribute('d',d);
    $('heel').setAttribute('transform','translate('+a.join(' ')+') rotate('+ang+')');
    $('nose').setAttribute('transform','translate('+b.join(' ')+') rotate('+ang+')');
  }
  function liftWire(){$('thread').style.transition='';$('thread').setAttribute('opacity',0);}
  function reticle(p){
    cursor=p;$('reticle').setAttribute('display',p?'inline':'none');
    if(p)$('reticle').setAttribute('transform','translate('+p.join(' ')+')');
  }
  function begin(p,id){
    if(state!=='ready'||drag)return;
    const inClay=M.inside(table.silhouette,p),rim=inClay&&M.edgeDepth(table.silhouette,p)<.65;
    drag={id,start:p,last:p,entry:rim?p:null,tail:0,met:inClay,deep:0,travel:0,skim:false};
    notice='';paintText();thread(p,p);
  }
  function advance(p){
    if(!drag)return;
    const d=drag,a=d.last;d.last=p;
    if(Math.hypot(p[0]-a[0],p[1]-a[1])<.001)return;
    const hull=table.silhouette,hit=M.intersection(hull,a,p);
    if(!hit){
      // A lifted wire follows the hand. Do not draw a chord through untouched
      // clay if the pointer takes the long way around it.
      const length=Math.hypot(p[0]-d.start[0],p[1]-d.start[1]);
      const direction=M.unit(M.sub(a,p));
      thread(M.add(p,M.mul(direction,Math.min(18,length))),p);return;
    }
    const was=M.inside(hull,a),now=M.inside(hull,p);d.met=true;
    if(!d.entry&&!was){d.entry=hit.start;d.tail=Math.min(18,Math.hypot(d.entry[0]-d.start[0],d.entry[1]-d.start[1]));d.deep=0;d.travel=0;}
    if(d.entry){d.deep=Math.max(d.deep,M.edgeDepth(hull,M.mix(hit.start,hit.end,.5)));
      d.travel+=Math.hypot(hit.end[0]-hit.start[0],hit.end[1]-hit.start[1]);}
    const spanFromEntry=d.entry?Math.hypot(p[0]-d.entry[0],p[1]-d.entry[1]):0;
    const grip=spanFromEntry>.01?M.mix(d.entry,p,-d.tail/spanFromEntry):d.start;
    thread(grip,p);
    if(d.entry&&!now){
      const end=hit.end,span=Math.hypot(end[0]-d.entry[0],end[1]-d.entry[1]);
      // Check actual entry AND exit on consecutive pointer segments. A long
      // chord between two off-clay endpoints alone is never evidence of a cut.
      if(span>3&&span>.50*d.travel&&d.deep>.8&&M.edgeDepth(hull,M.mix(d.entry,end,.5))>.8) {
        result=table.split(d.entry,end);
        if(result){
          drag=null;reticle(null);liftWire();registration();
          run(1,1040,'opening',()=>{state='open';});return;
        }
      }
      d.skim=true;d.entry=null;d.deep=0;
    }
  }
  function release(cancelled=false){
    if(!drag)return;
    const d=drag;drag=null;liftWire();
    notice=cancelled?'cancel':d.skim?'skim':d.met?'short':'outside';paintText();
  }
  const local=e=>{const b=work.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top];};
  work.addEventListener('pointerdown',e=>{
    if(!table||state!=='ready'||!e.isPrimary||e.button!==0)return;
    if(drag?.id==='keys')release(true);
    reticle(null);work.setPointerCapture(e.pointerId);begin(local(e),e.pointerId);
  });
  function follow(e){
    if(drag?.id!==e.pointerId)return;
    const coalesced=e.getCoalescedEvents?.()||[];
    for(const sample of coalesced)advance(local(sample));advance(local(e));
  }
  work.addEventListener('pointermove',follow);
  work.addEventListener('pointerup',e=>{
    if(drag?.id===e.pointerId){follow(e);release();}
    if(work.hasPointerCapture(e.pointerId))work.releasePointerCapture(e.pointerId);
  });
  for(const type of ['pointercancel','lostpointercapture'])work.addEventListener(type,e=>{if(drag?.id===e.pointerId)release(true);});
  work.addEventListener('keydown',e=>{
    if(!table||state!=='ready'||(drag&&drag.id!=='keys'))return;
    if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp',' ','Enter','Escape'].includes(e.key))return;
    e.preventDefault();
    if(!cursor){
      const upper=Math.min(...table.silhouette.map(p=>p[1]));
      reticle([work.clientWidth*.5,Math.max(5,upper-12)]);
    }
    if(e.key==='Escape'){release(true);reticle(null);return;}
    if(e.key===' '||e.key==='Enter'){
      if(e.repeat)return;if(drag)release();else begin(cursor,'keys');return;
    }
    const step=e.shiftKey?1:9,dx=({'ArrowLeft':-1,'ArrowRight':1})[e.key]||0,dy=({'ArrowUp':-1,'ArrowDown':1})[e.key]||0;
    const p=[M.clamp(cursor[0]+dx*step,1,work.clientWidth-1),M.clamp(cursor[1]+dy*step,1,work.clientHeight-1)];
    reticle(p);if(drag)advance(p);else{notice='key';paintText();}
  });
  work.addEventListener('blur',()=>{if(drag?.id==='keys')release(true);reticle(null);});
  $('again').addEventListener('click',again);$('join').addEventListener('click',toggle);
  $('language').addEventListener('click',()=>{lang=lang==='en'?'zh':'en';paintText();});
  $('notes').addEventListener('click',()=>{release(true);$('book').showModal();});
  $('book').addEventListener('click',e=>{if(e.target===$('book')){const b=$('book').getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)$('book').close();}});
  paintText();
  ClayTable.init($('clay'),$('shadow')).then(t=>{
    table=t;state='ready';paintText();
    let size=[work.clientWidth,work.clientHeight];
    new ResizeObserver(()=>{
      const next=[work.clientWidth,work.clientHeight];if(size[0]===next[0]&&size[1]===next[1])return;
      size=next;release(true);reticle(null);table.resize();registration();
    }).observe(work);
  }).catch(err=>{console.error(err);state='error';paintText();});
})();
