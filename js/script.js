/* Анимации: cinematic scroll reveal, сравнение фотографий, появление секций, мобильное меню. */


    (() => {
      const header = document.getElementById('siteHeader');
      const projects = document.getElementById('projects');
      const copy = projects.querySelector('.projects-copy');
      const gallery = projects.querySelector('.project-gallery');
      const menuToggle = document.getElementById('menuToggle');
      const mobilePanel = document.getElementById('mobilePanel');
      const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
      const clamp = value => Math.max(0, Math.min(1, value));
      // A smooth, symmetric scroll-bound reveal, not a timeline and not scroll-jacking.
      // Layering comes from CSS sticky + document flow, so the scroll feels native.
      const progressOf = (elementTop, viewportHeight, distance) =>
        clamp((viewportHeight * .91 - elementTop) / distance);
      let raf = 0;

      const update = () => {
        if (document.body.classList.contains('search-open')) { raf = 0; return; }
        const viewportHeight = window.innerHeight;
        const sheetTop = projects.getBoundingClientRect().top;
        const headerBottom = header.querySelector('.nav-shell').getBoundingClientRect().bottom;
        // Header switches only when the light sheet has moved behind the glass.
        header.classList.toggle('is-light', sheetTop <= headerBottom + 4);

        if (!motionPreference.matches) {
          const sheetProgress = clamp((viewportHeight - sheetTop) / (viewportHeight * .7));
          // The rounding softly dissolves as the sheet reaches the top, then stays flat.
          projects.style.setProperty('--sheet-radius', `${Math.round(22 * (1 - sheetProgress))}px`);
          const copyTop = sheetTop + copy.offsetTop;
          const galleryTop = sheetTop + gallery.offsetTop;
          // Headline precedes the photo by a small spatial delay (~10% viewport).
          const copyProgress = progressOf(copyTop, viewportHeight, viewportHeight * .38);
          const imageProgress = progressOf(galleryTop + viewportHeight * .10, viewportHeight, viewportHeight * .40);
          projects.style.setProperty('--copy-alpha', (0.12 + 0.88 * copyProgress).toFixed(3));
          projects.style.setProperty('--image-alpha', (0.10 + 0.90 * imageProgress).toFixed(3));
          projects.style.setProperty('--copy-offset', `${(36 * (1 - copyProgress)).toFixed(1)}px`);
          projects.style.setProperty('--image-offset', `${(46 * (1 - imageProgress)).toFixed(1)}px`);
        }
        raf = 0;
      };
      const onScroll = () => {
        if (document.body.classList.contains('search-open')) return;
        if (!raf) raf = requestAnimationFrame(update);
      };
      if (!motionPreference.matches) document.documentElement.classList.add('scroll-motion');
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });
      motionPreference.addEventListener('change', () => {
        const disabled = motionPreference.matches;
        document.documentElement.classList.toggle('scroll-motion', !disabled);
        if (disabled) {
          ['--sheet-radius','--copy-alpha','--image-alpha','--copy-offset','--image-offset']
            .forEach(key => projects.style.removeProperty(key));
        }
        onScroll();
      });
      update();

      function closeMenu() {
        header.classList.remove('menu-visible');
        menuToggle.setAttribute('aria-expanded', 'false');
        menuToggle.setAttribute('aria-label', 'Відкрити меню');
        mobilePanel.inert = true;
      }
      menuToggle.addEventListener('click', () => {
        if (header.classList.contains('menu-visible')) { closeMenu(); return; }
        header.classList.add('menu-visible');
        menuToggle.setAttribute('aria-expanded', 'true');
        menuToggle.setAttribute('aria-label', 'Закрити меню');
        mobilePanel.inert = false;
      });
      mobilePanel.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMenu));
      document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
      document.addEventListener('pointerdown', e => { if (!header.contains(e.target)) closeMenu(); });
    })();
  


    (() => {
      const input = document.getElementById('compareRange');
      const stage = document.getElementById('comparison');
      const reset = document.getElementById('resetComparison');
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
      let target = Number(input.value);
      let displayed = target;
      let velocity = 0;
      let frame = 0;
      let lastTime = 0;
      const omega = 2 / 0.048; // 48 ms critically damped response; no bouncy overshoot

      // A SINGLE value positions the image clip, line and round handle together.
      function paint(value) {
        stage.style.setProperty('--compare', value.toFixed(3) + '%');
      }

      function animate(now) {
        frame = 0;
        const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
        lastTime = now;

        // Analytic, time-step-independent critically damped spring. Carry velocity
        // through direction changes instead of restarting an easing on each input.
        const offset = displayed - target;
        const c = velocity + omega * offset;
        const decay = Math.exp(-omega * dt);
        displayed = target + (offset + c * dt) * decay;
        velocity = (velocity - omega * c * dt) * decay;

        if (displayed < 0 || displayed > 100) {
          displayed = Math.max(0, Math.min(100, displayed));
          velocity = 0;
        }

        if (Math.abs(target - displayed) < 0.025 && Math.abs(velocity) < 0.6) {
          displayed = target;
          velocity = 0;
          paint(displayed);
          return;
        }
        paint(displayed);
        frame = requestAnimationFrame(animate);
      }

      function finishImmediately() {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        velocity = 0;
        lastTime = 0;
        displayed = target;
        paint(displayed);
      }

      function setCompare(value) {
        target = Math.max(0, Math.min(100, Number(value)));
        input.setAttribute('aria-valuetext', Math.round(target) + ' відсотків фото до');
        if (reducedMotion.matches) finishImmediately();
        else if (!frame) {
          lastTime = performance.now();
          frame = requestAnimationFrame(animate);
        }
      }

      input.addEventListener('input', () => setCompare(input.value));
      reset.addEventListener('click', () => { input.value = '50'; setCompare(50); });
      reducedMotion.addEventListener('change', () => {
        if (reducedMotion.matches) finishImmediately();
      });
      paint(displayed);
      input.setAttribute('aria-valuetext', Math.round(target) + ' відсотків фото до');
    })();
  


    
    (() => {
      const root = document.querySelector('.history-section');
      const items = root ? Array.from(root.querySelectorAll('.history-appear')) : [];
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (!items.length || reduced.matches || !('IntersectionObserver' in window)) return;
      document.documentElement.classList.add('history-motion');
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }, { rootMargin: '0px 0px -5% 0px', threshold: 0.10 });
      items.forEach(item => observer.observe(item));
      reduced.addEventListener('change', () => {
        if (reduced.matches) {
          observer.disconnect();
          document.documentElement.classList.remove('history-motion');
        }
      });
    })();
  


    
    (() => {
      const section = document.querySelector('.people-section');
      const items = section ? [...section.querySelectorAll('.people-reveal')] : [];
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (!items.length || reduced.matches || !('IntersectionObserver' in window)) return;
      document.documentElement.classList.add('people-motion');
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }, { rootMargin: '0px 0px -5% 0px', threshold: 0.10 });
      items.forEach(item => observer.observe(item));
      reduced.addEventListener('change', () => {
        if (reduced.matches) {
          observer.disconnect();
          document.documentElement.classList.remove('people-motion');
        }
      });
    })();
  


    
    (() => {
      const section = document.querySelector('.life-section');
      const items = section ? [...section.querySelectorAll('.life-appear')] : [];
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (!items.length || reduced.matches || !('IntersectionObserver' in window)) return;
      document.documentElement.classList.add('life-motion');
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }, { rootMargin: '0px 0px -5% 0px', threshold: 0.09 });
      items.forEach(item => observer.observe(item));
      reduced.addEventListener('change', () => {
        if (reduced.matches) {
          observer.disconnect();
          document.documentElement.classList.remove('life-motion');
        }
      });
    })();
  



(() => {
  const section = document.getElementById('cooperation');
  if (!section || new URLSearchParams(location.search).has('story')) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches || !('IntersectionObserver' in window)) return;
  section.classList.add('cooperation-motion');
  const entries = section.querySelectorAll('.cooperation-reveal');
  const observer = new IntersectionObserver(items => {
    items.forEach(item => {
      if (!item.isIntersecting) return;
      item.target.classList.add('is-visible');
      observer.unobserve(item.target);
    });
  }, {threshold:0.08,rootMargin:'0px 0px -20px 0px'});
  entries.forEach(node => observer.observe(node));
  reduced.addEventListener('change', e => {
    if (e.matches) { section.classList.remove('cooperation-motion'); observer.disconnect(); }
  });
})();
