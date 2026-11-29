/* Kilovatio — radiografía del consumo con el archivo horario del contador (kv-real, compartido con Mi Kilovatio). */
(function () {
  var $ = KV.$, R = null, D = null, A = null;
  var MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  var MESESL = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  var DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  var TIPICO = { p1: 0.28, p2: 0.25, p3: 0.46 };   // reparto de un hogar típico (perfil del comparador)
  var POTP = 0.084;                                   // potencia del PVPC, €/kW·día (punta + valle)
  var KW = [3.45, 4.6, 5.75, 6.9, 8.05, 9.2, 10.35, 11.5, 13.8, 14.49];
  function load(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function eur(x) { return KV.eur0(x); }
  function pct(x) { return Math.round(x * 100) + " %"; }
  function fecha(k) { var d = new Date(k + "T12:00:00Z"); return DIAS[d.getUTCDay()] + " " + d.getUTCDate() + " de " + MESESL[d.getUTCMonth()] + " de " + d.getUTCFullYear(); }
  function fechaC(k) { var d = new Date(k + "T12:00:00Z"); return d.getUTCDate() + " " + MESES[d.getUTCMonth()] + " " + String(d.getUTCFullYear()).slice(2); }
  function hh(h) { return String(h % 24).padStart(2, "0") + ":00"; }
  function finde(k) { var w = new Date(k + "T12:00:00Z").getUTCDay(); return w === 0 || w === 6; }

  /* ---------- Análisis ---------- */
  function analyze() {
    var keys = Object.keys(R.days).sort(), nd = keys.length, f = 365 / nd;
    var hav = new Array(24).fill(0), hn = new Array(24).fill(0);
    D && D.days && Object.keys(D.days).forEach(function (k) { D.days[k].forEach(function (v, h) { if (v != null) { hav[h] += v; hn[h]++; } }); });
    hav = hav.map(function (s, h) { return hn[h] ? s / hn[h] : 0.13; });
    var tot = 0, cost = 0, per = { p1: 0, p2: 0, p3: 0 }, perC = { p1: 0, p2: 0, p3: 0 }, lab = new Array(24).fill(0), fin = new Array(24).fill(0), nl = 0, nf = 0;
    var month = {}, daily = [], hours = [], mins = [];
    keys.forEach(function (k) {
      var d = R.days[k], fk = KV.taxInfo(k).factor, dt = 0, isF = finde(k), m = k.slice(0, 7), pd = D && D.days && D.days[k];
      month[m] = month[m] || [0, 0];
      d.forEach(function (v, h) {
        v = v || 0; dt += v;
        var pr = (pd && pd[h] != null ? pd[h] : hav[h]) * fk, pe = KVcompPeriod(k, h);
        cost += v * pr; per[pe] += v; perC[pe] += v * pr;
        (isF ? fin : lab)[h] += v;
        hours.push({ k: k, h: h, v: v });
      });
      if (isF) nf++; else nl++;
      tot += dt; month[m][0] += dt; month[m][1]++;
      daily.push({ k: k, v: dt, f: isF });
      mins.push(Math.min(d[1] || 0, d[2] || 0, d[3] || 0, d[4] || 0, d[5] || 0));
    });
    mins.sort(function (a, b) { return a - b; });
    var baseKW = mins[Math.floor(mins.length / 2)] || 0, avgP = tot ? cost / tot : 0.2;
    // Días raros: más del doble de la mediana de su tipo (laborable o fin de semana) y al menos 4 kWh más
    function med(arr) { var s = arr.slice().sort(function (a, b) { return a - b; }); return s[Math.floor(s.length / 2)] || 0; }
    var mL = med(daily.filter(function (x) { return !x.f; }).map(function (x) { return x.v; })), mF = med(daily.filter(function (x) { return x.f; }).map(function (x) { return x.v; }));
    var raros = daily.map(function (x) { var m = x.f ? mF : mL; return { k: x.k, v: x.v, r: m ? x.v / m : 0, m: m }; })
      .filter(function (x) { return x.r >= 2 && x.v - x.m >= 4; }).sort(function (a, b) { return b.r - a.r; });
    hours.sort(function (a, b) { return b.v - a.v; });
    var maxKW = hours.length ? hours[0].v : 0, p99 = hours[Math.floor(hours.length * 0.005)] ? hours[Math.floor(hours.length * 0.005)].v : maxKW;
    // Estaciones
    function avgDay(ms) { var s = 0, n = 0; Object.keys(month).forEach(function (m) { if (ms.indexOf(+m.slice(5)) >= 0) { s += month[m][0]; n += month[m][1]; } }); return n >= 20 ? s / n : null; }
    var inv = avgDay([12, 1, 2]), pri = avgDay([4, 5, 10]), ver = avgDay([7, 8]);
    var exp = 0; if (R.exp) Object.keys(R.exp).forEach(function (k) { R.exp[k].forEach(function (v) { exp += v || 0; }); });
    return { keys: keys, nd: nd, f: f, tot: tot, year: tot * f, cost: cost * f, avgP: avgP, per: per, perC: perC,
      lab: lab.map(function (v) { return nl ? v / nl : 0; }), fin: fin.map(function (v) { return nf ? v / nf : 0; }),
      month: month, daily: daily, raros: raros, top: hours.slice(0, 5), maxKW: maxKW, p99: p99, baseKW: baseKW, inv: inv, pri: pri, ver: ver, exp: exp * f };
  }
  function KVcompPeriod(k, h) { var p = KV.period(k, h); return p === "punta" ? "p1" : p === "llano" ? "p2" : "p3"; }

  /* ---------- Pintar ---------- */
  function kpi(cls, s, b, t) { return '<div class="ans ' + cls + '"><small>' + s + '</small><b class="num">' + b + "</b><span>" + t + "</span></div>"; }
  function render() {
    A = analyze();
    var baseY = A.baseKW * 8760, baseE = baseY * A.avgP, baseShare = A.year ? baseY / A.year : 0;
    $("rx-name").innerHTML = "<b>" + KV.esc(R.name || "Tu archivo") + "</b> · " + KV.n0(A.nd) + " días, del " + KV.fmtDate(A.keys[0]) + " al " + KV.fmtDate(A.keys[A.nd - 1]) + (A.nd < 300 ? " · <span class=\"muted\">menos de un año: extrapolamos</span>" : "");
    $("kpis").innerHTML =
      kpi("mid", "Consumo al año", KV.n0(A.year) + " kWh", A.nd < 330 ? "estimado con tus " + A.nd + " días" : "según tu contador") +
      kpi("sun", "Gasto en energía", eur(A.cost), "al año, con impuestos (sin potencia)") +
      kpi(A.baseKW > 0.15 ? "bad" : "good", "Consumo fantasma", KV.n0(A.baseKW * 1000) + " W", eur(baseE) + " al año, siempre encendido") +
      kpi("mid", "Hora de más consumo", KV.n1(A.maxKW).replace(".", ",") + " kWh", A.top[0] ? fechaC(A.top[0].k) + " a las " + hh(A.top[0].h) : "");

    // Hallazgos ordenados por euros
    var ins = [];
    var pP = A.per.p1 / A.tot, pV = A.per.p3 / A.tot;
    var priceP = A.per.p1 ? A.perC.p1 / A.per.p1 : 0, priceV = A.per.p3 ? A.perC.p3 / A.per.p3 : 0;
    var shiftSave = 0.25 * A.per.p1 * A.f * (priceP - priceV);
    if (shiftSave > 5) ins.push({ e: shiftSave, t: "Mueve consumo de las horas punta", d: "El " + pct(pP) + " de tu luz la gastas en punta, a " + KV.n3(priceP) + " €/kWh de media. Si llevaras una cuarta parte a las noches o al fin de semana (lavadora, lavavajillas, coche…), ahorrarías unos <b>" + eur(shiftSave) + " al año</b>.", a: "#s-cuando" });
    var fantSave = Math.max(A.baseKW - 0.08, 0) * 8760 * A.avgP * 0.5;
    if (A.baseKW > 0.1) ins.push({ e: fantSave, t: "Tu casa nunca baja de " + KV.n0(A.baseKW * 1000) + " W", d: "Es lo que gastan los aparatos que siempre están encendidos: " + eur(baseE) + " al año (" + pct(baseShare) + " de tu consumo). Recortar la mitad de lo que pasa de una nevera y el router te ahorraría unos <b>" + eur(fantSave) + "</b>.", a: "#s-fant" });
    var kw = +$("kw").value || 4.6, need = needKW(), potSave = Math.max(kw - need, 0) * POTP * 365 * KV.taxInfo().factor;
    if (potSave > 10) ins.push({ e: potSave, t: "Probablemente te sobra potencia", d: "Tu hora de más consumo fue de " + KV.n1(A.maxKW).replace(".", ",") + " kWh y tienes contratados " + String(kw).replace(".", ",") + " kW. Bajando a " + String(need).replace(".", ",") + " kW ahorrarías unos <b>" + eur(potSave) + " al año</b>.", a: "#s-pot" });
    if (A.inv && A.pri && A.inv / A.pri > 1.35) ins.push({ e: (A.inv - A.pri) * 90 * A.avgP, t: "El invierno dispara tu factura", d: "En invierno gastas un " + pct(A.inv / A.pri - 1) + " más al día que en primavera: seguramente calefacción o agua caliente eléctrica. Esos meses te cuestan unos <b>" + eur((A.inv - A.pri) * 90 * A.avgP) + "</b> extra.", a: "#s-meses" });
    if (A.raros.length) ins.push({ e: 1, t: A.raros.length + (A.raros.length === 1 ? " día" : " días") + " fuera de lo normal", d: "El " + fecha(A.raros[0].k) + " gastaste " + KV.n1(A.raros[0].r).replace(".", ",") + " veces lo habitual (" + KV.n0(A.raros[0].v) + " kWh). Mira si fue algo puntual o un aparato que falla.", a: "#s-raro" });
    ins.sort(function (a, b) { return b.e - a.e; });
    $("ins").innerHTML = ins.slice(0, 3).map(function (x, i) { return '<a class="rx-i" href="' + x.a + '"><span class="num">' + (i + 1) + "</span><b>" + x.t + "</b><p>" + x.d + "</p></a>"; }).join("") ||
      '<p class="muted">Tu consumo está muy equilibrado: no vemos nada que destaque. Aun así, revisa cada apartado.</p>';

    heat();
    // Tu día
    dayChart();
    var pl = A.lab.indexOf(Math.max.apply(null, A.lab));
    $("dia-t").textContent = "Entre semana, tu hora fuerte es de " + hh(pl) + " a " + hh(pl + 1) + " (" + KV.n3(A.lab[pl]) + " kWh de media). " +
      (A.fin.reduce(function (s, v) { return s + v; }, 0) > A.lab.reduce(function (s, v) { return s + v; }, 0) * 1.1 ? "Los fines de semana gastas más: estás más en casa." : "");
    // Punta / llano / valle frente a un hogar típico
    var you = { p1: A.per.p1 / A.tot, p2: A.per.p2 / A.tot, p3: A.per.p3 / A.tot };
    function bar(lbl, s) { return '<div class="per-row"><span>' + lbl + '</span><div class="per-bar"><i class="p1" style="width:' + (s.p1 * 100).toFixed(1) + '%">' + pct(s.p1) + '</i><i class="p2" style="width:' + (s.p2 * 100).toFixed(1) + '%">' + pct(s.p2) + '</i><i class="p3" style="width:' + (s.p3 * 100).toFixed(1) + '%">' + pct(s.p3) + "</i></div></div>"; }
    $("per").innerHTML = bar("Tu casa", you) + bar("Hogar típico", TIPICO) + '<div class="legend"><span><i style="background:var(--bad)"></i>Punta</span><span><i style="background:var(--mid)"></i>Llano</span><span><i style="background:var(--good)"></i>Valle</span></div>';
    $("cuando-t").innerHTML = you.p3 > TIPICO.p3 + 0.05 ? "Aprovechas mejor que la mayoría las horas baratas: el " + pct(you.p3) + " de tu consumo cae en valle. Una tarifa de tres precios o el PVPC te pueden convenir." :
      you.p1 > TIPICO.p1 + 0.05 ? "Consumes más en horas punta que un hogar típico (" + pct(you.p1) + " frente a " + pct(TIPICO.p1) + "). Mover algo de consumo a la noche o al fin de semana te ahorraría unos " + eur(Math.max(shiftSave, 0)) + " al año." :
      "Tu reparto es parecido al de un hogar típico. Aún puedes ganar llevando lavadora, lavavajillas o el coche a las horas valle.";
    // Fantasma
    var lvl = A.baseKW * 1000;
    $("fant-t").innerHTML = "Incluso de madrugada, cuando nadie usa nada, tu casa gasta <b>" + KV.n0(lvl) + " W</b> sin parar. Al año son " + KV.n0(baseY) + " kWh y <b>" + eur(baseE) + "</b>: el " + pct(baseShare) + " de todo lo que consumes.";
    $("fant").innerHTML = '<div class="gauge"><div class="g-bar"><i style="width:' + Math.min(lvl / 400 * 100, 100).toFixed(0) + '%"></i><span class="g-m" style="left:' + (60 / 400 * 100) + '%"></span></div>' +
      '<div class="g-l"><span>0 W</span><span>Nevera y router, unos 60 W</span><span>400 W</span></div></div>' +
      '<div class="fant-tips"><h3>Dónde suele esconderse</h3><ul><li><b>Neveras y congeladores viejos</b> o con la goma de la puerta mal: una nevera moderna gasta de media unos 30–40 W.</li><li><b>Aparatos en espera:</b> televisión, consola, equipo de música, decodificador, ordenador. Una regleta con interruptor los apaga del todo.</li><li><b>Termo eléctrico</b> manteniendo el agua caliente toda la noche: ponle un temporizador.</li><li><b>Bomba de la piscina, acuario, deshumidificador o radiadores</b> olvidados.</li></ul>' +
      '<p class="note">Truco: mira el contador de madrugada, apaga los aparatos uno a uno y verás cuál baja más el consumo.</p></div>';
    // Meses
    var ms = Object.keys(A.month).sort();
    KV.columns($("meses"), ms.map(function (m) {
      var v = A.month[m][0] / A.month[m][1], mi = +m.slice(5) - 1;
      return { label: MESES[mi], value: v, title: MESESL[mi] + " " + m.slice(0, 4) + ": " + KV.n1(v) + " kWh al día" + (A.month[m][1] < 25 ? " (" + A.month[m][1] + " días)" : ""), color: [11, 0, 1].indexOf(mi) >= 0 ? "var(--grid)" : [6, 7].indexOf(mi) >= 0 ? "var(--bad)" : "var(--sun)" };
    }), { height: 220, yfmt: function (v) { return KV.n1(v).replace(".", ","); } });
    var mt = "Consumo medio por día de cada mes (kWh). ";
    if (A.inv && A.pri) mt += A.inv / A.pri > 1.35 ? "En invierno gastas un " + pct(A.inv / A.pri - 1) + " más que en primavera: calefacción o agua caliente eléctrica. " : "El invierno apenas sube tu consumo: tu calefacción no parece eléctrica. ";
    if (A.ver && A.pri && A.ver / A.pri > 1.25) mt += "En verano sube un " + pct(A.ver / A.pri - 1) + ": el aire acondicionado se nota.";
    $("meses-t").textContent = mt;
    // Raros
    $("raros").innerHTML = A.raros.slice(0, 6).map(function (x) { return "<li><b>" + fecha(x.k) + "</b><span>" + KV.n0(x.v) + " kWh · " + KV.n1(x.r).replace(".", ",") + " veces lo normal</span></li>"; }).join("") || "<li class=\"muted\">Ningún día se sale de lo normal. ¡Bien!</li>";
    $("picos").innerHTML = A.top.map(function (x) { return "<li><b>" + fecha(x.k) + " a las " + hh(x.h) + "</b><span>" + KV.n1(x.v).replace(".", ",") + " kWh en esa hora</span></li>"; }).join("");
    $("raro-t").textContent = A.raros.length ? "Hemos encontrado " + A.raros.length + (A.raros.length === 1 ? " día" : " días") + " con más del doble de lo normal. Puede ser una visita, una fiesta o un aparato estropeado (un termo que no corta, un radiador olvidado)." : "Tu consumo es muy regular: ningún día dobla lo habitual.";
    pot();
  }
  function needKW() { var x = Math.max(A.p99 * 2.5, A.maxKW * 1.8);   // margen amplio: el archivo da medias horarias, no picos instantáneos
    for (var i = 0; i < KW.length; i++) if (KW[i] >= x) return KW[i]; return 14.49; }
  function pot() {
    var kw = +$("kw").value || 4.6, need = needKW(), save = Math.max(kw - need, 0) * POTP * 365 * KV.taxInfo().factor;
    $("pot").innerHTML = '<div class="pbar"><div class="pb-row"><span>Tu contratada</span><div class="pb"><i style="width:100%"></i></div><b>' + String(kw).replace(".", ",") + ' kW</b></div>' +
      '<div class="pb-row"><span>Tu hora más fuerte</span><div class="pb"><i class="u" style="width:' + Math.min(A.maxKW / kw * 100, 100).toFixed(0) + '%"></i></div><b>' + KV.n1(A.maxKW).replace(".", ",") + " kW de media</b></div></div>";
    $("pot-t").innerHTML = (save > 10 ? "Probablemente puedes bajar a <b>" + String(need).replace(".", ",") + " kW</b> y ahorrar unos <b>" + eur(save) + " al año</b> en el término de potencia." : "Tu potencia parece ajustada a lo que usas.") +
      " Ojo: tu archivo da la media de cada hora, y los picos de unos segundos (horno + vitro + lavadora a la vez) pueden ser bastante mayores. Antes de bajarla, compruébalo en la <a href=\"potencia-contratada.html\">calculadora de potencia</a>.";
  }
  function dayChart() {
    var W = 640, H = 220, L = 40, Rm = 8, T = 10, B = 26, mx = Math.max.apply(null, A.lab.concat(A.fin)) * 1.1 || 1;
    var X = function (h) { return L + (W - L - Rm) * h / 23; }, Y = function (v) { return T + (H - T - B) * (1 - v / mx); };
    var band = [[10, 14], [18, 22]].map(function (r) { return '<rect x="' + X(r[0] - 0.5) + '" y="' + T + '" width="' + (X(r[1] - 0.5) - X(r[0] - 0.5)) + '" height="' + (H - T - B) + '" fill="var(--bad-soft)"/>'; }).join("");
    var line = function (a, c) { return '<polyline fill="none" stroke="' + c + '" stroke-width="2.5" stroke-linejoin="round" points="' + a.map(function (v, h) { return X(h).toFixed(1) + "," + Y(v).toFixed(1); }).join(" ") + '"/>'; };
    var ax = "";
    for (var i = 0; i <= 4; i++) { var v = mx * i / 4; ax += '<line class="axis" x1="' + L + '" x2="' + (W - Rm) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke-dasharray="2 3"/><text x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + v.toFixed(2).replace(".", ",") + "</text>"; }
    for (var h = 0; h < 24; h += 3) ax += '<text x="' + X(h) + '" y="' + (H - 8) + '" text-anchor="middle">' + String(h).padStart(2, "0") + "</text>";
    $("dia").setAttribute("viewBox", "0 0 " + W + " " + H);
    $("dia").innerHTML = band + ax + line(A.lab, "var(--grid)") + line(A.fin, "var(--sun)");
  }
  function heat() {
    var c = $("heat"), keys = A.keys, n = keys.length, all = [];
    keys.forEach(function (k) { R.days[k].forEach(function (v) { all.push(v || 0); }); });
    all.sort(function (a, b) { return a - b; });
    var q = [0.2, 0.4, 0.6, 0.8].map(function (p) { return all[Math.floor(all.length * p)]; });
    var css = getComputedStyle(document.documentElement), pal = ["#e7eef6", "#a9c6e3", "#5e95c9", "#2a6199", "#163b63"];
    if (matchMedia("(prefers-color-scheme: dark)").matches) pal = ["#182a3c", "#22476b", "#2f6aa0", "#5a9bd6", "#a8d0f5"];
    var Wc = c.parentNode.clientWidth || 600, cw = Math.max(Wc / n, 1), Hc = 24 * Math.max(Math.min(cw * 3, 9), 6), ch = Hc / 24, dpr = window.devicePixelRatio || 1;
    c.width = Wc * dpr; c.height = Hc * dpr; c.style.width = Wc + "px"; c.style.height = Hc + "px";
    var g = c.getContext("2d"); g.scale(dpr, dpr);
    keys.forEach(function (k, i) { R.days[k].forEach(function (v, h) {
      v = v || 0; var lv = v <= q[0] ? 0 : v <= q[1] ? 1 : v <= q[2] ? 2 : v <= q[3] ? 3 : 4;
      g.fillStyle = pal[lv]; g.fillRect(i * Wc / n, h * ch, Wc / n + 0.6, ch + 0.4);
    }); });
    var tip = $("heat-tip");
    function show(ev) {
      var r = c.getBoundingClientRect(), x = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left, y = (ev.touches ? ev.touches[0].clientY : ev.clientY) - r.top;
      var i = Math.floor(x / (r.width / n)), h = Math.floor(y / (r.height / 24));
      if (i < 0 || i >= n || h < 0 || h > 23) { tip.hidden = true; return; }
      tip.hidden = false; tip.style.left = Math.min(Math.max(x, 70), r.width - 70) + "px"; tip.style.top = Math.max(y - 46, 0) + "px";
      tip.textContent = fechaC(keys[i]) + " · " + hh(h) + " · " + KV.n3(R.days[keys[i]][h] || 0) + " kWh";
    }
    c.onmousemove = show; c.ontouchstart = show; c.ontouchmove = show; c.onmouseleave = function () { tip.hidden = true; };
    var lab = A.lab, night = (lab[1] + lab[2] + lab[3] + lab[4]) / 4, eve = (lab[19] + lab[20] + lab[21]) / 3;
    $("mapa-t").textContent = "De un vistazo: " + (eve > night * 2.5 ? "tus noches son tranquilas y el consumo se concentra en la tarde-noche." : "tu consumo de madrugada es alto respecto al de la tarde: revisa lo que queda encendido.") +
      (A.inv && A.pri && A.inv / A.pri > 1.35 ? " Los meses de frío se ven más oscuros." : "");
    var lg = document.querySelectorAll(".heat-leg i"); lg.forEach(function (x, i) { x.style.background = pal[i]; });
  }

  /* ---------- Archivo ---------- */
  function onFile(f) {
    if (!f) return;
    var st = $("file-st"); st.className = "status"; st.textContent = "Leyendo " + f.name + "…";
    var rd = new FileReader();
    rd.onload = function () {
      try {
        var P = window.KVparseConsumo(String(rd.result));
        R = { name: f.name, days: P.days, exp: P.exp };
        if (!save("kv-real", R)) st.textContent = "No se ha podido guardar en este navegador, pero lo analizamos igualmente.";
        show();
      } catch (e) { st.className = "status err"; st.textContent = e.message; $("rx-up").hidden = false; $("rx").hidden = true; }
    };
    rd.readAsText(f);
  }
  function show() {
    var has = R && R.days && Object.keys(R.days).length >= 7;
    $("rx-up").hidden = has; $("rx").hidden = !has;
    if (has) render();
  }
  ["file", "file2"].forEach(function (id) { $(id).addEventListener("change", function () { onFile(this.files[0]); }); });
  var dz = $("drop");
  ["dragenter", "dragover"].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.add("over"); }); });
  ["dragleave", "drop"].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.remove("over"); }); });
  dz.addEventListener("drop", function (e) { if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]); });
  $("rx-del").addEventListener("click", function () { try { localStorage.removeItem("kv-real"); } catch (e) { } R = null; show(); });
  $("kw").addEventListener("input", function () { if (A) render(); });
  var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { if (A) heat(); }, 200); });

  var mi = load("kv-mi"); if (mi && mi.p && mi.p.pot > 0) $("kw").value = mi.p.pot;
  R = load("kv-real");
  KV.data().then(function (d) { D = d; show(); });
})();
