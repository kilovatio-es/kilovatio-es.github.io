/* Kilovatio — calculadora del bono social eléctrico (RD 897/2017 y prórrogas). Valores en data/referencias.json → bono_social. */
(function () {
  var $ = KV.$, B = null, PV = 0.13, POT = { p1: 0.082, p2: 0.002 }, TAXI = KV.taxInfo();
  function eur(x) { return KV.eur0(x); }
  function pctT(x) { return String(x).replace(".", ",") + " %"; }
  function n(id) { var v = parseFloat(String($(id).value).replace(",", ".")); return isFinite(v) && v >= 0 ? v : 0; }
  function fecha(k) { var p = k.split("-"); return +p[2] + " de " + ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][+p[1] - 1] + " de " + p[0]; }

  function descuentos() {
    var d = B.descuento, vigente = !d.hasta || KV.dayKey(0) <= d.hasta;
    return vigente ? { v: d.vulnerable, s: d.severo, hasta: d.hasta, norma: d.norma } : { v: B.descuento_base.vulnerable, s: B.descuento_base.severo, hasta: null, norma: B.descuento_base.norma };
  }
  function limiteKwh(ad, me, fnum, pens) {
    var L = B.limites_kwh, tot = ad + me, k = tot >= 5 ? L["5+"] : tot === 4 ? L["4"] : tot === 3 ? L["3"] : L["1-2"];
    if (tot === 2 && me >= 1) k = Math.max(k, L["3"]);
    if (tot === 3 && me >= 2) k = Math.max(k, L["4"]);
    if (tot === 4 && me >= 3) k = Math.max(k, L["5+"]);
    if (pens) k = Math.max(k, L["3"]);
    if (fnum) k = L["5+"];
    return k;
  }
  function multiplo(ad, me, esp) { return 1.5 + 0.3 * Math.max(ad - 1, 0) + 0.5 * me + (esp ? 1 : 0); }

  function evalua() {
    var ad = +$("adultos").value, me = +$("menores").value, fnum = $("fnum").checked, pens = $("pens").checked, imv = $("imv").checked;
    var esp = Array.prototype.some.call(document.querySelectorAll(".esp"), function (x) { return x.checked; });
    var renta = $("renta").value === "" ? null : n("renta"), IP = B.iprem_anual_14, D = descuentos();
    var m = multiplo(ad, me, esp), limV = m * IP, limS = limV / 2;
    var cat = null, via = "", severo = false, motivo = [];
    if (fnum) { cat = "v"; via = "por ser familia numerosa"; if (renta != null && renta <= 2 * IP) { severo = true; motivo.push("sois familia numerosa con ingresos de hasta " + eur(2 * IP) + " (2 veces el IPREM)"); } }
    if (pens) { cat = "v"; via = via || "por cobrar la pensión mínima"; if (renta != null && renta <= IP) { severo = true; motivo.push("cobráis la pensión mínima con ingresos de hasta " + eur(IP) + " (1 vez el IPREM)"); } }
    if (imv) { cat = "v"; via = via || "por cobrar el Ingreso Mínimo Vital"; }
    if (renta != null && renta <= limV) { cat = "v"; via = via || "por ingresos"; if (renta <= limS) { severo = true; motivo.push("vuestros ingresos no llegan a la mitad del límite (" + eur(limS) + ")"); } }
    if (cat && severo) cat = "s";
    return { ad: ad, me: me, fnum: fnum, pens: pens, imv: imv, esp: esp, renta: renta, m: m, limV: limV, limS: limS, cat: cat, via: via, motivo: motivo, D: D,
             kwhLim: limiteKwh(ad, me, fnum, pens) };
  }

  function factura(kwh, kw, dto, lim) {
    var dias = 365, pot = kw * (POT.p1 + POT.p2) * dias, ene = kwh * PV;
    var eneDto = Math.min(kwh, lim) * PV, desc = dto / 100 * (pot + eneDto);
    var base = pot + ene - desc, iee = base * TAXI.iee / 100, cont = 0.81 * 12, bono = 9.011295;
    var iva = (base + iee + cont + bono) * TAXI.iva / 100;
    return { total: base + iee + cont + bono + iva, desc: desc, pot: pot, ene: ene };
  }
  function kwhTipico(tot) { return [0, 1800, 2400, 3000, 3500, 4000][Math.min(tot, 5)] || 4000; }

  function render() {
    var R = evalua(), out = [], D = R.D, tot = R.ad + R.me;
    $("adultos-o").textContent = R.ad; $("menores-o").textContent = R.me;
    var monoOk = R.ad === 1 && R.me >= 1; $("mono").closest(".opt").hidden = !monoOk; if (!monoOk && $("mono").checked) { $("mono").checked = false; return render(); }
    var kw = n("pot") || 3.45, kwh = n("kwh") || kwhTipico(tot);
    if (kw > 10) {
      out.push('<div class="verdict-b no"><b>Con más de 10 kW de potencia no se puede tener el bono social.</b><p>Si cumples lo demás, puedes bajar la potencia a 10 kW o menos (casi ningún hogar necesita más). <a href="potencia-contratada.html">Calcula la potencia que necesitas</a>.</p></div>');
    } else if (!R.cat && R.renta == null) {
      out.push('<div class="verdict-b wait"><b>Escribe vuestros ingresos del año</b> (paso 3) para saber si os corresponde.' +
        "<p>Con " + R.ad + (R.ad === 1 ? " adulto" : " adultos") + (R.me ? " y " + R.me + (R.me === 1 ? " menor" : " menores") : "") + (R.esp ? " y una circunstancia especial" : "") +
        ", el límite para el bono social es de <b>" + eur(R.limV) + " al año</b> (" + eur(R.limV / 12) + " al mes).</p></div>");
    } else if (!R.cat) {
      out.push('<div class="verdict-b no"><b>Por ingresos no os corresponde el bono social.</b><p>Vuestro límite es de ' + eur(R.limV) + " al año y declaráis " + eur(R.renta) + " (" + eur(R.renta - R.limV) + " más). " +
        "Revisa si se da alguna de las situaciones del paso 2: la familia numerosa, la pensión mínima o el Ingreso Mínimo Vital dan derecho aunque se superen los ingresos.</p></div>");
    } else {
      var dto = R.cat === "s" ? D.s : D.v, nombre = R.cat === "s" ? "vulnerable severo" : "vulnerable";
      out.push('<div class="verdict-b yes"><p class="eyebrow">Tenéis derecho al bono social</p><b class="big">' + pctT(dto) + ' de descuento</b>' +
        "<p>" + (R.cat === "s" ? "Seríais <b>consumidor vulnerable severo</b>: " + R.motivo[0] : "Seríais <b>consumidor vulnerable</b> " + R.via) + "." +
        (R.cat === "s" ? " Si además os atienden los servicios sociales, podéis llegar a no pagar la factura (consumidor en riesgo de exclusión social)." : "") + "</p></div>");
      var F0 = factura(kwh, kw, 0, R.kwhLim), F1 = factura(kwh, kw, dto, R.kwhLim), ah = F0.total - F1.total;
      out.push('<div class="kpis two-k"><div class="ans good"><small>Ahorrarías al año</small><b class="num">' + eur(ah) + '</b><span>unos ' + eur(ah / 12) + ' al mes</span></div>' +
        '<div class="ans mid"><small>Tu factura al año</small><b class="num">' + eur(F1.total) + '</b><span>en vez de ' + eur(F0.total) + " sin bono</span></div></div>");
      var share = Math.min(kwh, R.kwhLim) / kwh;
      out.push('<div class="lim-bar"><p><b>' + KV.n0(R.kwhLim) + " kWh al año</b> con descuento para vuestro hogar" + (kwh > R.kwhLim ? "; consumís unos " + KV.n0(kwh) + ", así que " + KV.n0(kwh - R.kwhLim) + " kWh se pagan a precio normal." : ": todo vuestro consumo (" + KV.n0(kwh) + " kWh) tiene descuento.") + "</p>" +
        '<div class="lb"><i style="width:' + (share * 100).toFixed(0) + '%"></i></div></div>');
    }
    // Barra de ingresos frente a los límites
    if (R.renta != null && kw <= 10) {
      var mx = Math.max(R.limV * 1.3, R.renta * 1.05), p = function (x) { return Math.min(x / mx * 100, 100).toFixed(1) + "%"; };
      out.push('<div class="inc"><p class="muted small">Vuestros ingresos frente a los límites</p><div class="inc-bar"><span class="zs" style="width:' + p(R.limS) + '"></span><span class="zv" style="width:' + p(R.limV - R.limS) + '"></span>' +
        '<i class="you" style="left:' + p(R.renta) + '"></i></div><div class="inc-l"><span><i class="zs"></i>Severo: hasta ' + eur(R.limS) + '</span><span><i class="zv"></i>Vulnerable: hasta ' + eur(R.limV) + "</span><span><i class=\"you-k\"></i>Vosotros: " + eur(R.renta) + "</span></div></div>");
    }
    if (R.cat && kw <= 10) out.push('<div class="next"><b>¿Y ahora?</b><ol><li>Pide el bono a una comercializadora de referencia (más abajo te explicamos cómo).</li><li>Te pasarán al PVPC si no lo tienes.</li><li>En unas semanas verás el descuento en la factura.</li></ol></div>');
    out.push('<p class="note">Cálculo orientativo con el precio medio del PVPC del último año (' + KV.n3(PV) + " €/kWh sin impuestos) y los impuestos de hoy. Quien decide es la comercializadora, que comprueba los datos con Hacienda.</p>");
    $("res").innerHTML = out.join("");
  }

  function tablas() {
    var IP = B.iprem_anual_14, D = descuentos();
    document.querySelectorAll(".iprem").forEach(function (e) { e.textContent = KV.n0(IP); });
    document.querySelectorAll(".bs-v").forEach(function (e) { e.textContent = pctT(D.v); });
    document.querySelectorAll(".bs-s").forEach(function (e) { e.textContent = pctT(D.s); });
    var rows = [["1 adulto", 1, 0], ["2 adultos", 2, 0], ["1 adulto y 1 menor", 1, 1], ["2 adultos y 1 menor", 2, 1], ["2 adultos y 2 menores", 2, 2], ["2 adultos y 3 menores", 2, 3]];
    $("lim-t").innerHTML = "<thead><tr><th>Hogar</th><th class=\"num\">Vulnerable</th><th class=\"num\">Severo</th><th class=\"num\">Con circunstancia especial</th></tr></thead><tbody>" +
      rows.map(function (r) { var m = multiplo(r[1], r[2], false); return "<tr><td>" + r[0] + '</td><td class="num">' + eur(m * IP) + '</td><td class="num">' + eur(m * IP / 2) + '</td><td class="num">' + eur((m + 1) * IP) + "</td></tr>"; }).join("") + "</tbody>";
    var L = B.limites_kwh;
    $("kwh-t").querySelector("tbody").innerHTML = [["1 o 2 personas", L["1-2"]], ["3 personas, 2 con un menor o pensionista con pensión mínima", L["3"]], ["4 personas o 3 con dos menores", L["4"]], ["5 o más personas, 4 con tres menores o familia numerosa", L["5+"]]]
      .map(function (r) { return "<tr><td>" + r[0] + '</td><td class="num">' + KV.n0(r[1]) + "</td></tr>"; }).join("");
    $("bono-now").innerHTML = '<span class="badge real">Descuentos vigentes: ' + pctT(D.v) + " vulnerable · " + pctT(D.s) + " severo" + (D.hasta ? " hasta el " + fecha(D.hasta) : "") + "</span>";
    $("fuente").innerHTML = "Normativa: Real Decreto 897/2017 y " + D.norma + ". " + (D.hasta ? "Si no se prorrogan, desde el " + fecha(new Date(Date.parse(D.hasta) + 864e5).toISOString().slice(0, 10)) + " los descuentos vuelven al " + pctT(B.descuento_base.vulnerable) + " y al " + pctT(B.descuento_base.severo) + "; lo actualizaremos en cuanto se publique en el BOE. " : "") +
      'Datos revisados el ' + fecha(B.revisado) + ' con la <a href="' + B.fuente + '" rel="noopener" target="_blank">información de la CNMC</a>.';
  }

  // Controles
  document.querySelectorAll(".stepper").forEach(function (st) {
    st.addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      var inp = $(st.dataset.for), min = st.dataset.for === "adultos" ? 1 : 0;
      inp.value = Math.min(Math.max(+inp.value + +b.dataset.d, min), 12); render();
    });
  });
  $("f").addEventListener("input", function () { if (B) render(); });
  $("f").addEventListener("change", function () { if (B) render(); });
  $("f").addEventListener("submit", function (e) { e.preventDefault(); });

  Promise.all([fetch("data/referencias.json", { cache: "no-cache" }).then(function (r) { return r.json(); }), KV.data(),
    fetch("data/ofertas.json").then(function (r) { return r.json(); }).catch(function () { return null; })]).then(function (a) {
    B = a[0].bono_social; var D = a[1], O = a[2];
    if (D) {
      var ks = Object.keys(D.days).sort().slice(-365), s = 0, c = 0;
      ks.forEach(function (k) { D.days[k].forEach(function (v) { if (v != null) { s += v; c++; } }); });
      if (c) PV = s / c;
      TAXI = KV.taxInfo();
    }
    if (O && O.regulado && O.regulado.pvpc_potencia) POT = O.regulado.pvpc_potencia;
    tablas(); render();
  });
})();
