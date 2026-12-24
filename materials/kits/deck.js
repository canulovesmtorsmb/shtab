/* Общий показ презентаций ШТАБа: стрелки, пробел, клик, F – во весь экран */
(function(){
  var W=document.body.className.indexOf("o16")>=0?1600:1920,H=W===1600?900:1080;
  var cv=document.getElementById("canvas")||document.getElementById("stage"),sl=[].slice.call(document.querySelectorAll(".slide")),i=0;
  var ui=document.createElement("div");ui.id="ui";ui.innerHTML='<span id="cnt"></span><button type="button" data-a="p">Назад</button><button type="button" data-a="n">Дальше</button><button type="button" data-a="f">Во весь экран (F)</button>';document.body.appendChild(ui);
  function fit(){var d=document.documentElement,s=Math.min(d.clientWidth/W,d.clientHeight/H);cv.style.left="0";cv.style.top="0";cv.style.transform="translate("+(d.clientWidth-W*s)/2+"px,"+(d.clientHeight-H*s)/2+"px) scale("+s+")";}
  function auto(s){if(!s)return;var b=s.querySelector(".inner")||s.querySelector(".slide-body")||s.querySelector(".b");if(!b)return;b.style.transform="";b.style.width="";b.style.height="";b.style.transformOrigin="top left";
    var inn=b.classList.contains("inner"),av=inn?H-174:b.clientHeight,n=b.scrollHeight;
    if(n>av+2){for(var k=av/n,t=0;t<6;t++){k=Math.max(.45,k);b.style.width=100/k+"%";if(!inn)b.style.height=100/k+"%";var need=b.scrollHeight*k;if(need<=av+2||k<=.45)break;k*=Math.max(.8,av/need)*.99;}b.style.transform="scale("+k+")";}}
  function show(n){i=Math.max(0,Math.min(sl.length-1,n));sl.forEach(function(s,k){s.classList.toggle("on",k===i);});document.getElementById("cnt").textContent=(i+1)+" из "+sl.length;auto(sl[i]);}
  function fs(){if(!document.fullscreenElement){var e=document.documentElement;if(e.requestFullscreen)e.requestFullscreen();}else if(document.exitFullscreen)document.exitFullscreen();}
  function re(){fit();auto(sl[i]);}
  document.addEventListener("keydown",function(e){var k=e.key;if(k==="ArrowRight"||k===" "||k==="PageDown"){e.preventDefault();show(i+1);}else if(k==="ArrowLeft"||k==="PageUp"){e.preventDefault();show(i-1);}else if(k==="Home")show(0);else if(k==="End")show(sl.length-1);else if("fFаА".indexOf(k)>=0&&k.length===1)fs();});
  document.addEventListener("click",function(e){var t=e.target,b=t.closest("#ui button");if(b){var a=b.getAttribute("data-a");if(a==="p")show(i-1);else if(a==="n")show(i+1);else fs();return;}if(t.closest("#ui"))return;
    var o=t.closest(".opt");if(o){[].forEach.call(o.parentNode.querySelectorAll(".opt"),function(x){x.classList.add(x.getAttribute("data-c")==="1"?"ok":"no");});var h=o.parentNode.parentNode.querySelector(".hint");if(h)h.classList.add("on");auto(sl[i]);return;}
    var r=t.closest(".reveal");if(r&&r.dataset.a){r.textContent=r.dataset.a;r.style.borderBottom="none";return;}
    var v=t.closest("button.rev,.btnrow button");if(v){var c=v.closest(".ask")||v.parentNode.parentNode,q=c&&c.querySelector(".ans");if(q){q.classList.toggle("on");auto(sl[i]);}return;}
    if(t.closest("button,a,input,summary,details"))return;show(e.clientX<document.documentElement.clientWidth/2?i-1:i+1);});
  addEventListener("resize",re);document.addEventListener("fullscreenchange",function(){setTimeout(re,60);});if(document.fonts&&document.fonts.ready)document.fonts.ready.then(re);
  fit();show((parseInt(location.hash.slice(1),10)||1)-1);
})();
