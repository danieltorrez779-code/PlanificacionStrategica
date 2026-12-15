/* ==========================================================================
   Disney+ · Historial de Tarifas
   - Periodos por AÑO simple (2023, 2024, 2025, 2026…)
   - Historial real precargado (2023 → 2026)
   - Validación de tarifa comercial ($6.99 – $24.99)
   - Suscriptores ajustados por elasticidad (-8% subs / +10% precio)
   - Costos: 50% fijos + 50% variables (se adaptan a los suscriptores)
   - Renombra automáticamente "Trimestre Actual" → "2026" (legacy)
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- Constantes ---------- */
  var RANGO_TARIFA_MIN = 6.99;
  var RANGO_TARIFA_MAX = 24.99;
  var ELASTICIDAD = -0.8;   // -8% clientes por cada +10% de precio
  var COSTOS_FIJOS_PCT = 0.5;
  var ANIO_MIN = 2000;
  var ANIO_MAX = 2100;

  var DEFAULTS_POR_PLAN = {
    'Estándar': { suscriptores: 65.0, costos: 375.0 },
    'Premium':  { suscriptores: 60.0, costos: 525.0 }
  };

  /* ---------- Historial real precargado (años limpios) ---------- */
  var HISTORICOS = [
    {
      periodo: '2023',
      plan: 'Estándar',
      precio: 10.99,
      suscriptores: 45.0,
      costos: 260.0,
      createdAt: 100
    },
    {
      periodo: '2024',
      plan: 'Estándar',
      precio: 11.99,
      suscriptores: 52.0,
      costos: 300.0,
      createdAt: 200
    },
    {
      periodo: '2025',
      plan: 'Premium',
      precio: 15.99,
      suscriptores: 50.0,
      costos: 437.5,
      createdAt: 300
    }
    // Los registros de 2026 (Estándar $12.49 y Premium $18.99)
    // vienen de storage.js con createdAt 1000 y 2000, y se renombran
    // automáticamente de "Trimestre Actual" a "2026".
  ];

  /* ---------- Mapa de periodos legacy → año limpio ---------- */
  var MAPA_PERIODOS = {
    'Trimestre Actual': '2026',
    '2023 Q1': '2023',
    '2023 Q2': '2023',
    '2023 Q3': '2023',
    '2023 Q4': '2023',
    '2024 Q1': '2024',
    '2024 Q2': '2024',
    '2024 Q3': '2024',
    '2024 Q4': '2024',
    '2025 Q1': '2025',
    '2025 Q2': '2025',
    '2025 Q3': '2025',
    '2025 Q4': '2025',
    '2026 Q1': '2026',
    '2026 Q2': '2026',
    '2026 Q3': '2026',
    '2026 Q4': '2026',
    'Q1 2023': '2023',
    'Q2 2023': '2023',
    'Q1 2024': '2024',
    'Q2 2024': '2024',
    'Q1 2025': '2025',
    'Q2 2025': '2025',
    'Q1 2026': '2026',
    'Q2 2026': '2026'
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

  function clasePlan(plan) {
    if (plan === 'Premium') return 'badge-plan badge-plan-prm';
    if (plan === 'Estándar') return 'badge-plan badge-plan-std';
    return 'badge-plan badge-plan-otr';
  }

  /* ============================================================
     NORMALIZAR PERIODOS LEGACY → AÑOS LIMPIOS
     Reemplaza "Trimestre Actual" → "2026", "2023 Q1" → "2023", etc.
     Preserva el createdAt para mantener el orden correcto.
     ============================================================ */
  function normalizarPeriodos() {
    var all = Disney.datos.obtenerTodos();
    var cambios = [];

    all.forEach(function (r) {
      var mapped = MAPA_PERIODOS[r.periodo];
      if (mapped && mapped !== r.periodo) {
        cambios.push({ original: r, nuevoPeriodo: mapped });
      }
    });

    if (!cambios.length) return;

    cambios.forEach(function (c) {
      var r = c.original;
      Disney.datos.eliminar(r.id);
      Disney.datos.agregar({
        periodo: c.nuevoPeriodo,
        plan: r.plan,
        precio: r.precio,
        suscriptores: r.suscriptores,
        suscriptoresAnteriores: r.suscriptoresAnteriores,
        costos: r.costos,
        etiqueta: r.etiqueta,
        createdAt: r.createdAt
      });
    });
  }

  /* ============================================================
     SEED: precargar historial real (2023 → 2025)
     Solo si aún no existen registros marcados como "Histórico".
     ============================================================ */
  function seedHistorical() {
    var all = Disney.datos.obtenerTodos();
    var alreadySeeded = all.some(function (r) {
      return r.etiqueta === 'Histórico';
    });
    if (alreadySeeded) return;

    HISTORICOS.forEach(function (h) {
      Disney.datos.agregar({
        periodo: h.periodo,
        plan: h.plan,
        precio: h.precio,
        suscriptores: h.suscriptores,
        suscriptoresAnteriores: null,
        costos: h.costos,
        etiqueta: 'Histórico',
        createdAt: h.createdAt
      });
    });
  }

  /* ============================================================
     VALIDACIÓN: tarifa comercial real ($6.99 - $24.99)
     ============================================================ */
  function validarTarifa(precioV) {
    if (!isFinite(precioV) || precioV <= 0) {
      return { ok: false, msg: 'La tarifa debe ser un número mayor a 0.' };
    }
    if (precioV < RANGO_TARIFA_MIN || precioV > RANGO_TARIFA_MAX) {
      return {
        ok: false,
        msg: 'Tarifa fuera de rango comercial real (USD 6.99 - 24.99). Para probar escenarios extremos, ve al Simulador IA.'
      };
    }
    return { ok: true };
  }

  /* ============================================================
     VALIDACIÓN: año (2000 - 2100)
     ============================================================ */
  function validarAnio(anioTxt) {
    var anio = parseInt(anioTxt, 10);
    if (!isFinite(anio) || anio < ANIO_MIN || anio > ANIO_MAX) {
      return { ok: false, msg: 'El año debe estar entre 2000 y 2100.' };
    }
    return { ok: true, anio: anio };
  }

  /* ============================================================
     ELASTICIDAD: ajusta suscriptores vs. precio anterior
     - +10% precio → -8% subs
     - -10% precio → +8% subs
     ============================================================ */
  function calcularSuscriptores(prev, precioNuevo, plan) {
    if (!prev) {
      return DEFAULTS_POR_PLAN[plan].suscriptores;
    }
    var cambioPct = ((precioNuevo - prev.precio) / prev.precio) * 100;
    var nuevosSubs = prev.suscriptores * (1 + (cambioPct * ELASTICIDAD) / 100);
    if (nuevosSubs < 0) nuevosSubs = 0;
    return Math.round(nuevosSubs * 10) / 10;
  }

  /* ============================================================
     COSTOS: 50% fijos + 50% variables (proporcional a subs)
     ============================================================ */
  function calcularCostos(prev, nuevosSubs, plan) {
    var costosBase = prev ? prev.costos : DEFAULTS_POR_PLAN[plan].costos;
    var subsBase = prev ? prev.suscriptores : DEFAULTS_POR_PLAN[plan].suscriptores;
    if (subsBase <= 0) return costosBase;
    var proporcion = nuevosSubs / subsBase;
    var costos = costosBase * COSTOS_FIJOS_PCT + costosBase * (1 - COSTOS_FIJOS_PCT) * proporcion;
    return Math.round(costos * 10) / 10;
  }

  /* ============================================================
     TABLA
     ============================================================ */
  function renderTabla() {
    var filas = Disney.datos.conTendencia();
    var tbody = document.querySelector('#tablaDatos tbody');
    var meta  = document.getElementById('metaTabla');

    meta.textContent = filas.length + ' registros · el más reciente primero';

    if (!filas.length) {
      tbody.innerHTML = '<tr><td colspan="9"><div class="empty"><strong>Sin registros</strong>Usa el botón "Restaurar datos históricos" para empezar.</div></td></tr>';
      return;
    }

    var html = '';
    filas.forEach(function (r) {
      var flecha, claseTrend, textoCambio;
      if (r.tendencia === 'subio') {
        flecha = '▲'; claseTrend = 'trend up';
        textoCambio = '+' + Math.abs(r.cambioPorcentaje).toFixed(1) + '%' +
                      ' <small style="opacity:.7;">(' + Math.abs(r.cambioAbsoluto).toFixed(1) + ' M)</small>';
      } else if (r.tendencia === 'bajo') {
        flecha = '▼'; claseTrend = 'trend down';
        textoCambio = '-' + Math.abs(r.cambioPorcentaje).toFixed(1) + '%' +
                      ' <small style="opacity:.7;">(' + Math.abs(r.cambioAbsoluto).toFixed(1) + ' M)</small>';
      } else {
        flecha = '→'; claseTrend = 'trend flat';
        textoCambio = 'estable';
      }
      var ganCls = r.ganancia < 0 ? 'neg' : 'pos';

      html += '<tr>' +
        '<td class="strong">' + r.periodo + '</td>' +
        '<td><span class="' + clasePlan(r.plan) + '">' + r.plan + '</span></td>' +
        '<td class="num">' + precio(r.precio) + '</td>' +
        '<td class="num">' + millones(r.suscriptores) + '</td>' +
        '<td class="num">' + dinero(r.costos) + '</td>' +
        '<td class="num">' + dinero(r.ingresos) + '</td>' +
        '<td class="num ' + ganCls + '">' + dinero(r.ganancia) + '</td>' +
        '<td><span class="' + claseTrend + '">' + flecha + ' ' + textoCambio + '</span></td>' +
        '<td><button type="button" class="btn btn-danger btn-sm btn-icon" data-eliminar="' + r.id + '" title="Eliminar">✕</button></td>' +
      '</tr>';
    });
    tbody.innerHTML = html;
  }

  /* ============================================================
     MENSAJE
     ============================================================ */
  var timerMsg = null;
  function mostrarMensaje(texto, esError) {
    var el = document.getElementById('formMsg');
    el.textContent = texto;
    el.classList.toggle('error', !!esError);
    if (timerMsg) clearTimeout(timerMsg);
    if (texto) {
      var timeout = esError ? 6000 : 4000;
      timerMsg = setTimeout(function () {
        el.textContent = '';
        el.classList.remove('error');
      }, timeout);
    }
  }

  /* ============================================================
     GUARDAR
     ============================================================ */
  function manejarGuardar(e) {
    e.preventDefault();

    var periodoRaw = document.getElementById('periodo').value.trim();
    var plan       = document.getElementById('plan').value;
    var precioV    = parseFloat(document.getElementById('precio').value);

    if (!periodoRaw) {
      mostrarMensaje('Indica el año.', true);
      return;
    }

    var vAnio = validarAnio(periodoRaw);
    if (!vAnio.ok) {
      mostrarMensaje(vAnio.msg, true);
      return;
    }

    if (!plan) {
      mostrarMensaje('Elige un plan.', true);
      return;
    }

    var validacion = validarTarifa(precioV);
    if (!validacion.ok) {
      mostrarMensaje(validacion.msg, true);
      return;
    }

    // Registro anterior del mismo plan (más reciente)
    var prev = Disney.datos.obtenerPorPlan(plan);

    // Elasticidad + costos automáticos
    var nuevosSubs   = calcularSuscriptores(prev, precioV, plan);
    var nuevosCostos = calcularCostos(prev, nuevosSubs, plan);

    Disney.datos.agregar({
      periodo: String(vAnio.anio),
      plan: plan,
      precio: precioV,
      suscriptores: nuevosSubs,
      suscriptoresAnteriores: null,
      costos: nuevosCostos,
      etiqueta: 'Reporte'
    });

    e.target.reset();
    renderTabla();

    // Mensaje de éxito con resumen de elasticidad
    var msg = '✓ Tarifa guardada.';
    if (prev) {
      var cambioPrecioPct = ((precioV - prev.precio) / prev.precio) * 100;
      var cambioSubsPct = ((nuevosSubs - prev.suscriptores) / prev.suscriptores) * 100;
      var signoPrecio = cambioPrecioPct >= 0 ? '+' : '';
      var signoSubs = cambioSubsPct >= 0 ? '+' : '';
      msg += ' Precio ' + signoPrecio + cambioPrecioPct.toFixed(1) + '% → Suscriptores ' +
             signoSubs + cambioSubsPct.toFixed(1) + '% (' + millones(nuevosSubs) + ').';
    }
    mostrarMensaje(msg, false);
  }

  /* ============================================================
     ELIMINAR
     ============================================================ */
  function manejarTablaClick(e) {
    var btn = e.target.closest('[data-eliminar]');
    if (!btn) return;
    var id = btn.getAttribute('data-eliminar');
    if (!confirm('¿Eliminar este registro? No se puede deshacer.')) return;
    Disney.datos.eliminar(id);
    renderTabla();
    mostrarMensaje('Registro eliminado.', false);
  }

  /* ============================================================
     RESTAURAR (re-siembra el historial completo)
     ============================================================ */
  function manejarRestaurar() {
    if (!confirm('¿Restaurar los datos históricos reales de Disney+? Se perderán los registros agregados.')) return;
    Disney.datos.restaurarDatosReales();
    normalizarPeriodos();
    seedHistorical();
    renderTabla();
    mostrarMensaje('Datos históricos restaurados.', false);
  }

  /* ============================================================
     INIT
     ============================================================ */
  function init() {
    // 1. Renombrar periodos legacy ("Trimestre Actual" → "2026", "2023 Q1" → "2023")
    normalizarPeriodos();

    // 2. Sembrar el historial (2023, 2024, 2025) si aún no existe
    seedHistorical();

    // 3. Listeners
    document.getElementById('formRegistro').addEventListener('submit', manejarGuardar);
    document.querySelector('#tablaDatos tbody').addEventListener('click', manejarTablaClick);
    document.getElementById('btnRestaurar').addEventListener('click', manejarRestaurar);
    document.getElementById('btnLimpiar').addEventListener('click', function () {
      document.getElementById('formMsg').textContent = '';
    });

    // 4. Primera render
    renderTabla();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();