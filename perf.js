// Muttvine perf v7: background visible, native 60fps, realistic cheap
// spotlight, 30s of his Cafe Bossa, slowed 0.82x + low reverb baked offline (no live WebAudio).
(function(){
  // --- AUDIO: reject data:audio fetch -> app falls back to <audio> element;
  // swap that element's src to the 30s clip (slowed 0.82x baked in).
  var _fetch = window.fetch.bind(window);
  window.fetch = function(input, init){
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    if (url.indexOf('data:audio') === 0) return Promise.reject(new Error('direct-audio'));
    return _fetch(input, init);
  };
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
  // Swap any long data:audio src for the 30s clip; keep rate 1 (baked slow).
  try {
    var desc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
    if (desc && desc.set) {
      Object.defineProperty(HTMLMediaElement.prototype, 'src', {
        get: desc.get,
        set: function(v){
          if (typeof v === 'string' && v.indexOf('data:audio') === 0 && window.__MV_AMBIENT30) {
            desc.set.call(this, window.__MV_AMBIENT30);
            this.loop = true; this.preload = 'auto';
            try { this.playbackRate = 1; } catch(e){}
          } else desc.set.call(this, v);
        }
      });
    }
    var _Audio = window.Audio;
    window.Audio = function(src){
      var el = new _Audio();
      if (src) el.src = src; // goes through swapped setter above
      return el;
    };
    window.Audio.prototype = _Audio.prototype;
  } catch(e){}

  // --- 60fps: NO rAF cap (v5 capped 30). Only coalesce input floods to
  // one call per frame so tilt/pointer don't queue extra renders.
  var FRAME = 1000/60;
  var _add = window.addEventListener.bind(window);
  window.addEventListener = function(type, listener, opts){
    if ((type === 'deviceorientation' || type === 'deviceorientationabsolute' ||
         type === 'pointermove' || type === 'mousemove') && typeof listener === 'function') {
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

  // --- RENDERING + SPOTLIGHT
  var s = document.createElement('style');
  s.textContent =
    '*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;' +
    'text-shadow:none!important}' +
    // Boutique background must show (v5 hid it: it is img[aria-hidden][alt=""]).
    'img.object-cover{visibility:visible!important;opacity:1}' +
    // Far shirts (>1 from centre): don't paint/filter them at all.
    'button[aria-hidden="true"]{visibility:hidden!important}' +
    'button[aria-hidden="true"] img{visibility:hidden!important}' +
    // Soft wall/floor shadows via gradients (no blur filters).
    '.mv-wall{position:absolute;inset:6% -4% -2% -4%;pointer-events:none;' +
    'background:radial-gradient(ellipse 58% 52% at 50% 54%,rgba(0,0,0,.40) 0%,rgba(0,0,0,.24) 42%,rgba(0,0,0,.09) 62%,transparent 76%)}' +
    '.mv-floor{background:radial-gradient(ellipse at center,rgba(0,0,0,.46) 0%,rgba(0,0,0,.22) 44%,rgba(0,0,0,.06) 64%,transparent 78%)!important;' +
    'filter:none!important;height:26px!important}' +
    // Realistic spotlight cone: soft-edged warm beam, gradient falloff
    // instead of expensive blur; screen blend over shirts + background.
    'div[style*="clip-path"]{filter:none!important;mix-blend-mode:screen!important;' +
    'background:linear-gradient(90deg,transparent 0%,rgba(255,226,170,.10) 26%,rgba(255,240,205,.34) 50%,rgba(255,226,170,.10) 74%,transparent 100%),' +
    'linear-gradient(180deg,rgba(255,244,214,.42) 0%,rgba(255,224,165,.16) 45%,rgba(255,210,140,.05) 78%,transparent 97%)!important;' +
    '-webkit-mask-image:linear-gradient(180deg,#000 55%,transparent 98%);' +
    'mask-image:linear-gradient(180deg,#000 55%,transparent 98%)}' +
    // Warm pool of light on floor, no blur.
    'div[style*="radial-gradient(ellipse at center, rgba(255, 224, 165"]{filter:none!important}' +
    '.dust-mote{box-shadow:none!important;opacity:.55}' +
    '[class*="particle"],[class*="grain"]{display:none!important}' +
    'img{image-rendering:auto}';
  (document.head || document.documentElement).appendChild(s);

  function tune(root){
    if (!root.querySelectorAll) return;
    var imgs = (root.matches && root.matches('img')) ? [root] : root.querySelectorAll('img');
    imgs.forEach(function(i){
      var cls = i.className || '';
      if (cls.indexOf('object-cover') > -1) {
        // Store background / detail backdrop: eager, always visible.
        i.loading = 'eager'; i.decoding = 'async';
        try { i.fetchPriority = 'high'; } catch(e){}
        i.style.display = ''; i.style.visibility = 'visible';
        return;
      }
      i.loading = 'lazy'; i.decoding = 'async';
      // ONLY the black shirt silhouette (inline brightness(0) blur) is
      // replaced by a gradient ellipse. Never touch other images.
      var st = i.getAttribute('style') || '';
      if (st.indexOf('brightness(0)') > -1) {
        var par = i.parentElement;
        if (par && !par.querySelector('.mv-wall')) {
          i.style.display = 'none';
          var d = document.createElement('div');
          d.className = 'mv-wall'; d.setAttribute('aria-hidden','true');
          par.appendChild(d);
        }
      }
    });
    root.querySelectorAll('audio').forEach(function(a){ a.preload='auto'; });
    root.querySelectorAll('div[class*="-ml-"]').forEach(function(d){
      if (d.className.indexOf('rounded-full') > -1) d.classList.add('mv-floor');
    });
  }
  new MutationObserver(function(m){
    m.forEach(function(x){ x.addedNodes.forEach(function(n){ if (n.nodeType===1) tune(n); }); });
  }).observe(document.documentElement, {childList:true, subtree:true});
})();
