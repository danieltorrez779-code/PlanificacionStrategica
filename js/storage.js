/* ==========================================================================
   Disney+ | Planificación Estratégica
   Capa de datos + Contador en vivo persistente
   - 2 planes oficiales LatAm: Estándar ($12.49) y Premium ($18.99)
   - Normalización automática de nombres antiguos
   - Contador persistente que sube Y baja cada 2 s
   ========================================================================== */
(function () {
  'use strict';

  var CLAVE = 'disneyplus_planificacion_v3';
  var VERSION = 'v3';

  /* ============================================================
     CONTADOR EN VIVO (persistente)
     ============================================================ */
  var CLAVE_CONTADOR      = 'disneyplus_contador_v2';
  var VALOR_BASE_CONTADOR = 125000000;
  var META_TRIMESTRE      = 128000000;
  var TICK_MS_CONTADOR    = 2000;
  var DELTA_MIN_CONTADOR  = -18;
  var DELTA_MAX_CONTADOR  = 22;
  var DRIFT_MAX_POSITIVO  = 10000000;
  var DRIFT_MAX_NEGATIVO  = 5000000;

  /* ---- Datos reales de Disney+ (2 planes oficiales LatAm) ---- */
  var DATOS_INICIALES = [
    {
      periodo: 'Trimestre Actual',
      plan: 'Estándar',
      precio: 12.49,
      suscriptores: 65.0,
      suscriptoresAnteriores: null,
      costos: 375.0,
      etiqueta: 'Público',
      createdAt: 1000
    },
    {
      periodo: 'Trimestre Actual',
      plan: 'Premium',
      precio: 18.99,
      suscriptores: 60.0,
      suscriptoresAnteriores: 58.2,
      costos: 525.0,
      etiqueta: 'Público',
      createdAt: 2000
    }
  ];

  /* ---- Normalizador de nombres antiguos → nuevos ---- */
  var MAPA_PLANES = {
    'Estándar con Anuncios': 'Estándar',
    'Estándar sin Anuncios': 'Estándar',
    'Premium 4K + Deportes': 'Premium',
    'Plan Estándar': 'Estándar',
    'Plan Premium': 'Premium'
  };
  function normalizarPlan(plan) {
    if (!plan) return plan;
    return MAPA_PLANES[plan] || plan;
  }

  function generarId() {
    return 'r_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* ---------------- Almacenamiento ---------------- */
  function leer() {
    try {
      var crudo = localStorage.getItem(CLAVE);
      if (crudo === null) return null;
      var datos = JSON.parse(crudo);
      if (!datos || datos.version !== VERSION || !Array.isArray(datos.registros)) return null;
      return datos.registros;
    } catch (e) { return null; }
  }
  function escribir(registros) {
    try {
      localStorage.setItem(CLAVE, JSON.stringify({ version: VERSION, registros: registros }));
      return true;
    } catch (e) { return false; }
  }
  function inicializar() {
    var existentes = leer();
    if (existentes === null) {
      var iniciales = DATOS_INICIALES.map(function (r) {
        return Object.assign({ id: generarId() }, r);
      });
      escribir(iniciales);
      return iniciales;
    }
    return existentes;
  }

  function obtenerTodos() { return inicializar().slice(); }

  function agregar(registro) {
    var registros = inicializar();
    var r = {
      id: registro.id || generarId(),
      periodo: String(registro.periodo || '').trim(),
      plan: normalizarPlan(registro.plan),
      precio: Number(registro.precio),
      suscriptores: Number(registro.suscriptores),
      suscriptoresAnteriores: registro.suscriptoresAnteriores != null
        ? Number(registro.suscriptoresAnteriores) : null,
      costos: Number(registro.costos),
      etiqueta: registro.etiqueta || 'Público',
      createdAt: registro.createdAt || Date.now()
    };
    registros.push(r);
    escribir(registros);
    return r;
  }

  function eliminar(id) {
    var registros = inicializar();
    var siguientes = registros.filter(function (r) { return r.id !== id; });
    var cambio = siguientes.length !== registros.length;
    if (cambio) escribir(siguientes);
    return cambio;
  }

  function obtenerUltimo() {
    var todos = obtenerTodos();
    if (!todos.length) return null;
    return todos.reduce(function (ultimo, r) {
      return (!ultimo || r.createdAt > ultimo.createdAt) ? r : ultimo;
    }, null);
  }

  function obtenerPorPlan(plan) {
    var planNorm = normalizarPlan(plan);
    var todos = obtenerTodos();
    var delPlan = todos.filter(function (r) { return normalizarPlan(r.plan) === planNorm; });
    if (!delPlan.length) return null;
    return delPlan.reduce(function (ultimo, r) {
      return (!ultimo || r.createdAt > ultimo.createdAt) ? r : ultimo;
    }, null);
  }

  function restaurarDatosReales() {
    var iniciales = DATOS_INICIALES.map(function (r) {
      return Object.assign({ id: generarId() }, r);
    });
    escribir(iniciales);
    return iniciales;
  }

  function calcular(fila) {
    var ingresos = fila.precio * fila.suscriptores;
    var ganancia = ingresos - fila.costos;
    return {
      ingresos: ingresos,
      ganancia: ganancia,
      margen: ingresos > 0 ? (ganancia / ingresos) * 100 : 0
    };
  }

  function conTendencia() {
    var todos = obtenerTodos();
    var ordenados = todos.slice().sort(function (a, b) {
      if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
    var anterioresPorPlan = {};
    var enriquecidos = ordenados.map(function (r) {
      var tendencia = 'igual';
      var cambioPorcentaje = 0;
      var cambioAbsoluto = 0;
      if (r.suscriptoresAnteriores != null) {
        var diff = r.suscriptores - r.suscriptoresAnteriores;
        if (Math.abs(diff) > 0.001) {
          tendencia = diff > 0 ? 'subio' : 'bajo';
          cambioPorcentaje = r.suscriptoresAnteriores > 0
            ? (diff / r.suscriptoresAnteriores) * 100 : 0;
          cambioAbsoluto = diff;
        }
      } else if (anterioresPorPlan[r.plan] != null) {
        var diff2 = r.suscriptores - anterioresPorPlan[r.plan];
        if (Math.abs(diff2) > 0.001) {
          tendencia = diff2 > 0 ? 'subio' : 'bajo';
          cambioPorcentaje = anterioresPorPlan[r.plan] > 0
            ? (diff2 / anterioresPorPlan[r.plan]) * 100 : 0;
          cambioAbsoluto = diff2;
        }
      }
      anterioresPorPlan[r.plan] = r.suscriptores;
      var c = calcular(r);
      return Object.assign({}, r, {
        tendencia: tendencia,
        cambioPorcentaje: cambioPorcentaje,
        cambioAbsoluto: cambioAbsoluto,
        ingresos: c.ingresos,
        ganancia: c.ganancia,
        margen: c.margen
      });
    });
    return enriquecidos.reverse();
  }

  /* ---------------- Resumen global ---------------- */
  function resumen() {
    var todos = obtenerTodos();
    var ultimoPorPlan = {};
    todos.forEach(function (r) {
      var plan = normalizarPlan(r.plan);
      if (!ultimoPorPlan[plan] || r.createdAt > ultimoPorPlan[plan].createdAt) {
        ultimoPorPlan[plan] = r;
      }
    });
    var suscriptoresTotales = 0;
    var ingresosTotales = 0;
    var gananciaTotal = 0;
    var sumaPonderadaPrecio = 0;
    var sumaPesos = 0;
    Object.keys(ultimoPorPlan).forEach(function (plan) {
      var r = ultimoPorPlan[plan];
      var c = calcular(r);
      suscriptoresTotales += r.suscriptores;
      ingresosTotales += c.ingresos;
      gananciaTotal += c.ganancia;
      sumaPonderadaPrecio += r.precio * r.suscriptores;
      sumaPesos += r.suscriptores;
    });
    return {
      suscriptoresTotales: suscriptoresTotales,
      precioPromedio: sumaPesos > 0 ? sumaPonderadaPrecio / sumaPesos : 0,
      ingresosTotales: ingresosTotales,
      gananciaTotal: gananciaTotal,
      numeroRegistros: Object.keys(ultimoPorPlan).length
    };
  }

  /* ============================================================
     CONTADOR en vivo
     ============================================================ */
  function leerContador() {
    try {
      var crudo = localStorage.getItem(CLAVE_CONTADOR);
      if (!crudo) return null;
      return JSON.parse(crudo);
    } catch (e) { return null; }
  }
  function escribirContador(estado) {
    try { localStorage.setItem(CLAVE_CONTADOR, JSON.stringify(estado)); } catch (e) {}
  }
  function obtenerEstado() {
    var guardado = leerContador();
    if (!guardado || typeof guardado.valor !== 'number') {
      return { valor: VALOR_BASE_CONTADOR, ultimaActualizacion: Date.now() };
    }
    return guardado;
  }
  function siguienteTick(estado) {
    var delta = Math.floor(Math.random() * (DELTA_MAX_CONTADOR - DELTA_MIN_CONTADOR + 1)) + DELTA_MIN_CONTADOR;
    var nuevo = estado.valor + delta;
    if (nuevo > VALOR_BASE_CONTADOR + DRIFT_MAX_POSITIVO) nuevo = VALOR_BASE_CONTADOR + DRIFT_MAX_POSITIVO;
    if (nuevo < VALOR_BASE_CONTADOR - DRIFT_MAX_NEGATIVO) nuevo = VALOR_BASE_CONTADOR - DRIFT_MAX_NEGATIVO;
    var nuevoEstado = { valor: nuevo, ultimaActualizacion: Date.now() };
    escribirContador(nuevoEstado);
    return { estado: nuevoEstado, delta: delta };
  }

  /* ============================================================
     Export
     ============================================================ */
  window.Disney = window.Disney || {};
  window.Disney.datos = {
    obtenerTodos: obtenerTodos,
    agregar: agregar,
    eliminar: eliminar,
    obtenerUltimo: obtenerUltimo,
    obtenerPorPlan: obtenerPorPlan,
    restaurarDatosReales: restaurarDatosReales,
    calcular: calcular,
    conTendencia: conTendencia,
    resumen: resumen,
    normalizarPlan: normalizarPlan
  };
  window.Disney.contador = {
    META_TRIMESTRE: META_TRIMESTRE,
    TICK_MS: TICK_MS_CONTADOR,
    VALOR_BASE: VALOR_BASE_CONTADOR,
    obtenerEstado: obtenerEstado,
    siguienteTick: siguienteTick
  };
})();