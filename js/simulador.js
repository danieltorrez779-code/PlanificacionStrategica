/* ==========================================================================
   Disney+ · Simulador e IA
   Paleta monocromática: blanco puro · gris plata · negro carbón
   - Selector de plan: Estándar / Premium / Ambos
   - Presets de precio (Actual, Moderada, Promo, Fuerte)
   - 3 tarjetas grandes "Antes vs. Después"
   - Gráfico de barras nativo en canvas (gris vs. blanco)
   - Recomendaciones IA con semáforo (verde/ámbar/coral conservados)
   ========================================================================== */
(function () {
  'use strict';

  var ELASTICIDAD = 1.0;
  var COSTOS_FIJOS_PCT = 0.5;

  var estado = {
    planElegido: 'Premium',
    presetActivo: 'actual',
    base: null
  };

  /* ---------- Formateadores ---------- */
  function dinero(v) {
    var s = v < 0 ? '-' : '';
    var a = Math.abs(v);
    if (a >= 1000) return s + '$' + (a / 1000).toFixed(2) + ' mil M';
    return s + '$' + a.toFixed(1) + ' M';
  }
  function precio(v) { return '$' + v.toFixed(2); }
  function millones(v) { return v.toFixed(1) + ' M'; }
  function pct(v) {
    if (Math.abs(v) < 0.05) return '0.0%';
    return (v > 0 ? '+' : '') + v.toFixed(1) + '%';
  }

  /* ---------- Base por plan ---------- */
  function obtenerBaseDelPlan(planElegido) {
    if (!planElegido || planElegido === 'todos') {
      return Disney.datos.resumen();
    }
    var ultimo = Disney.datos.obtenerPorPlan(planElegido);
    if (!ultimo) return Disney.datos.resumen();
    var calc = Disney.datos.calcular(ultimo);
    return {
      suscriptoresTotales: ultimo.suscriptores,
      precioPromedio: ultimo.precio,
      ingresosTotales: calc.ingresos,
      gananciaTotal: calc.ganancia,
      numeroRegistros: 1
    };
  }

  /* ---------- Presets ---------- */
  function obtenerPresets() {
    if (estado.planElegido === 'todos') {
      return [
        { id: 'actual',   label: 'Precio Actual',    nota: 'sin cambios', pct: 0 },
        { id: 'moderada', label: 'Subida moderada',  nota: '+10%',         pct: 10 },
        { id: 'promo',    label: 'Promoción',        nota: '-15%',         pct: -15 },
        { id: 'fuerte',   label: 'Subida fuerte',    nota: '+25%',         pct: 25 }
      ];
    }
    if (estado.planElegido === 'Premium') {
      return [
        { id: 'actual',   label: 'Precio Actual',   nota: '$18.99', precio: 18.99 },
        { id: 'moderada', label: 'Subida moderada', nota: '$20.99', precio: 20.99 },
        { id: 'promo',    label: 'Promoción',       nota: '$15.99', precio: 15.99 },
        { id: 'fuerte',   label: 'Subida fuerte',   nota: '$24.99', precio: 24.99 }
      ];
    }
    return [
      { id: 'actual',   label: 'Precio Actual',   nota: '$12.49', precio: 12.49 },
      { id: 'moderada', label: 'Subida moderada', nota: '$13.99', precio: 13.99 },
      { id: 'promo',    label: 'Promoción',       nota: '$10.99', precio: 10.99 },
      { id: 'fuerte',   label: 'Subida fuerte',   nota: '$15.99', precio: 15.99 }
    ];
  }
  function presetSeleccionado() {
    var lista = obtenerPresets();
    for (var i = 0; i < lista.length; i++) {
      if (lista[i].id === estado.presetActivo) return lista[i];
    }
    return lista[0];
  }

  /* ---------- Simulación ---------- */
  function calcularSimulacion() {
    var base = estado.base;
    var precioBase = base.precioPromedio;
    var preset = presetSeleccionado();

    var precioNuevo;
    if (estado.planElegido === 'todos') {
      precioNuevo = precioBase * (1 + (preset.pct || 0) / 100);
    } else {
      precioNuevo = preset.precio;
    }

    var cambioPrecioPct = precioBase > 0
      ? ((precioNuevo - precioBase) / precioBase) * 100
      : 0;

    var cambioSubsPct = -ELASTICIDAD * cambioPrecioPct;
    if (cambioSubsPct > 50)  cambioSubsPct = 50;
    if (cambioSubsPct < -70) cambioSubsPct = -70;

    var subsNuevos   = base.suscriptoresTotales * (1 + cambioSubsPct / 100);
    var ingresosNuevos = precioNuevo * subsNuevos;

    var costosBase = base.ingresosTotales - base.gananciaTotal;
    var fijos = costosBase * COSTOS_FIJOS_PCT;
    var variables = costosBase * (1 - COSTOS_FIJOS_PCT);
    var proporcion = base.suscriptoresTotales > 0 ? subsNuevos / base.suscriptoresTotales : 1;
    var costosNuevos = fijos + variables * proporcion;

    var gananciaNueva = ingresosNuevos - costosNuevos;

    return {
      precioBase: precioBase,
      precioNuevo: precioNuevo,
      cambioPrecioPct: cambioPrecioPct,
      subsBase: base.suscriptoresTotales,
      subsNuevos: subsNuevos,
      cambioSubsPct: cambioSubsPct,
      ingresoBase: base.ingresosTotales,
      ingresoSim: ingresosNuevos,
      costoBase: costosBase,
      costoSim: costosNuevos,
      gananciaBase: base.gananciaTotal,
      gananciaSim: gananciaNueva
    };
  }

  /* ---------- Render presets ---------- */
  function renderPresets() {
    var lista = obtenerPresets();
    var cont = document.getElementById('simPresets');
    var html = '';
    lista.forEach(function (p) {
      var activo = p.id === estado.presetActivo;
      html +=
        '<button type="button" class="sim-preset-btn' + (activo ? ' active' : '') + '" data-preset="' + p.id + '">' +
          '<span class="sim-preset-label">' + p.label + '</span>' +
          '<span class="sim-preset-nota">' + p.nota + '</span>' +
        '</button>';
    });
    cont.innerHTML = html;

    cont.querySelectorAll('.sim-preset-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        estado.presetActivo = btn.getAttribute('data-preset');
        renderPresets();
        render();
      });
    });
  }

  /* ---------- Render comparación ---------- */
  function renderComparacion(c) {
    var cont = document.getElementById('simCompare');

    var precioClase = c.cambioPrecioPct > 0 ? 'warn' : (c.cambioPrecioPct < 0 ? 'ok' : 'flat');
    var precioFlecha = c.cambioPrecioPct > 0 ? '▲' : (c.cambioPrecioPct < 0 ? '▼' : '•');

    var subsClase = c.cambioSubsPct > 0 ? 'up' : (c.cambioSubsPct < 0 ? 'down' : 'flat');
    var subsFlecha = c.cambioSubsPct > 0 ? '▲' : (c.cambioSubsPct < 0 ? '▼' : '•');

    var difGanancia = c.gananciaSim - c.gananciaBase;
    var ganClase = difGanancia > 0 ? 'up' : (difGanancia < 0 ? 'down' : 'flat');
    var ganFlecha = difGanancia > 0 ? '▲' : (difGanancia < 0 ? '▼' : '•');

    cont.innerHTML =
      '<div class="sim-compare-card glow-card" data-tilt>' +
        '<div class="sim-compare-label">Precio del Plan</div>' +
        '<div class="sim-compare-values">' +
          '<span class="sim-compare-before">' + precio(c.precioBase) + '</span>' +
          '<span class="sim-compare-after">' + precio(c.precioNuevo) + '</span>' +
        '</div>' +
        '<span class="sim-compare-delta ' + precioClase + '">' +
          precioFlecha + ' ' + pct(Math.abs(c.cambioPrecioPct)) +
        '</span>' +
      '</div>' +

      '<div class="sim-compare-card glow-card" data-tilt>' +
        '<div class="sim-compare-label">Personas Suscritas</div>' +
        '<div class="sim-compare-values">' +
          '<span class="sim-compare-before">' + millones(c.subsBase) + '</span>' +
          '<span class="sim-compare-after">' + millones(c.subsNuevos) + '</span>' +
        '</div>' +
        '<span class="sim-compare-delta ' + subsClase + '">' +
          subsFlecha + ' ' + pct(Math.abs(c.cambioSubsPct)) +
        '</span>' +
      '</div>' +

      '<div class="sim-compare-card glow-card" data-tilt>' +
        '<div class="sim-compare-label">Ganancia Libre al Mes</div>' +
        '<div class="sim-compare-values">' +
          '<span class="sim-compare-before">' + dinero(c.gananciaBase) + '</span>' +
          '<span class="sim-compare-after">' + dinero(c.gananciaSim) + '</span>' +
        '</div>' +
        '<span class="sim-compare-delta ' + ganClase + '">' +
          ganFlecha + ' ' + dinero(Math.abs(difGanancia)) +
        '</span>' +
      '</div>';

    initTiltForNewCards();
    initParticlesForNewCards();
  }

  function initTiltForNewCards() {
    var cards = document.querySelectorAll('.sim-compare-card[data-tilt]');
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
        var rx = ((y - cy) / cy) * -5;
        var ry = ((x - cx) / cx) * 5;
        card.style.transform = 'perspective(900px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) translateY(-4px)';
      });
      card.addEventListener('mouseleave', function () {
        card.style.transform = '';
      });
    });
  }

  function initParticlesForNewCards() {
    var cards = document.querySelectorAll('.sim-compare-card.glow-card');
    var isTouch = ('ontouchstart' in window);
    if (isTouch) return;
    cards.forEach(function (card) {
      if (card.dataset.particleInit === '1') return;
      card.dataset.particleInit = '1';
      card.addEventListener('mouseenter', function () {
        if (window.DisneyEffects && window.DisneyEffects.spawnParticles) {
          setTimeout(function () { window.DisneyEffects.spawnParticles(card); }, 100);
        }
      });
    });
  }

  /* ---------- Gráfico nativo en canvas (monocromático) ---------- */
  function renderGrafico(c) {
    var canvas = document.getElementById('graficoComparativo');
    if (!canvas) return;
    var wrap = canvas.parentElement;

    var W = wrap.clientWidth  || 600;
    var H = wrap.clientHeight || 220;
    if (W < 100) W = 600;
    if (H < 100) H = 220;

    var dpr = window.devicePixelRatio || 1;
    canvas.width  = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width  = W + 'px';
    canvas.style.height = H + 'px';

    var ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);

    var pad = { top: 34, right: 24, bottom: 40, left: 70 };
    var cw = W - pad.left - pad.right;
    var ch = H - pad.top - pad.bottom;

    var grupos = [
      { label: 'Ingresos', base: c.ingresoBase, sim: c.ingresoSim },
      { label: 'Costos',   base: c.costoBase,   sim: c.costoSim   },
      { label: 'Ganancia', base: c.gananciaBase, sim: c.gananciaSim }
    ];

    var maxVal = 0;
    grupos.forEach(function (g) {
      if (g.base > maxVal) maxVal = g.base;
      if (g.sim  > maxVal) maxVal = g.sim;
    });
    maxVal = maxVal * 1.20;
    if (maxVal <= 0) maxVal = 100;

    // Grid horizontal + labels del eje Y
    ctx.strokeStyle = 'rgba(255,255,255,.06)';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#8b95b2';
    ctx.font = '11px Inter, Segoe UI, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    var ySteps = 4;
    for (var i = 0; i <= ySteps; i++) {
      var y = pad.top + ch - (ch * i / ySteps);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(W - pad.right, y);
      ctx.stroke();
      var v = maxVal * i / ySteps;
      var lbl = v >= 1000 ? '$' + (v / 1000).toFixed(1) + ' mil M' : '$' + Math.round(v) + ' M';
      ctx.fillText(lbl, pad.left - 10, y);
    }

    // Barras: 3 grupos × 2 barras
    var groupW = cw / grupos.length;
    var barW = Math.min(56, groupW * 0.28);
    var barGap = barW * 0.25;
    var groupStart = (groupW - (barW * 2 + barGap)) / 2;

    grupos.forEach(function (g, idx) {
      var gx = pad.left + idx * groupW + groupStart;
      var values = [g.base, g.sim];
      values.forEach(function (v, j) {
        var bh = Math.max(2, (v / maxVal) * ch);
        var bx = gx + j * (barW + barGap);
        var by = pad.top + ch - bh;
        var radius = Math.min(6, barW / 2, bh / 2);

        var grad = ctx.createLinearGradient(0, by, 0, pad.top + ch);
        if (j === 0) {
          // Disney+ Hoy = gris neutro
          grad.addColorStop(0, '#5a5f68');
          grad.addColorStop(1, '#35383f');
        } else {
          // Tu Simulación = blanco / plata
          grad.addColorStop(0, '#ffffff');
          grad.addColorStop(1, '#c8cdd7');
        }
        ctx.fillStyle = grad;

        ctx.beginPath();
        ctx.moveTo(bx + radius, by);
        ctx.lineTo(bx + barW - radius, by);
        ctx.quadraticCurveTo(bx + barW, by, bx + barW, by + radius);
        ctx.lineTo(bx + barW, by + bh);
        ctx.lineTo(bx, by + bh);
        ctx.lineTo(bx, by + radius);
        ctx.quadraticCurveTo(bx, by, bx + radius, by);
        ctx.closePath();
        ctx.fill();

        // Valor sobre la barra
        var valTxt = v >= 1000
          ? '$' + (v / 1000).toFixed(2) + ' mil M'
          : '$' + Math.round(v) + ' M';
        ctx.fillStyle = j === 0 ? '#b0b0b8' : '#ffffff';
        ctx.font = '700 10.5px Inter, Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(valTxt, bx + barW / 2, by - 5);
      });

      // Label del grupo
      ctx.fillStyle = '#eef2ff';
      ctx.font = '700 12px Inter, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(g.label, pad.left + idx * groupW + groupW / 2, pad.top + ch + 12);
    });
  }

  /* ---------- Consejos IA ---------- */
  var REGLAS = [
    {
      id: 'neutro', nivel: 'ok',
      test: function (c) { return Math.abs(c.cambioPrecioPct) < 1; },
      titulo: 'Situación actual sin cambios',
      texto: 'El precio sigue igual, así que nada cambia. Prueba otra opción de precio para ver qué pasaría con el dinero y los clientes.',
      formula: 'SI Precio = Antes → SITUACIÓN ACTUAL'
    },
    {
      id: 'fuga', nivel: 'danger',
      test: function (c) { return c.cambioPrecioPct > 15 && c.cambioSubsPct < -10; },
      titulo: 'Subida muy agresiva: pierdes muchos clientes',
      texto: 'Subir tanto el precio hace que mucha gente cancele. Aunque cobras más por persona, la base de clientes se reduce demasiado. Mejor subir poco a poco.',
      formula: 'SI Subida > +15% Y Clientes bajan > -10% → ALERTA'
    },
    {
      id: 'gananciaCae', nivel: 'danger',
      test: function (c) { return c.gananciaSim < c.gananciaBase * 0.95; },
      titulo: 'Con este precio ganas menos dinero',
      texto: 'La ganancia libre baja más de un 5% comparada con la actual. Los gastos no se reducen lo suficiente como para compensar, así que no conviene.',
      formula: 'SI Ganancia Sim < Ganancia Actual × 0.95 → NO CONVIENE'
    },
    {
      id: 'promocion', nivel: 'warn',
      test: function (c) { return c.cambioPrecioPct < -5 && c.gananciaSim >= c.gananciaBase * 0.95; },
      titulo: 'Promoción: bajas el precio',
      texto: 'Bajar el precio trae más gente, pero cada cliente paga menos. Por ahora la ganancia aguanta, así que la promoción parece rentable a corto plazo.',
      formula: 'SI ΔPrecio < -5% Y Ganancia no cae más de 5% → REVISAR'
    },
    {
      id: 'escalar', nivel: 'ok',
      test: function (c) { return (c.gananciaSim - c.gananciaBase) > c.gananciaBase * 0.05; },
      titulo: 'Excelente: ganas más con este precio',
      texto: 'La ganancia libre sube más del 5%. Este cambio funciona muy bien: cobras mejor sin perder demasiados clientes.',
      formula: 'SI Ganancia sube > +5% → APLICAR'
    },
    {
      id: 'moderado', nivel: 'ok',
      test: function (c) {
        return c.cambioPrecioPct > 0 && c.cambioPrecioPct <= 15 && c.gananciaSim >= c.gananciaBase;
      },
      titulo: 'Subida moderada: buen equilibrio',
      texto: 'Subir el precio un poco aumenta el ingreso por cliente sin espantar demasiada gente. La ganancia sube o se mantiene.',
      formula: 'SI 0% < ΔPrecio ≤ +15% Y Ganancia no baja → BUENA IDEA'
    }
  ];

  function renderConsejos(c) {
    var activas = REGLAS.filter(function (r) { return r.test(c); });
    var orden = { danger: 0, warn: 1, ok: 2 };
    activas.sort(function (a, b) { return orden[a.nivel] - orden[b.nivel]; });

    document.getElementById('contadorConsejos').textContent =
      activas.length + (activas.length === 1 ? ' consejo' : ' consejos');

    var lista = document.getElementById('listaConsejos');
    if (!activas.length) {
      lista.innerHTML = '<div class="ai-empty">Sin consejos por ahora. Prueba otra opción de precio.</div>';
      return;
    }

    var html = '';
    activas.forEach(function (r) {
      var etiqueta = r.nivel === 'danger' ? 'Peligro'
                   : r.nivel === 'warn'   ? 'Precaución'
                   :                         'Buena idea';
      html +=
        '<div class="ai-card ' + r.nivel + '">' +
          '<div class="ai-head">' +
            '<span class="ai-tag">' + etiqueta + '</span>' +
            '<span class="ai-title">' + r.titulo + '</span>' +
          '</div>' +
          '<div class="ai-text">' + r.texto + '</div>' +
          '<div class="ai-formula-sub">' + r.formula + '</div>' +
        '</div>';
    });
    lista.innerHTML = html;
  }

  /* ---------- Render global ---------- */
  function render() {
    if (!estado.base) return;
    var c = calcularSimulacion();
    renderComparacion(c);
    renderGrafico(c);
    renderConsejos(c);
  }

  /* ---------- Cambio de plan ---------- */
  function cambiarPlan(nuevoPlan) {
    estado.planElegido = nuevoPlan;
    estado.presetActivo = 'actual';
    estado.base = obtenerBaseDelPlan(nuevoPlan);

    document.querySelectorAll('.sim-plan-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-plan') === nuevoPlan);
    });

    renderPresets();
    render();
  }

  /* ---------- Init ---------- */
  function init() {
    estado.planElegido = 'Premium';
    estado.base = obtenerBaseDelPlan('Premium');

    if (!estado.base || estado.base.numeroRegistros === 0) {
      document.getElementById('simCompare').innerHTML =
        '<div class="ai-empty" style="grid-column:1/-1;">Todavía no hay registros.<br><a href="datos.html" style="color:#ffffff;text-decoration:underline;">Registra el primer plan →</a></div>';
      document.getElementById('listaConsejos').innerHTML =
        '<div class="ai-empty">El simulador necesita datos para funcionar.</div>';
      return;
    }

    document.querySelectorAll('.sim-plan-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        cambiarPlan(btn.getAttribute('data-plan'));
      });
    });

    renderPresets();
    render();

    // Redraw del gráfico al redimensionar
    var resizeTimer = null;
    window.addEventListener('resize', function () {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (estado.base) renderGrafico(calcularSimulacion());
      }, 180);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();