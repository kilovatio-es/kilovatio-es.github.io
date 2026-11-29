/* Kilovatio — «Un día de luz en España»: al bajar por la página pasan las 24 horas de hoy.
   El cielo, el sol, los molinos, las placas y las ventanas cambian con la hora; la tarjeta enseña
   el precio real de esa hora, cuánto cuesta poner la lavadora y de dónde venía la luz (Red Eléctrica). */
(function () {
  var root = document.getElementById("dia-luz"), L = window.LUZ;
  if (!root || !L || L.kind !== "hoy") return;
  var P = L.p, today = KV.dayKey(0), nowH = L.date === today ? KV.nowHour() : null;
  var vals = P.filter(function (x) { return x != null; }); if (vals.length < 20) { root.remove(); return; }
  var lo = P.indexOf(Math.min.apply(null, vals)), hi = P.indexOf(Math.max.apply(null, vals)), mx = Math.max.apply(null, vals);
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Sol: salida y puesta aproximadas en la península (hora oficial)
  var d = new Date(), doy = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
  var dst = d.getMonth() >= 3 && d.getMonth() <= 9, noon = dst ? 14.2 : 13.2, len = 12 + 2.8 * Math.sin(2 * Math.PI * (doy - 80) / 365);
  var SR = noon - len / 2, SS = noon + len / 2;
  function hh(h) { return String(Math.floor(h) % 24).padStart(2, "0") + ":00"; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mixc(c1, c2, t) { var a = c1.match(/\w\w/g).map(function (x) { return parseInt(x, 16); }), b = c2.match(/\w\w/g).map(function (x) { return parseInt(x, 16); });
    return "#" + a.map(function (v, i) { return Math.round(lerp(v, b[i], t)).toString(16).padStart(2, "0"); }).join(""); }
  // Colores del cielo: [hora relativa al sol, arriba, horizonte]
  function sky(t) {
    var K = [[SR - 1.5, "0b1730", "1b2a4a"], [SR, "3a3f6b", "f2a65a"], [SR + 1.5, "6fa8dc", "fbd9a8"], [noon, "4f93d6", "cfe6f8"], [SS - 1.5, "6fa8dc", "f6d7a7"], [SS, "47436f", "ef8354"], [SS + 1.5, "0b1730", "1b2a4a"]];
    if (t <= K[0][0] || t >= K[K.length - 1][0]) return ["#" + K[0][1], "#" + K[0][2]];
    for (var i = 0; i < K.length - 1; i++) if (t >= K[i][0] && t <= K[i + 1][0]) { var f = (t - K[i][0]) / (K[i + 1][0] - K[i][0]); return [mixc(K[i][1], K[i + 1][1], f), mixc(K[i][2], K[i + 1][2], f)]; }
  }

  // Escena
  var turb = [[180, 300, 1], [300, 285, .8], [930, 270, 1.1], [1050, 290, .85]].map(function (t, i) {
    var x = t[0], y = t[1], s = t[2];
    return '<g transform="translate(' + x + " " + y + ") scale(" + s + ')"><path d="M-3 0 L-1.5 -120 L1.5 -120 L3 0Z" fill="#e9eef3"/><g transform="translate(0 -120)"><g class="rotor" data-a="' + i * 40 + '">' +
      '<path d="M0 0 L-4 -58 L0 -62 L4 -58Z" fill="#f4f7fa"/><path d="M0 0 L-4 -58 L0 -62 L4 -58Z" fill="#f4f7fa" transform="rotate(120)"/><path d="M0 0 L-4 -58 L0 -62 L4 -58Z" fill="#f4f7fa" transform="rotate(240)"/></g><circle r="4" fill="#cfd8e0"/></g></g>';
  }).join("");
  var panels = ""; for (var i = 0; i < 9; i++) panels += '<path d="M' + (40 + i * 62) + ' 520 l52 0 l-14 38 l-52 0z" fill="#1d3557" stroke="#94a3b8" stroke-width="1.2"/>';
  var city = "", win = "", bx = 640;
  [[70, 150], [44, 210], [60, 120], [80, 260], [50, 170], [66, 230], [56, 140], [74, 190]].forEach(function (b, j) {
    var w = b[0], h = b[1], y = 560 - h; city += '<rect x="' + bx + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#26344a"/>';
    for (var yy = y + 12; yy < 548; yy += 18) for (var xx = bx + 8; xx < bx + w - 10; xx += 14) if ((xx * 7 + yy * 3 + j) % 5) win += '<rect x="' + xx + '" y="' + yy + '" width="6" height="9"/>';
    bx += w + 6;
  });
  root.className = "dia";
  root.innerHTML =
    '<div class="dia-stick"><svg class="dia-svg" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
    '<defs><linearGradient id="dsky" x1="0" y1="0" x2="0" y2="1"><stop id="ds1" offset="0"/><stop id="ds2" offset="1"/></linearGradient>' +
    '<radialGradient id="dsun"><stop offset="0" stop-color="#fff6d5"/><stop offset=".45" stop-color="#ffd166"/><stop offset="1" stop-color="#ffd166" stop-opacity="0"/></radialGradient></defs>' +
    '<rect width="1200" height="600" fill="url(#dsky)"/>' +
    '<g id="dstars">' + Array.apply(null, Array(60)).map(function (_, k) { return '<circle cx="' + ((k * 197) % 1200) + '" cy="' + ((k * 89) % 300) + '" r="' + (k % 3 ? 1.2 : 1.8) + '" fill="#fff"/>'; }).join("") + "</g>" +
    '<circle id="dmoon" r="22" fill="#f1f5f9"/>' +
    '<circle id="dsunh" r="90" fill="url(#dsun)"/><circle id="dsunc" r="30" fill="#ffe08a"/>' +
    '<path d="M0 360 Q200 250 420 330 T820 300 T1200 320 V600 H0Z" fill="#5b7a6a" id="dhill1"/>' + turb +
    '<path d="M0 430 Q300 360 620 420 T1200 400 V600 H0Z" fill="#456a55" id="dhill2"/>' +
    '<g id="dfac"><rect x="560" y="440" width="70" height="120" fill="#3b4656"/><rect x="600" y="360" width="16" height="90" fill="#4a5566"/>' +
    '<g id="dsmoke"><circle cx="608" cy="345" r="12" fill="#cbd5e1"/><circle cx="622" cy="322" r="16" fill="#cbd5e1"/><circle cx="640" cy="295" r="20" fill="#cbd5e1"/></g></g>' +
    city + '<g id="dwin" fill="#ffd27a">' + win + "</g>" +
    '<rect x="0" y="555" width="1200" height="45" fill="#2f3d33"/>' + panels + '<g id="dpan" fill="#9bd1ff">' + panels.replace(/fill="#1d3557" stroke="#94a3b8" stroke-width="1.2"/g, "") + "</g>" +
    '<rect id="dnight" width="1200" height="600" fill="#06101f"/></svg>' +
    '<div class="dia-card"><div class="dc-top"><b class="dc-clock num" id="dc-h">00:00</b><span class="dc-now" id="dc-now" hidden>Ahora</span></div>' +
    '<p class="dc-sub">Un día de luz en España · hoy</p>' +
    '<div class="dc-price"><b class="num" id="dc-p"></b><span id="dc-l"></span></div>' +
    '<ol class="dc-bars" id="dc-bars">' + P.map(function (p, h) { return '<li data-h="' + h + '" style="height:' + (p == null ? 2 : Math.max(p / mx * 100, 6)).toFixed(0) + '%" class="' + (p == null ? "" : p < L.q[0] ? "good" : p >= L.q[1] ? "bad" : "mid") + '"></li>'; }).join("") + "</ol>" +
    '<p class="dc-row">🧺 Lavadora a esta hora: <b id="dc-lav"></b></p>' +
    '<p class="dc-row" id="dc-mix"></p>' +
    '<ol class="dc-mom" id="dc-mom"></ol></div>' +
    '<div class="dia-hint" id="dia-hint">Desliza hacia abajo para recorrer el día ↓</div></div>';
  var $ = function (id) { return document.getElementById(id); };

  // Momentos clave del día
  var mom = [[Math.round(SR), "🌅 Amanece"], [lo, "💚 La hora más barata"], [Math.round(noon), "☀️ El sol en lo más alto"], [hi, "🔴 La hora más cara"], [Math.round(SS), "🌇 Anochece"]];
  if (nowH != null) mom.push([nowH, "📍 Ahora mismo"]);
  mom.sort(function (a, b) { return a[0] - b[0]; });
  $("dc-mom").innerHTML = mom.map(function (m) { return '<li data-h="' + m[0] + '"><span class="num">' + hh(m[0]) + "</span>" + m[1] + "</li>"; }).join("");

  var MIX = null;
  function mixAt(h) {
    if (!MIX) return null;
    var key = today + " " + String(h).padStart(2, "0") + ":00", v = null;
    for (var i = 0; i < MIX.length; i++) if (MIX[i].ts === key) { v = MIX[i]; break; }
    if (!v) return null;
    var g = { e: v.eol || 0, s: (v.solFot || 0) + (v.solTer || 0), h: v.hid || 0, b: v.bio || 0, n: v.nuc || 0, c: (v.cc || 0) + (v.gf || 0), o: (v.cogenResto || 0) + (v.car || 0) };
    var t = g.e + g.s + g.h + g.b + g.n + g.c + g.o || 1;
    return { ren: (g.e + g.s + g.h + g.b) / t, e: g.e / t, s: g.s / t, c: g.c / t };
  }
  document.addEventListener("kvmix", function () { MIX = window.KVmix && window.KVmix.list; draw(cur, true); });

  var cur = -1;
  function draw(t, force) {
    var H = Math.min(Math.floor(t), 23);
    // Cielo y luz
    var c = sky(t); $("ds1").setAttribute("stop-color", c[0]); $("ds2").setAttribute("stop-color", c[1]);
    var day = t > SR && t < SS ? Math.sin(Math.PI * (t - SR) / (SS - SR)) : 0;
    var dark = t < SR - 1 || t > SS + 1 ? 1 : t < SR ? (SR - t) : t > SS ? (t - SS) : 0;
    $("dnight").setAttribute("opacity", (0.45 * Math.min(dark, 1)).toFixed(2));
    $("dstars").setAttribute("opacity", Math.min(dark, 1).toFixed(2));
    var fx = (t - SR) / (SS - SR), sx = VX0 + 40 + fx * (VW - 80), sy = 380 - day * 300;
    ["dsunc", "dsunh"].forEach(function (id) { $(id).setAttribute("cx", sx); $(id).setAttribute("cy", sy); $(id).style.display = day > 0 ? "" : "none"; });
    var mf = ((t + 24 - SS) % 24) / (24 - (SS - SR)); $("dmoon").setAttribute("cx", VX0 + 40 + mf * (VW - 80)); $("dmoon").setAttribute("cy", 300 - Math.sin(Math.PI * Math.min(Math.max(mf, 0), 1)) * 220); $("dmoon").style.display = day > 0 ? "none" : "";
    $("dhill1").setAttribute("fill", mixc("1d2b28", "5b7a6a", Math.min(day * 2 + .15, 1)));
    $("dhill2").setAttribute("fill", mixc("17241f", "456a55", Math.min(day * 2 + .15, 1)));
    var M = mixAt(H);
    var lights = t >= 18.5 || t < 7.5 ? 1 : t >= 17 ? (t - 17) / 1.5 : t < 8.5 ? (8.5 - t) : 0.05;
    $("dwin").setAttribute("opacity", Math.min(Math.max(lights, 0.05), 1).toFixed(2));
    $("dpan").setAttribute("opacity", (day * (M ? 0.3 + M.s * 1.6 : 0.8)).toFixed(2));
    $("dsmoke").setAttribute("opacity", M ? Math.min(0.15 + M.c * 2.2, 1).toFixed(2) : "0.5");
    SPEED = (M ? M.e : 0.2) * 900;   // grados por segundo: más eólica, más rápido
    if (H === cur && !force) return;
    cur = H;
    // Tarjeta
    var p = P[H];
    $("dc-h").textContent = hh(H);
    $("dc-now").hidden = H !== nowH;
    var lv = p == null ? "" : p < L.q[0] ? "good" : p >= L.q[1] ? "bad" : "mid";
    $("dc-p").textContent = p == null ? "—" : KV.n3(p) + " €/kWh";
    $("dc-l").textContent = { good: "Barata", mid: "Normal", bad: "Cara" }[lv] || "";
    root.querySelector(".dc-price").className = "dc-price " + lv;
    $("dc-lav").textContent = p == null ? "—" : KV.eur2(0.9 * p);
    root.querySelectorAll("#dc-bars li").forEach(function (li) { li.classList.toggle("on", +li.dataset.h === H); });
    root.querySelectorAll("#dc-mom li").forEach(function (li) { var mh = +li.dataset.h; li.classList.toggle("done", mh < H); li.classList.toggle("on", mh === H); });
    $("dc-mix").innerHTML = M ? "🌱 Renovables a esta hora: <b>" + Math.round(M.ren * 100) + " %</b> · 💨 " + Math.round(M.e * 100) + " % · ☀️ " + Math.round(M.s * 100) + " %" :
      (nowH != null && H > nowH ? "🕒 Esta hora todavía no ha llegado" : MIX ? "🌱 Los datos de esta hora llegan en unos minutos" : "🌱 Cargando de dónde viene la luz…");
  }
  // Giro de los molinos (con requestAnimationFrame, solo mientras se ve la escena)
  var SPEED = 180, last = 0, rotors = root.querySelectorAll(".rotor"), ang = Array.prototype.map.call(rotors, function (r) { return +r.dataset.a; }), visible = false;
  function spin(ts) {
    if (!visible) { last = 0; return; }
    var dt = last ? Math.min((ts - last) / 1000, 0.1) : 0; last = ts;
    rotors.forEach(function (r, i) { ang[i] = (ang[i] + SPEED * dt * (1 + i * 0.07)) % 360; r.setAttribute("transform", "rotate(" + ang[i].toFixed(1) + ")"); });
    requestAnimationFrame(spin);
  }
  if (!reduce && "IntersectionObserver" in window) new IntersectionObserver(function (es) { var v = es[0].isIntersecting; if (v && !visible) { visible = true; requestAnimationFrame(spin); } visible = v; }).observe(root);
  // Parte visible de la escena (en móvil se ve solo un trozo): el sol y la luna la recorren entera
  var VX0 = 0, VW = 1200;
  function frame() {
    var svg = root.querySelector(".dia-svg"), r = svg.getBoundingClientRect(), mobile = r.width / r.height < 1.2;
    var cx = mobile ? 900 : 600;
    svg.setAttribute("viewBox", (cx - 600) + " 0 1200 600");
    VW = Math.min(1200, 600 * r.width / (r.height || 1)); VX0 = cx - VW / 2;
  }
  frame();
  addEventListener("resize", function () { frame(); draw(cur + 0.5, true); });
  var ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var r = root.getBoundingClientRect(), total = r.height - innerHeight, prog = Math.min(Math.max(-r.top / (total || 1), 0), 1);
      draw(prog * 23.99);
      $("dia-hint").style.opacity = prog > 0.03 ? 0 : 1;
    });
  }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  draw(0, true); onScroll();
})();
