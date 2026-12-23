// Muttvine perf: cap animation to smooth 30fps on phones
(function(){
  var raf=window.requestAnimationFrame.bind(window), last=0, FRAME=1000/30;
  window.requestAnimationFrame=function(cb){
    return raf(function(t){
      if(t-last>=FRAME-1){ last=t-(t-last)%FRAME; cb(t); }
      else raf(function(t2){ if(t2-last>=FRAME-1){last=t2;cb(t2);} else window.requestAnimationFrame(cb); });
    });
  };
  var s=document.createElement('style');
  s.textContent='*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}'+
  '[class*="dust"],[class*="particle"],[class*="grain"]{display:none!important}'+
  '*{text-shadow:none!important}'+
  'img{image-rendering:auto}'+
  '@media (max-width:820px){*{box-shadow:none!important}}';
  document.head.appendChild(s);
  function tune(root){
    root.querySelectorAll&&root.querySelectorAll('img').forEach(function(i){i.loading='lazy';i.decoding='async';});
    root.querySelectorAll&&root.querySelectorAll('audio').forEach(function(a){a.preload='none';});
  }
  new MutationObserver(function(m){m.forEach(function(x){x.addedNodes.forEach(function(n){if(n.nodeType===1)tune(n);});});})
    .observe(document.documentElement,{childList:true,subtree:true});
})();
