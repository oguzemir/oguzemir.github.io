(() => {
  'use strict';

  function mount() {
    const root = document.documentElement;
    const header = document.querySelector('.mast');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const fps = 24, frames = 720;
    const rates = [0.5, 1, 2];
    const format = n => String(n).padStart(4, '0');
    const clamp = n => Math.max(0, Math.min(1, n));
    const text = (en, tr) => root.lang === 'tr' ? tr : en;
    const names = {
      intro: ['Intro', 'Giriş'],
      work: ['Work', 'Projeler'],
      products: ['Free Products', 'Ücretsiz Ürünler'],
      about: ['About', 'Hakkımda'],
      experience: ['Experience', 'Deneyim'],
      playground: ['Lab', 'Atölye'],
      contact: ['Contact', 'İletişim']
    };
    const sections = Array.from(document.querySelectorAll(Object.keys(names).map(id => '#' + id).join(',')));
    if (sections.length < 2 || document.querySelector('.oe-sequencer')) return;

    const panel = document.createElement('div');
    panel.className = 'oe-sequencer';
    panel.setAttribute('role','region');
    panel.innerHTML = `
      <div id="v5-transport">
        <div class="oe-controls">
          <button type="button" id="v5-prev" aria-keyshortcuts=","><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 4h2v12H3zM16 4 7 10l9 6z"/></svg></button>
          <button type="button" id="v5-play" aria-keyshortcuts="Space">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 2.5v15L17 10z"/></svg>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3h4v14H4zm8 0h4v14h-4z"/></svg>
          </button>
          <button type="button" id="v5-next" aria-keyshortcuts="."><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M15 4h2v12h-2zM4 4l9 6-9 6z"/></svg></button>
          <button type="button" id="v5-speed">1×</button>
        </div>
        <div class="oe-ruler">
          <div id="v5-scrub" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="${frames}">
            <div class="oe-counts" aria-hidden="true"></div>
          </div>
          <div class="oe-needle" aria-hidden="true"></div>
        </div>
        <div class="oe-readout">
          <span class="oe-section"></span>
          <span class="oe-frames"><b>0000</b> / ${format(frames)}</span>
        </div>
      </div>
      <button id="v5-fold" type="button" aria-controls="v5-transport" aria-expanded="true">
        <span></span>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 8 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>
      </button>`;
    document.body.append(panel);

    const find = selector => panel.querySelector(selector);
    const play = find('#v5-play');
    const speed = find('#v5-speed');
    const fold = find('#v5-fold');
    const track = find('.oe-ruler');
    const slider = find('#v5-scrub');
    const readout = find('.oe-frames b');
    const sectionName = find('.oe-section');
    const keys = sections.map(section => {
      const marker = document.createElement('button');
      marker.type = 'button';
      marker.className = 'oe-key';
      marker.dataset.section = section.id;
      track.append(marker);
      const key = { section, marker, at: 0 };
      marker.addEventListener('click', e => {
        if (e.detail === 0) jump(key);
      });
      return key;
    });

    let maxY = 1, rate = 1, playing = false;
    let lastTime = 0, playFrame = 0, timer = 0, drag;
    let current, frame, progress, lastPlaying;
    const pageProgress = () => clamp(window.scrollY / maxY);
    const label = (el, value) => {
      el.setAttribute('aria-label',value);
      el.title = value;
    };
    function controlLabels() {
      label(play, playing ? text('Pause (Space)', 'Duraklat (Boşluk)') : text('Play (Space)', 'Oynat (Boşluk)'));
      play.setAttribute('aria-pressed', String(playing));
      speed.textContent = rates[rate] + '×';
      label(speed, text('Playback speed', 'Oynatma hızı') + ' ' + speed.textContent);
      label(fold, panel.classList.contains('is-folded')
        ? text('Show timeline', 'Zaman çizelgesini aç')
        : text('Minimize timeline', 'Zaman çizelgesini küçült'));
    }
    function translate() {
      const title = text('Timeline', 'Zaman çizelgesi');
      panel.setAttribute('aria-label',title);
      find('#v5-fold span').textContent = title;
      label(find('#v5-prev'), text('Previous keyframe (,)', 'Önceki anahtar kare (,)'));
      label(find('#v5-next'), text('Next keyframe (.)', 'Sonraki anahtar kare (.)'));
      slider.setAttribute('aria-label', text('Scrub the page', 'Sayfada kare seç'));
      keys.forEach(key => {
        key.name = text(...names[key.section.id]);
        key.marker.setAttribute('aria-label', text('Jump to ', 'Bölüme git · ') + key.name);
      });
      controlLabels();
      measure();
    }

    function measure() {
      const offset = header?.getBoundingClientRect().height || 0;
      maxY = Math.max(1,root.scrollHeight - innerHeight);
      keys.forEach((key,i) => {
        const top = key.section.getBoundingClientRect().top + window.scrollY - offset;
        key.at = i ? clamp(top / maxY) : 0;
        key.marker.style.left = key.at * 100 + '%';
        key.marker.dataset.tip = key.name + ' · ' + format(Math.round(key.at * frames));
      });
      const width = track.clientWidth;
      if (width) {
        const interval = width < 470 ? 120 : 60;
        const counts = find('.oe-counts');
        counts.replaceChildren();
        for (let f = 0; f <= frames; f += interval) {
          const tick = document.createElement('span');
          tick.style.left = f * 100 / frames + '%';
          tick.textContent = f;
          counts.append(tick);
        }
        slider.style.setProperty('--tick', width / (width < 470 ? 60 : 120) + 'px');
      }
      update(true);
    }

    function update(force = false) {
      const position = pageProgress();
      if (!force && position === progress && lastPlaying === playing) return;
      progress = position;
      lastPlaying = playing;
      track.style.setProperty('--progress', position * 100 + '%');
      const f = Math.round(progress * frames);
      const active = keys.reduce((item,key) => key.at <= progress + 1 / maxY ? key : item, keys[0]);
      if (active !== current || force) {
        current = active;
        sectionName.textContent = active.name;
        keys.forEach(key => {
          if (key === active) key.marker.setAttribute('aria-current','location');
          else key.marker.removeAttribute('aria-current');
          key.marker.classList.toggle('is-past', key.at < current.at);
        });
      }
      if (f !== frame || force || slider.dataset.section !== active.section.id) {
        frame = f;
        readout.textContent = format(f);
        slider.dataset.section = active.section.id;
        slider.setAttribute('aria-valuenow',f);
        slider.setAttribute('aria-valuetext', active.name + ' · ' + f + ' / ' + frames);
      }
      window.dispatchEvent(new CustomEvent('v5frame', { detail: { frame, progress, playing } }));
    }

    function seek(value, smooth = false) {
      scrollTo({top:clamp(value) * maxY, behavior:smooth && !reduced.matches ? 'smooth' : 'instant'});
      update();
    }
    function stop() {
      if (!playing) return;
      cancelAnimationFrame(timer);
      playing = false;
      controlLabels();
      update();
    }
    function advance(now) {
      if (!playing) return;
      playFrame += Math.max(0,Math.min(100,now - lastTime)) * fps * rates[rate] / 1000;
      lastTime = now;
      seek(playFrame / frames);
      if (playFrame >= frames) stop();
      else timer = requestAnimationFrame(advance);
    }
    function togglePlay() {
      if (playing) return stop();
      playFrame = window.scrollY >= maxY - 1 ? 0 : pageProgress() * frames;
      lastTime = performance.now();
      playing = true;
      controlLabels();
      seek(playFrame / frames);
      timer = requestAnimationFrame(advance);
    }
    function jump(key) {
      stop();
      seek(key.at,true);
    }
    function adjacent(direction) {
      const position = pageProgress();
      const closest = direction > 0
        ? keys.find(key => key.at > position + 2 / maxY)
        : keys.slice().reverse().find(key => key.at < position - 2 / maxY);
      jump(closest || (direction > 0 ? keys.at(-1) : keys[0]));
    }

    play.addEventListener('click', togglePlay);
    speed.addEventListener('click', () => {
      rate = (rate + 1) % rates.length;
      controlLabels();
    });
    fold.addEventListener('click', () => {
      stop();
      const closed = panel.classList.toggle('is-folded');
      root.classList.toggle('oe-folded', closed);
      fold.setAttribute('aria-expanded',String(!closed));
      controlLabels();
      measure();
    });
    find('#v5-next').addEventListener('click', () => adjacent(1));
    find('#v5-prev').addEventListener('click', () => adjacent(-1));

    // Dragging can begin on a keyframe. A tap snaps to the exact section.
    function scrub(x) {
      const r = track.getBoundingClientRect();
      seek((x - r.left) / r.width);
    }
    track.addEventListener('pointerdown', e => {
      if (e.button !== 0 || !e.isPrimary) return;
      e.preventDefault();
      stop();
      track.setPointerCapture(e.pointerId);
      const key = keys.find(key => key.marker === e.target);
      drag = { key, x:e.clientX, id:e.pointerId };
      if (!key) scrub(e.clientX);
    });
    track.addEventListener('pointermove', e => {
      if (drag?.id !== e.pointerId) return;
      if (drag.key && Math.abs(e.clientX - drag.x) < 4) return;
      drag.key = null;
      scrub(e.clientX);
    });
    track.addEventListener('pointerup', e => {
      if (drag?.id !== e.pointerId) return;
      if (drag.key) jump(drag.key);
      else scrub(e.clientX);
      drag = null;
    });
    track.addEventListener('lostpointercapture', () => { drag = null; });

    slider.addEventListener('keydown', e => {
      const moves = {ArrowLeft:-1, ArrowRight:1, ArrowDown:-1, ArrowUp:1, PageUp:fps, PageDown:-fps};
      if (!(e.key in moves) && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      stop();
      seek(e.key === 'Home' ? 0 : e.key === 'End' ? 1 : (frame + moves[e.key]) / frames);
    });
    const blocked = () => document.querySelector('dialog[open],.mast.menu-open');
    window.addEventListener('keydown', e => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || blocked()) return;
      if (e.target.closest?.('button,a,input,textarea,select,summary,[contenteditable],[role="slider"],[role="tab"],canvas,#armature,#playground')) return;
      const game = document.getElementById('playground')?.getBoundingClientRect();
      if (!playing && game && game.top < innerHeight * .67 && game.bottom > innerHeight * .33) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) togglePlay();
      } else if (e.key === '.' || e.key === ',') {
        e.preventDefault();
        if (!e.repeat) adjacent(e.key === '.' ? 1 : -1);
      } else if (['PageUp','PageDown','Home','End','ArrowUp','ArrowDown','Escape'].includes(e.key)) stop();
    });

    window.addEventListener('scroll', () => update(), {passive:true});
    window.addEventListener('wheel', stop, {passive:true});
    window.addEventListener('pointerdown', e => { if (!panel.contains(e.target)) stop(); }, {passive:true});
    document.addEventListener('focusin', e => { if (!panel.contains(e.target)) stop(); });
    document.addEventListener('visibilitychange', stop);
    window.addEventListener('resize', measure);
    window.addEventListener('load', measure);
    document.fonts?.ready.then(measure);
    new MutationObserver(translate).observe(root,{attributes:true, attributeFilter:['lang']});
    const observer = new ResizeObserver(measure);
    [document.body, header, ...sections].forEach(el => { if (el) observer.observe(el); });
    translate();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',mount,{once:true});
  else mount();
})();
