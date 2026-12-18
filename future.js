'use strict';
window.LifePilotMotion=function(A){
  let cursor=null,raf=0,x=-100,y=-100,cx=-100,cy=-100,button=null,bx=0,by=0,vx=0,vy=0,tx=0,ty=0,drag=null,suppressClick=false,search='';
  const positions=new Map(),fine=matchMedia('(hover:hover) and (pointer:fine)'),reduced=matchMedia('(prefers-reduced-motion:reduce)');
  function animate(){raf=0;cx+=(x-cx)*.18;cy+=(y-cy)*.18;if(cursor){cursor.style.transform=`translate3d(${cx}px,${cy}px,0)`;}if(button){vx=(vx+(tx-bx)*.15)*.68;vy=(vy+(ty-by)*.15)*.68;bx+=vx;by+=vy;button.style.translate=`${bx}px ${by}px`;}
    if(!document.hidden&&fine.matches&&!reduced.matches&&(Math.abs(x-cx)+Math.abs(y-cy)+Math.abs(tx-bx)+Math.abs(ty-by)+Math.abs(vx)+Math.abs(vy)>.1))raf=requestAnimationFrame(animate);
  }
  function wake(){if(!raf)raf=requestAnimationFrame(animate);}
  document.addEventListener('pointermove',e=>{
    if(drag){const svg=drag.node.ownerSVGElement,p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const v=p.matrixTransform(svg.getScreenCTM().inverse());const dx=v.x-drag.x,dy=v.y-drag.y;if(Math.hypot(dx,dy)>5)drag.moved=true;if(drag.moved){positions.set(drag.id,{x:Math.min(820,Math.max(40,drag.origin.x+dx)),y:Math.min(565,Math.max(40,drag.origin.y+dy))});layoutGraph();}return;}
    if(!fine.matches||reduced.matches)return;x=e.clientX;y=e.clientY;cursor?.classList.toggle('is-link',!!e.target.closest('a,button,summary,input,select'));
    const next=e.target.closest('.public-workspace,.film-ctas .primary,.closing-story .primary');if(next!==button){if(button)button.style.translate='';button=next;bx=by=vx=vy=tx=ty=0;}if(button){const r=button.getBoundingClientRect();tx=(e.clientX-r.left-r.width/2)*.12;ty=(e.clientY-r.top-r.height/2)*.18;}wake();
  },{passive:true});
  document.addEventListener('pointerleave',()=>{x=-100;y=-100;tx=ty=0;wake();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;}});
  reduced.addEventListener('change',()=>{if(reduced.matches){cancelAnimationFrame(raf);raf=0;if(button)button.style.translate='';}});
  function layoutGraph(){const svg=document.querySelector('.universe-svg');if(!svg)return;for(const skill of A.D.skills){const node=svg.querySelector(`[data-id="${skill.id}"]`),p=positions.get(skill.id)||skill;node?.setAttribute('transform',`translate(${p.x} ${p.y})`);}const edges=[...svg.querySelectorAll('.skill-edge')];let n=0;A.D.skills.forEach(s=>s.pre.forEach(id=>{const a=positions.get(id)||A.D.skills.find(k=>k.id===id),b=positions.get(s.id)||s;edges[n++]?.setAttribute('d',`M${a.x},${a.y}Q${(a.x+b.x)/2},${(a.y+b.y)/2-25} ${b.x},${b.y}`);}));}
  document.addEventListener('pointerdown',e=>{const node=e.target.closest('.universe-svg .skill-node');if(!node||e.pointerType!=='mouse'||e.button!==0)return;const svg=node.ownerSVGElement,p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const v=p.matrixTransform(svg.getScreenCTM().inverse()),s=positions.get(node.dataset.id)||A.D.skills.find(k=>k.id===node.dataset.id);drag={id:node.dataset.id,node,x:v.x,y:v.y,origin:{x:s.x,y:s.y},moved:false};node.setPointerCapture(e.pointerId);});
  document.addEventListener('pointerup',()=>{if(drag?.moved){suppressClick=true;setTimeout(()=>suppressClick=false,0);}drag=null;});
  document.addEventListener('pointercancel',()=>{drag=null;suppressClick=false;});
  document.addEventListener('click',e=>{if(suppressClick&&e.target.closest('.skill-node')){e.preventDefault();e.stopImmediatePropagation();}},true);
  document.addEventListener('click',e=>{if(e.target.closest('[data-action="graph-reset"]')){positions.clear();layoutGraph();}});
  function filter(){const q=search.toLowerCase().trim(),group=document.querySelector('.universe-toolbar [data-action=universe-filter][aria-pressed=true]')?.dataset.group||'All';let count=0;A.D.skills.forEach(s=>{const match=(!q||(s.name+' '+s.short+' '+s.group).toLowerCase().includes(q))&&(group==='All'||group===s.group);const node=document.querySelector(`.universe-svg [data-id="${s.id}"]`),tile=document.querySelector(`.skill-catalog [data-id="${s.id}"]`);if(node){node.classList.toggle('search-miss',!!q&&!match);node.setAttribute('tabindex',!q||match?'0':'-1');}if(tile)tile.hidden=!match;if(match)count++;});const out=document.getElementById('skill-search-status');if(out)out.textContent=q?`${count} matching skill${count===1?'':'s'}`:'Drag nodes to arrange · positions are a temporary view';}
  document.addEventListener('input',e=>{if(e.target.id==='skill-search'){search=e.target.value.slice(0,60);filter();}});
  return {mount(page){if(!cursor){cursor=document.createElement('div');cursor.className='liquid-cursor';cursor.setAttribute('aria-hidden','true');document.body.append(cursor);}if(page==='universe'){const bar=document.querySelector('.universe-zoom');bar?.insertAdjacentHTML('afterend',`<div class="skill-search-row"><label for="skill-search">Find a skill</label><input id="skill-search" type="search" maxlength="60" placeholder="Try Python, foundations, design…" value="${A.esc(search)}"><span id="skill-search-status" role="status"></span></div>`);layoutGraph();filter();}if(page!=='universe')search='';}};
};
