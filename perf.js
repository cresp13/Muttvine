// Muttvine perf v5: direct audio (no reverb convolver), smooth 30fps, light rendering
(function(){
  // --- AUDIO: force the app's direct <audio> fallback.
  // The WebAudio path builds a 7.5s stereo convolver reverb + feedback delay
  // on top of the slowed track; that saturates phone CPUs and crackles.
  // Rejecting the data:audio fetch makes the app use a plain audio element
  // (loop, 0.82x, pitch follows speed) decoded by the media pipeline.
  var _fetch = window.fetch.bind(window);
  window.fetch = function(input, init){
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    if (url.indexOf('data:audio') === 0) return Promise.reject(new Error('direct-audio'));
    return _fetch(input, init);
  };
  // Safety net: any other convolver (generated-jazz path) becomes a passthrough.
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (AC && AC.prototype.createConvolver) {
      AC.prototype.createConvolver = function(){
        var g = this.createGain(); g.gain.value = 0.25;
        Object.defineProperty(g, 'buffer', { get:function(){return null;}, set:function(){} });
        return g;
      };
    }
  } catch(e){}

  // --- ANIMATION: one shared 30fps clock, no callback pile-up.
  var raf = window.requestAnimationFrame.bind(window);
  var queue = [], scheduled = false, last = 0, FRAME = 1000/30, nextId = 1;
  function tick(t){
    scheduled = false;
    if (t - last < FRAME - 1) { schedule(); return; }
    last = t;
    var cbs = queue; queue = [];
    for (var i = 0; i < cbs.length; i++) { try { cbs[i].cb(t); } catch(e){} }
    if (queue.length) schedule();
  }
  function schedule(){ if (!scheduled) { scheduled = true; raf(tick); } }
  window.requestAnimationFrame = function(cb){
    var id = nextId++; queue.push({id:id, cb:cb}); schedule(); return id;
  };
  window.cancelAnimationFrame = function(id){
    queue = queue.filter(function(q){ return q.id !== id; });
  };

  // --- INPUT: throttle tilt / pointer floods to the same 30fps.
  var _add = window.addEventListener.bind(window);
  window.addEventListener = function(type, listener, opts){
    if ((type === 'deviceorientation' || type === 'pointermove' || type === 'mousemove') && typeof listener === 'function') {
      var lastCall = 0, pending = null, timer = 0;
      var wrapped = function(ev){
        var now = performance.now();
        if (now - lastCall >= FRAME) { lastCall = now; listener(ev); }
        else {
          pending = ev;
          if (!timer) timer = setTimeout(function(){
            timer = 0; lastCall = performance.now();
            if (pending) { var p = pending; pending = null; listener(p); }
          }, FRAME - (now - lastCall));
        }
      };
      return _add(type, wrapped, opts);
    }
    return _add(type, listener, opts);
  };

  // --- RENDERING: kill the expensive paint effects on every shirt.
  var s = document.createElement('style');
  s.textContent =
    '*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;' +
    'text-shadow:none!important;box-shadow:none!important;will-change:auto!important}' +
    // No blanket filter:none (v4): it stripped blur from shirt silhouettes,
    // leaving hard black shirt shapes. Kill only expensive shirt drop-shadows;
    // soft shadows come from cheap radial gradients (.mv-wall/.mv-floor).
    'img[class*="drop-shadow"]{filter:none!important}' +
    '.mv-wall{position:absolute;inset:6% -4% -2% -4%;pointer-events:none;' +
    'background:radial-gradient(ellipse 58% 52% at 50% 54%,rgba(0,0,0,.42) 0%,rgba(0,0,0,.26) 42%,rgba(0,0,0,.10) 62%,transparent 76%)}' +
    '.mv-floor{background:radial-gradient(ellipse at center,rgba(0,0,0,.48) 0%,rgba(0,0,0,.24) 44%,rgba(0,0,0,.07) 64%,transparent 78%)!important;' +
    'filter:none!important;height:26px!important}' +
    // Far shirts on the rail: skip painting their big images entirely.
    'button[aria-hidden="true"] img{visibility:hidden!important}' +
    '.dust-mote,[class*="dust"],[class*="particle"],[class*="grain"]{display:none!important}' +
    'img{image-rendering:auto}' +
    '@media (prefers-reduced-motion:no-preference){.animate-pulse{animation-duration:2.4s}}';
  (document.head || document.documentElement).appendChild(s);

  function tune(root){
    if (!root.querySelectorAll) return;
    root.querySelectorAll('img').forEach(function(i){ i.loading='lazy'; i.decoding='async'; });
    root.querySelectorAll('audio').forEach(function(a){ a.preload='auto'; });
    // Replace each blurred black silhouette <img> with one gradient ellipse
    // inside the same animated wrapper, so it still swings with the shirt.
    (root.matches&&root.matches('img[aria-hidden="true"][alt=""]')?[root]:root.querySelectorAll('img[aria-hidden="true"][alt=""]')).forEach(function(i){
      var par=i.parentElement;
      if(!par||par.querySelector('.mv-wall'))return;
      i.style.display='none';
      var d=document.createElement('div'); d.className='mv-wall'; d.setAttribute('aria-hidden','true');
      par.appendChild(d);
    });
    root.querySelectorAll('div[class*="-ml-"]').forEach(function(d){
      if(d.className.indexOf('rounded-full')>-1)d.classList.add('mv-floor');
    });
  }
  new MutationObserver(function(m){
    m.forEach(function(x){ x.addedNodes.forEach(function(n){ if (n.nodeType===1) tune(n); }); });
  }).observe(document.documentElement, {childList:true, subtree:true});
})();
