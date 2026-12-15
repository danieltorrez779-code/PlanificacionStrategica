/* ==========================================================================
   Disney+ · Efectos cinematográficos
   Paleta monocromática: blanco puro, plata, negro carbón
   - Navbar glassmorphism transparente arriba + .scrolled
   - Video con parallax fluido (requestAnimationFrame)
   - Bucle nativo limpio del video
   - Fondo atmosférico para páginas internas (nebulosa + partículas plata/blanco)
   - Animación palabra por palabra (wordFadeIn)
   - Botones magnéticos + onda de luz blanca
   - Tarjetas .glow-card con borde blanco/plata + 3D tilt + partículas
   - Indicador de scroll que se oculta
   - Menú hamburguesa móvil
   ========================================================================== */
(function () {
  'use strict';

  /* ---------------- 1. Navbar con estado .scrolled ---------------- */
  function initNavScroll() {
    var topbar = document.querySelector('.topbar');
    if (!topbar) return;
    var ticking = false;
    function apply() {
      if (window.scrollY > 30) topbar.classList.add('scrolled');
      else topbar.classList.remove('scrolled');
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { requestAnimationFrame(apply); ticking = true; }
    }, { passive: true });
    apply();
  }

  /* ---------------- 2. Parallax del video (rAF) ---------------- */
  function initParallax() {
    var video = document.querySelector('.hero-video');
    if (!video) return;
    var ticking = false;
    function apply() {
      var maxScroll = window.innerHeight * 0.8;
      var y = Math.min(window.scrollY, maxScroll);
      video.style.transform = 'translate3d(0,' + (y * 0.35).toFixed(2) + 'px,0) scale(1.15)';
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { requestAnimationFrame(apply); ticking = true; }
    }, { passive: true });
    apply();
  }

  /* ---------------- 3. Bucle nativo del video ---------------- */
  function initVideoLoop() {
    var video = document.querySelector('.hero-video');
    if (!video) return;
    video.loop = true;
    video.muted = true;
    video.playsInline = true;
    video.play().catch(function () {});
  }

  /* ---------------- 4. Fondo atmosférico monocromático ----------------
     Solo se activa en planes.html, datos.html y simulador.html
     (las que NO tienen .hero / .landing con video).
     Añade:
       - clase .internal-page al body
       - capa .internal-nebula (radiales plata/blanco animados)
       - canvas .internal-particles-canvas con chispas blancas/plata
     ========================================================================== */
  function initInternalAtmosphere() {
    if (document.querySelector('.hero, .landing')) return;

    document.body.classList.add('internal-page');

    // 1) Nebulosa (radiales animados plata/blanco)
    var nebula = document.createElement('div');
    nebula.className = 'internal-nebula';
    nebula.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(nebula, document.body.firstChild);

    // 2) Canvas de partículas
    var canvas = document.createElement('canvas');
    canvas.className = 'internal-particles-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(canvas, nebula.nextSibling);

    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var particles = [];
    var w = 0, h = 0;
    var rafId = null;
    var running = true;

    function resize() {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resize);
    resize();

    function Particle() { this.reset(); }
    Particle.prototype.reset = function () {
      this.x = Math.random() * w;
      this.y = Math.random() * h;
      this.r = Math.random() * 1.6 + 0.4;
      this.vx = (Math.random() - 0.5) * 0.15;
      this.vy = -Math.random() * 0.2 - 0.04;
      this.alpha = Math.random() * 0.5 + 0.15;
      // Paleta monocromática: blanco puro y plata
      this.color = Math.random() > 0.55 ? '#ffffff' : '#c8cdd7';
      this.twinkle = Math.random() * Math.PI * 2;
    };
    Particle.prototype.update = function () {
      this.x += this.vx;
      this.y += this.vy;
      this.twinkle += 0.015;
      this.alpha = 0.15 + (Math.sin(this.twinkle) * 0.5 + 0.5) * 0.5;
      if (this.y < -10 || this.x < -10 || this.x > w + 10) this.reset();
    };
    Particle.prototype.draw = function () {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
      ctx.fillStyle = this.color;
      ctx.globalAlpha = this.alpha;
      ctx.shadowColor = this.color;
      ctx.shadowBlur = 8;
      ctx.fill();
    };

    var count = window.innerWidth < 760 ? 28 : 55;
    for (var i = 0; i < count; i++) particles.push(new Particle());

    function loop() {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < particles.length; i++) {
        particles[i].update();
        particles[i].draw();
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      rafId = requestAnimationFrame(loop);
    }
    loop();

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        running = false;
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      } else if (!running) {
        running = true;
        loop();
      }
    });
  }

  /* ---------------- 5. Animación palabra por palabra ---------------- */
  function initWordFade() {
    var targets = document.querySelectorAll('[data-wordfade]');
    targets.forEach(function (el) {
      if (el.querySelector('.word-fade')) return;
      var originalChildren = Array.prototype.slice.call(el.childNodes);
      el.innerHTML = '';
      var idx = 0;
      originalChildren.forEach(function (node) {
        if (node.nodeType === Node.TEXT_NODE) {
          var parts = node.textContent.split(/(\s+)/);
          parts.forEach(function (w) {
            if (!w) return;
            if (/^\s+$/.test(w)) {
              el.appendChild(document.createTextNode(' '));
              return;
            }
            var span = document.createElement('span');
            span.className = 'word-fade';
            span.style.animationDelay = (0.10 + idx * 0.11).toFixed(2) + 's';
            span.textContent = w;
            el.appendChild(span);
            idx++;
          });
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          var cloned = node.cloneNode(true);
          cloned.classList.add('word-fade');
          cloned.style.animationDelay = (0.10 + idx * 0.11).toFixed(2) + 's';
          el.appendChild(cloned);
          idx++;
        }
      });
    });
  }

  /* ---------------- 6. Botones magnéticos ---------------- */
  function initMagnetic() {
    var buttons = document.querySelectorAll('.magnetic');
    var isTouch = ('ontouchstart' in window);
    if (isTouch) return;
    buttons.forEach(function (btn) {
      btn.addEventListener('mousemove', function (e) {
        var rect = btn.getBoundingClientRect();
        var cx = rect.left + rect.width / 2;
        var cy = rect.top + rect.height / 2;
        var dx = (e.clientX - cx) * 0.28;
        var dy = (e.clientY - cy) * 0.32;
        btn.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
      });
      btn.addEventListener('mouseleave', function () {
        btn.style.transform = '';
      });
    });
  }

  /* ---------------- 7. Efecto 3D Tilt ---------------- */
  function initTilt() {
    var cards = document.querySelectorAll('[data-tilt]');
    var isTouch = ('ontouchstart' in window);
    if (isTouch) return;
    cards.forEach(function (card) {
      if (card.dataset.tiltInit === '1') return;
      card.dataset.tiltInit = '1';
      card.addEventListener('mousemove', function (e) {
        var rect = card.getBoundingClientRect();
        var x = e.clientX - rect.left;
        var y = e.clientY - rect.top;
        var cx = rect.width / 2;
        var cy = rect.height / 2;
        var rx = ((y - cy) / cy) * -6;
        var ry = ((x - cx) / cx) * 6;
        card.style.transform = 'perspective(900px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) translateY(-4px)';
      });
      card.addEventListener('mouseleave', function () {
        card.style.transform = '';
      });
    });
  }

  /* ---------------- 8. Partículas al hover ---------------- */
  function spawnParticles(card) {
    if (!card) return;
    var count = 9;
    for (var i = 0; i < count; i++) {
      (function (delay) {
        setTimeout(function () {
          if (!card.parentNode) return;
          var p = document.createElement('span');
          p.className = 'glow-particle';
          p.style.left = (15 + Math.random() * 70) + '%';
          p.style.top  = (20 + Math.random() * 60) + '%';
          var dx = (Math.random() * 40 - 20).toFixed(1) + 'px';
          var dy = (-40 - Math.random() * 40).toFixed(1) + 'px';
          p.style.setProperty('--dx', dx);
          p.style.setProperty('--dy', dy);
          card.appendChild(p);
          setTimeout(function () {
            if (p.parentNode) p.parentNode.removeChild(p);
          }, 1500);
        }, delay);
      })(i * 70);
    }
  }

  function initParticleHover() {
    var cards = document.querySelectorAll('.glow-card');
    var isTouch = ('ontouchstart' in window);
    if (isTouch) return;
    cards.forEach(function (card) {
      if (card.dataset.particleInit === '1') return;
      card.dataset.particleInit = '1';
      var hoverTimeout = null;
      card.addEventListener('mouseenter', function () {
        if (hoverTimeout) clearTimeout(hoverTimeout);
        hoverTimeout = setTimeout(function () { spawnParticles(card); }, 120);
      });
      card.addEventListener('mouseleave', function () {
        if (hoverTimeout) clearTimeout(hoverTimeout);
      });
    });
  }

  /* ---------------- 9. Indicador de scroll que se oculta ---------------- */
  function initScrollIndicator() {
    var ind = document.querySelector('.scroll-indicator');
    if (!ind) return;
    window.addEventListener('scroll', function () {
      if (window.scrollY > 60) ind.classList.add('hidden');
      else ind.classList.remove('hidden');
    }, { passive: true });
  }

  /* ---------------- 10. Menú móvil hamburguesa ---------------- */
  function initMobileMenu() {
    var toggle = document.querySelector('.nav-toggle');
    var nav = document.querySelector('.nav');
    if (!toggle || !nav) return;
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      toggle.classList.toggle('active', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        toggle.classList.remove('active');
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ---------------- 11. Reveal on scroll ---------------- */
  function initReveal() {
    var targets = document.querySelectorAll('[data-reveal]');
    if (!targets.length || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    targets.forEach(function (el) { io.observe(el); });
  }

  /* ---------------- Init ---------------- */
  function init() {
    initNavScroll();
    initParallax();
    initVideoLoop();
    initInternalAtmosphere();
    initWordFade();
    initMagnetic();
    initTilt();
    initParticleHover();
    initScrollIndicator();
    initMobileMenu();
    initReveal();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.DisneyEffects = { init: init, spawnParticles: spawnParticles };
})();