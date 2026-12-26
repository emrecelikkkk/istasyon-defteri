/* İstasyon Defteri: bağımsız uygulama. Veriler yalnızca bu cihazın tarayıcısında tutulur. */
(function () {
"use strict";
var ANAHTAR = "istasyon_defteri_v1", TASLAK = "istasyon_defteri_taslak";
var $ = function (i) { return document.getElementById(i); }, ekran = $("ekran");
var ben = null, harita = null, zaman;

/* ---- ortak ---- */
function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
function f(x, n) { return isFinite(x) ? x.toLocaleString("tr-TR", { minimumFractionDigits: n, maximumFractionDigits: n }) : "–"; }
function yeniId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function bugun() { var d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
function tarih(t) { return String(t).split("-").reverse().join("."); }
function bildir(t) { $("bildirim").textContent = t; clearTimeout(zaman); zaman = setTimeout(function () { $("bildirim").textContent = ""; }, 5000); }
function oku(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }

/* ---- veri ---- */
function sayiVeya(v) { v = Number(v); return isFinite(v) ? v : null; }
function duzelt(s) {
  if (!s || typeof s !== "object" || !s.id || !s.ad) return null;
  var c = Konum.oku(s);
  return { id: String(s.id), ad: String(s.ad), not: String(s.not || ""), enlem: c ? c[0] : null, boylam: c ? c[1] : null,
    olc: (Array.isArray(s.olc) ? s.olc : []).filter(function (o) { return o && Number(o.Q) > 0 && /^\d{4}-\d\d-\d\d$/.test(o.t); })
      .map(function (o) { return { id: String(o.id || yeniId()), t: o.t, y: YONTEM[o.y] ? o.y : "alan", Q: Number(o.Q), A: sayiVeya(o.A), V: sayiVeya(o.V), not: String(o.not || ""), gir: o.gir || null }; }) };
}
var YONTEM = { alan: "Hız-alan", yuzdurme: "Şamandıra", kova: "Kova (hacim)" };
function listele(v) { return (v && Array.isArray(v.ist) ? v.ist : []).map(duzelt).filter(Boolean); }
var ist = listele(oku(ANAHTAR));
function kaydet() {
  try { localStorage.setItem(ANAHTAR, JSON.stringify({ surum: 1, ist: ist })); return true; }
  catch (e) { bildir("Kaydedilemedi: tarayıcı depolamaya izin vermiyor veya alan dolu."); return false; }
}
// Değişikliği uygular; diske yazılamazsa geri alır.
function degistir(is) {
  var once = JSON.stringify(ist); is();
  if (kaydet()) return true;
  ist = JSON.parse(once); return false;
}
function bul(id) { return ist.find(function (s) { return s.id === id; }); }
function uzak(c) {
  if (!ben || !c) return Infinity;
  var r = Math.PI / 180, a = Math.sin((c[0] - ben[0]) * r / 2), b = Math.sin((c[1] - ben[1]) * r / 2);
  return 12742 * Math.asin(Math.sqrt(a * a + Math.cos(c[0] * r) * Math.cos(ben[0] * r) * b * b));
}
function uzakYaz(c) { var u = uzak(c); return u === Infinity ? "" : u < 1 ? Math.round(u * 1000) + " m uzakta" : f(u, 1) + " km uzakta"; }
function sonOlcum(s) { return s.olc.slice().sort(function (a, b) { return a.t < b.t ? 1 : -1; })[0]; }
function git(c, tam) { return '<a class="dugme git' + (tam ? " tam" : "") + '" target="_blank" rel="noopener" href="' + esc(Konum.yolTarifi(c)) + '">Yol tarifi' + (tam ? " al" : "") + "</a>"; }

/* ---- istasyon listesi ---- */
function listeEkrani() {
  if (!ist.length) {
    ekran.innerHTML = '<div class="bos"><p>Henüz istasyon yok.</p><p class="soluk">İstasyonun başındayken konumu tek dokunuşla kaydedebilirsiniz.</p><a class="dugme dolu" href="#/yeni">İstasyon ekle</a></div>' + yedek();
    yedekBagla(); return;
  }
  ekran.innerHTML = '<div class="sira"><a class="dugme dolu" href="#/yeni">İstasyon ekle</a><button class="dugme" id="yakin">Yakına göre sırala</button></div>' +
    '<label style="margin:14px 0 0">İstasyon ara<input id="ara" type="search"></label><ul class="liste" id="ul"></ul>' + yedek();
  function ciz() {
    var q = $("ara").value.trim().toLocaleLowerCase("tr");
    var g = ist.filter(function (s) { return (s.ad + " " + s.not).toLocaleLowerCase("tr").indexOf(q) >= 0; }).sort(function (a, b) {
      var x = uzak(Konum.oku(a)), y = uzak(Konum.oku(b));
      return x === y ? a.ad.localeCompare(b.ad, "tr", { numeric: true }) : x - y;
    });
    $("ul").innerHTML = g.map(function (s) {
      var c = Konum.oku(s), o = sonOlcum(s);
      var alt = [uzakYaz(c), o ? "Son debi " + f(o.Q, 3) + " m³/s" : "Ölçüm yok"].filter(Boolean).join(" · ");
      return '<li><a class="ad" href="#/ist/' + encodeURIComponent(s.id) + '"><b>' + esc(s.ad) + "</b><small>" + alt + "</small></a>" +
        (c ? git(c) : '<a class="dugme" href="#/duzenle/' + encodeURIComponent(s.id) + '">Konum ekle</a>') + "</li>";
    }).join("") || '<li class="soluk">Aramayla eşleşen istasyon yok.</li>';
  }
  $("ara").oninput = ciz;
  $("yakin").onclick = function () {
    var b = this; b.disabled = true; b.textContent = "Konum alınıyor…";
    Konum.cihaz().then(function (p) { ben = [p.enlem, p.boylam]; if (b.isConnected) ciz(); }, function (e) { bildir(e.message); })
      .then(function () { b.disabled = false; b.textContent = "Yakına göre sırala"; });
  };
  yedekBagla(); ciz();
}
function yedek() {
  return '<h2>Yedek</h2><p class="soluk">Kayıtlar yalnızca bu cihazda durur. Ara sıra yedek alın.</p><div class="sira">' +
    (ist.length ? '<button class="dugme" id="yedekAl">Yedek indir</button><button class="dugme" id="csv">Ölçümleri Excel için indir</button>' : "") +
    '<button class="dugme" id="yukle">Yedekten yükle</button><input id="dosya" type="file" accept=".json,application/json" hidden></div>';
}
function indir(ad, icerik, tur) {
  var a = document.createElement("a"), u = URL.createObjectURL(new Blob([icerik], { type: tur }));
  a.href = u; a.download = ad; a.click(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000);
}
function yedekBagla() {
  if ($("yedekAl")) {
    $("yedekAl").onclick = function () { indir("istasyon-defteri-" + bugun() + ".json", JSON.stringify({ surum: 1, ist: ist }), "application/json"); };
    $("csv").onclick = function () {
      var hucre = function (v) {
        if (typeof v === "number") return String(Math.round(v * 1e5) / 1e5).replace(".", ",");
        v = String(v == null ? "" : v); if (/^[=+\-@]/.test(v)) v = "'" + v;
        return '"' + v.replace(/"/g, '""') + '"';
      };
      var L = [["İstasyon", "Enlem", "Boylam", "Tarih", "Yöntem", "Debi (m³/s)", "Alan (m²)", "Hız (m/s)", "Not"].join(";")];
      ist.forEach(function (s) { s.olc.forEach(function (o) { L.push([s.ad, s.enlem, s.boylam, tarih(o.t), YONTEM[o.y], o.Q, o.A, o.V, o.not].map(hucre).join(";")); }); });
      if (L.length < 2) { bildir("Henüz kayıtlı ölçüm yok."); return; }
      indir("debi-olcumleri-" + bugun() + ".csv", "\ufeff" + L.join("\r\n"), "text/csv;charset=utf-8");
    };
  }
  $("yukle").onclick = function () { $("dosya").click(); };
  $("dosya").onchange = function () {
    var d = this.files[0]; if (!d) return;
    d.text().then(function (t) {
      var g; try { g = listele(JSON.parse(t)); } catch (e) { g = []; }
      if (!g.length) { bildir("Bu dosyada istasyon bulunamadı."); return; }
      var ayni = g.filter(function (s) { return bul(s.id); }).length;
      if (ayni && !confirm(ayni + " istasyon bu cihazda da var. Yedekteki haliyle değiştirilsin mi?")) return;
      if (degistir(function () { g.forEach(function (s) { var i = ist.findIndex(function (x) { return x.id === s.id; }); if (i < 0) ist.push(s); else ist[i] = s; }); })) {
        listeEkrani(); bildir(g.length + " istasyon yüklendi.");
      }
    });
    this.value = "";
  };
}

/* ---- istasyon ayrıntısı ---- */
function ayrinti(s) {
  var c = Konum.oku(s), id = encodeURIComponent(s.id);
  ekran.innerHTML = (c ? git(c, true) + '<p class="soluk" style="margin-top:10px">' + c[0].toFixed(6) + ", " + c[1].toFixed(6) + (ben ? " · " + uzakYaz(c) : "") + "</p>"
      : '<p>Bu istasyonun konumu yok; yol tarifi için konum ekleyin.</p><a class="dugme tam" href="#/duzenle/' + id + '">Konum ekle</a>') +
    (s.not ? '<p style="white-space:pre-wrap;overflow-wrap:anywhere">' + esc(s.not) + "</p>" : "") +
    '<h2>Debi ölçümleri</h2><a class="dugme dolu tam" href="#/debi/' + id + '">Yeni debi ölçümü</a><ul class="liste">' +
    (s.olc.slice().sort(function (a, b) { return a.t < b.t ? 1 : -1; }).map(function (o) {
      return '<li><div class="ad"><b>' + f(o.Q, 3) + " m³/s</b><small>" + esc(tarih(o.t)) + " · " + YONTEM[o.y] + (o.not ? " · " + esc(o.not) : "") + '</small></div><button class="dugme sil" data-o="' + esc(o.id) + '" aria-label="' + esc(tarih(o.t)) + ' ölçümünü sil">Sil</button></li>';
    }).join("") || '<li class="soluk">Kayıtlı ölçüm yok.</li>') +
    '</ul><h2>İstasyon</h2><div class="sira"><a class="dugme" href="#/duzenle/' + id + '">Düzenle</a><button class="dugme sil" id="sil">İstasyonu sil</button></div>';
  $("sil").onclick = function () {
    if (!confirm(s.ad + " silinsin mi?" + (s.olc.length ? " " + s.olc.length + " ölçümü de silinir." : ""))) return;
    if (degistir(function () { ist = ist.filter(function (x) { return x.id !== s.id; }); })) { location.hash = "#/"; bildir("İstasyon silindi."); }
  };
  ekran.querySelectorAll("[data-o]").forEach(function (b) {
    b.onclick = function () {
      if (confirm("Bu ölçüm silinsin mi?") && degistir(function () { s.olc = s.olc.filter(function (o) { return o.id !== b.dataset.o; }); })) ayrinti(bul(s.id));
    };
  });
}

/* ---- ekle / düzenle ---- */
function form(s) {
  var ipucu = "Haritaya dokunun, koordinat yazın ya da Google Haritalar'dan kopyaladığınız koordinatı Enlem alanına yapıştırın.", igne = null;
  ekran.innerHTML = '<label>İstasyon adı veya kodu<input id="ad" autocomplete="off"></label><h2>Konum</h2>' +
    '<button class="dugme dolu tam" id="al">Bulunduğum konumu al</button><p class="soluk" id="bilgi" role="status" style="margin-top:10px"></p>' +
    '<div class="harita" id="h" role="region" aria-label="Konum seçme haritası"></div>' +
    '<div class="iki"><label>Enlem<input id="enlem" autocomplete="off"></label><label>Boylam<input id="boylam" autocomplete="off"></label></div>' +
    '<label>Not (isteğe bağlı)<textarea id="not" rows="3" placeholder="Ulaşım, anahtar, dikkat edilecekler"></textarea></label><button class="dugme dolu tam" id="kaydet">İstasyonu kaydet</button>';
  function bilgi(t, h) { $("bilgi").textContent = t; $("bilgi").className = h ? "hata" : "soluk"; }
  harita = Konum.harita("h");
  function yaz(c, odak, t) {
    if (c) {
      $("enlem").value = c[0].toFixed(6); $("boylam").value = c[1].toFixed(6);
      if (igne) igne.setLatLng(c); else {
        igne = L.marker(c, { icon: Konum.igne(), draggable: true, title: "İstasyon konumu" }).addTo(harita);
        igne.on("dragend", function () { var p = igne.getLatLng().wrap(); yaz([p.lat, p.lng]); });
      }
      if (odak) harita.setView(c, 15);
      if (!Konum.turkiyede(c)) { bilgi("Bu konum Türkiye dışında görünüyor. Enlem ve boylamı kontrol edin.", true); return; }
    } else if (igne) { igne.remove(); igne = null; }
    bilgi(t || (c ? "Konum seçildi. İğneyi sürükleyerek düzeltebilirsiniz." : ipucu));
  }
  function oku() { return !$("enlem").value.trim() && !$("boylam").value.trim() ? null : Konum.oku({ enlem: $("enlem").value, boylam: $("boylam").value }) || undefined; }
  $("ad").value = s ? s.ad : ""; $("not").value = s ? s.not : ""; yaz(s && Konum.oku(s), true);
  harita.on("click", function (e) { var p = e.latlng.wrap(); yaz([p.lat, p.lng]); });
  ["enlem", "boylam"].forEach(function (i) {
    $(i).onchange = function () {
      var c = Konum.cift(this.value) || oku();
      if (c) yaz(c, true);
      else { yaz(null); if (c === undefined && /^https?:/i.test(this.value.trim())) bilgi("Bu bağlantıdan koordinat okunamadı. Google Haritalar'da noktaya basılı tutup çıkan koordinatı yapıştırın.", true); }
    };
  });
  $("al").onclick = function () {
    var b = this; b.disabled = true; bilgi("Konum alınıyor…");
    Konum.cihaz().then(function (p) {
      if (b.isConnected) yaz([p.enlem, p.boylam], true, "Konum alındı, hata payı yaklaşık " + p.hata + " m." + (p.hata > 50 ? " Açık alanda tekrar deneyin veya iğneyi düzeltin." : ""));
    }, function (e) { if (b.isConnected) bilgi(e.message, true); }).then(function () { b.disabled = false; });
  };
  $("kaydet").onclick = function () {
    var ad = $("ad").value.trim(), c = oku(), n = $("not").value.trim(), id = s ? s.id : yeniId();
    if (!ad) { bildir("İstasyon adını yazın."); $("ad").focus(); return; }
    if (c === undefined) { bildir("Enlem veya boylam geçersiz. İkisini de girin ya da ikisini de boş bırakın."); $("enlem").focus(); return; }
    if (degistir(function () {
      var x = s ? bul(id) : { id: id, olc: [] }; if (!s) ist.push(x);
      x.ad = ad; x.not = n; x.enlem = c ? c[0] : null; x.boylam = c ? c[1] : null;
    })) {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
      location.replace("#/ist/" + encodeURIComponent(id)); bildir("İstasyon kaydedildi.");
    }
  };
}

/* ---- harita ---- */
function haritaEkrani() {
  var k = ist.filter(function (s) { return Konum.oku(s); });
  ekran.innerHTML = '<div class="harita buyuk" id="h"></div><p class="soluk">' + (k.length ? k.length + " istasyon. Yol tarifi için iğneye dokunun." : "Konumu kayıtlı istasyon yok.") + "</p>";
  harita = Konum.harita("h");
  var m = k.map(function (s) {
    var c = Konum.oku(s);
    return L.marker(c, { icon: Konum.igne(), title: s.ad, alt: s.ad }).addTo(harita).bindPopup('<b>' + esc(s.ad) + '</b><br><a href="#/ist/' + encodeURIComponent(s.id) + '">İstasyonu aç</a><br>' + git(c));
  });
  if (m.length) harita.fitBounds(L.featureGroup(m).getBounds().pad(0.2), { maxZoom: 14 });
}

/* ---- debi ---- */
/* Hız-alan, orta kesit yöntemi: q = v · d · (sonraki mesafe − önceki mesafe) / 2 */
function hesapla(t) {
  var n = Konum.sayi, r = { Q: NaN, A: null, V: null, uyari: "" };
  if (t.y === "kova") { var l = n(t.litre), s = n(t.sure); if (l > 0 && s > 0) r.Q = l / 1000 / s; else r.uyari = "Kovanın hacmini ve dolma süresini girin."; return r; }
  if (t.y === "yuzdurme") {
    var u = n(t.uzun), z = n(t.sure2), g = n(t.gen), d = n(t.der), k = n(t.kat);
    if (u > 0 && z > 0 && g > 0 && d > 0 && k > 0 && k <= 1) { r.A = g * d; r.V = u / z * k; r.Q = r.A * r.V; }
    else r.uyari = "Tüm alanları girin. Düzeltme katsayısı 0 ile 1 arasında olmalı.";
    return r;
  }
  var p = [], hatali = 0;
  t.sat.forEach(function (x, i) {
    if (x.every(function (v) { return !String(v).trim(); })) return;
    var a = n(x[0]), d = n(x[1]), bos1 = !String(x[2]).trim(), bos2 = !String(x[3]).trim(), v1 = n(x[2]), v2 = n(x[3]);
    if (!(d >= 0) || !isFinite(a) || (d > 0 && !isFinite(v1)) || (!bos1 && !isFinite(v1)) || (!bos2 && !isFinite(v2))) { hatali = hatali || i + 1; return; }
    p.push({ x: a, d: d, v: d === 0 ? 0 : bos2 ? v1 : (v1 + v2) / 2 });
  });
  if (hatali) { r.uyari = hatali + ". satır eksik veya hatalı."; return r; }
  if (p.length < 3) { r.uyari = "En az 3 satır girin: iki kıyı ve arada en az bir dikey."; return r; }
  p.sort(function (a, b) { return a.x - b.x; });
  if (p.some(function (o, i) { return i && o.x === p[i - 1].x; })) { r.uyari = "Aynı mesafe iki kez girilmiş."; return r; }
  var Q = 0, A = 0;
  p.forEach(function (o, i) { var w = ((p[i + 1] || o).x - (p[i - 1] || o).x) / 2; A += o.d * w; Q += o.v * o.d * w; });
  r.p = p; r.A = A; r.V = A > 0 ? Q / A : null; r.Q = Q;
  if (!(Q > 0)) r.uyari = "Debi sıfırdan büyük çıkmadı; derinlik ve hızları kontrol edin.";
  else if (p[0].d || p[p.length - 1].d) r.uyari = "Kıyı noktalarının derinliği 0 değil; kıyı kesimi eksik hesaplanabilir.";
  return r;
}
function kesit(p) {
  var W = 340, H = 110, x0 = p[0].x, g = p[p.length - 1].x - x0, dm = Math.max.apply(null, p.map(function (o) { return o.d; }));
  if (!(dm > 0)) return "";
  var X = function (o) { return 5 + (o.x - x0) / g * (W - 10); }, Y = function (o) { return 8 + o.d / dm * 80; };
  return '<svg class="kesit" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Girilen derinliklere göre akarsu kesiti"><polygon points="5,8 ' + p.map(function (o) { return X(o) + "," + Y(o); }).join(" ") + " " + (W - 5) + ',8" fill="var(--nehir)" opacity=".35"/>' +
    p.map(function (o) { return '<line x1="' + X(o) + '" x2="' + X(o) + '" y1="8" y2="' + Y(o) + '" stroke="var(--nehir)"/>'; }).join("") +
    '<line x1="0" x2="' + W + '" y1="8" y2="8" stroke="var(--nehir)" stroke-width="2"/><text x="5" y="106" font-size="12" fill="currentColor">Genişlik ' + f(g, 2) + " m · en derin " + f(dm, 2) + " m</text></svg>";
}
function bosTaslak() { return { y: "alan", ist: "", sat: [["0", "0", "", ""], ["", "", "", ""], ["", "", "", ""], ["", "", "", ""], ["", "0", "", ""]], kat: "0,85" }; }
function debiEkrani(istId) {
  var t = Object.assign(bosTaslak(), oku(TASLAK)), son;
  if (!Array.isArray(t.sat)) t.sat = bosTaslak().sat;
  if (!YONTEM[t.y]) t.y = "alan";
  if (istId) t.ist = istId;
  if (!bul(t.ist)) t.ist = "";
  var alan = function (k, ad) { return "<label>" + ad + '<input data-k="' + k + '" inputmode="decimal" autocomplete="off" value="' + esc(t[k]) + '"></label>'; };
  ekran.innerHTML = '<label>Ölçüm yöntemi<select id="y">' + Object.keys(YONTEM).map(function (k) { return '<option value="' + k + '"' + (k === t.y ? " selected" : "") + ">" + YONTEM[k] + "</option>"; }).join("") + '</select></label><div id="girdi"></div><div class="sonuc" id="sonuc" aria-live="polite"></div>' +
    '<h2>Kaydet</h2>' + (ist.length ? '<div class="iki"><label>İstasyon<select id="is"><option value="">Seçin</option>' + ist.slice().sort(function (a, b) { return a.ad.localeCompare(b.ad, "tr", { numeric: true }); }).map(function (s) { return '<option value="' + esc(s.id) + '"' + (s.id === t.ist ? " selected" : "") + ">" + esc(s.ad) + "</option>"; }).join("") +
    '</select></label><label>Tarih<input id="ta" type="date" value="' + bugun() + '"></label></div><label>Not (isteğe bağlı)<input id="n" autocomplete="off"></label><button class="dugme dolu tam" id="ok">Ölçümü kaydet</button>' : '<p class="soluk">Hesabı kaydetmek için önce istasyon ekleyin.</p><a class="dugme tam" href="#/yeni">İstasyon ekle</a>') +
    '<button class="dugme tam" id="tem" style="margin-top:10px">Girdileri temizle</button>';
  function guncelle() {
    try { localStorage.setItem(TASLAK, JSON.stringify(t)); } catch (e) {}
    son = hesapla(t);
    $("sonuc").innerHTML = '<div class="q">' + f(son.Q, 3) + " <span>m³/s" + (isFinite(son.Q) ? " · " + f(son.Q * 1000, son.Q < 0.01 ? 2 : 0) + " L/s" : "") + "</span></div>" +
      (son.A ? '<div class="soluk">Alan ' + f(son.A, 2) + " m² · Ortalama hız " + f(son.V, 3) + " m/s</div>" : "") + (son.uyari ? '<div class="soluk" style="margin-top:4px">' + son.uyari + "</div>" : "") + (son.p ? kesit(son.p) : "");
  }
  function girdi() {
    $("girdi").innerHTML = t.y === "kova" ? '<div class="iki">' + alan("litre", "Kova hacmi (litre)") + alan("sure", "Dolma süresi (sn)") + "</div>"
      : t.y === "yuzdurme" ? '<div class="iki">' + alan("uzun", "Yol uzunluğu (m)") + alan("sure2", "Geçiş süresi (sn)") + alan("gen", "Su genişliği (m)") + alan("der", "Ortalama derinlik (m)") + alan("kat", "Düzeltme katsayısı") + "</div>"
      : '<p class="soluk">Kıyıdan kıyıya her dikeyi girin. İki noktada (0,2 ve 0,8) hız ölçtüyseniz 2. hızı da yazın; ortalaması alınır.</p><div class="dik bas"><span></span><span>Mesafe m</span><span>Derinlik m</span><span>Hız m/s</span><span>2. hız</span><span></span></div>' +
        t.sat.map(function (r, i) { return '<div class="dik"><span>' + (i + 1) + "</span>" + r.map(function (v, j) { return '<input inputmode="decimal" autocomplete="off" data-i="' + i + '" data-j="' + j + '" aria-label="' + (i + 1) + ". dikey " + ["mesafe", "derinlik", "hız", "ikinci hız"][j] + '" value="' + esc(v) + '">'; }).join("") + '<button data-x="' + i + '" aria-label="' + (i + 1) + '. dikeyi sil">×</button></div>'; }).join("") + '<button class="dugme" id="ekle">Dikey ekle</button>';
    guncelle();
  }
  $("girdi").oninput = function (e) { var d = e.target.dataset; if (d.k) t[d.k] = e.target.value; else t.sat[d.i][d.j] = e.target.value; guncelle(); };
  $("girdi").onclick = function (e) {
    if (e.target.id === "ekle") { t.sat.push(["", "", "", ""]); girdi(); ekran.querySelector('[data-i="' + (t.sat.length - 1) + '"]').focus(); }
    else if (e.target.dataset.x) { t.sat.splice(+e.target.dataset.x, 1); girdi(); }
  };
  $("y").onchange = function () { t.y = this.value; girdi(); };
  $("tem").onclick = function () { if (confirm("Girilen ölçüm değerleri silinsin mi?")) { var y = t.y, s = t.ist; t = bosTaslak(); t.y = y; t.ist = s; girdi(); } };
  if ($("ok")) {
    $("is").onchange = function () { t.ist = this.value; guncelle(); };
    $("ok").onclick = function () {
      if (!(son.Q > 0)) { bildir(son.uyari); return; }
      if (!t.ist) { bildir("İstasyon seçin."); $("is").focus(); return; }
      if (!$("ta").value) { bildir("Tarih seçin."); $("ta").focus(); return; }
      var g = t.y === "alan" ? { sat: t.sat } : t.y === "kova" ? { litre: t.litre, sure: t.sure } : { uzun: t.uzun, sure2: t.sure2, gen: t.gen, der: t.der, kat: t.kat };
      if (degistir(function () { bul(t.ist).olc.push({ id: yeniId(), t: $("ta").value, y: t.y, Q: son.Q, A: son.A, V: son.V, not: $("n").value.trim(), gir: g }); })) {
        try { localStorage.removeItem(TASLAK); } catch (e) {}
        location.hash = "#/ist/" + encodeURIComponent(t.ist); bildir("Ölçüm kaydedildi.");
      }
    };
  }
  girdi();
}

/* ---- gezinme ---- */
function yonlendir() {
  var y = location.hash.replace(/^#\/?/, "").split("/"), s = y[1] ? bul(decodeURIComponent(y[1])) : null, b = "İstasyonlar", sekme = "ist", geri = "#/";
  if (harita) { harita.remove(); harita = null; }
  if ((y[0] === "ist" || y[0] === "duzenle") && !s) { location.replace("#/"); return; }
  if (y[0] === "harita") { b = "Harita"; sekme = "harita"; haritaEkrani(); }
  else if (y[0] === "debi") { b = "Debi hesapla"; sekme = "debi"; debiEkrani(s && s.id); }
  else if (y[0] === "yeni") { b = "Yeni istasyon"; form(null); }
  else if (y[0] === "duzenle") { b = "İstasyonu düzenle"; geri = "#/ist/" + y[1]; form(s); }
  else if (y[0] === "ist") { b = s.ad; ayrinti(s); }
  else listeEkrani();
  $("baslik").textContent = b; document.title = b + " · İstasyon Defteri";
  $("geri").hidden = !/^(yeni|duzenle|ist)$/.test(y[0]); $("geri").href = geri;
  document.querySelectorAll(".alt a").forEach(function (a) { if (a.dataset.s === sekme) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  scrollTo(0, 0);
}
addEventListener("hashchange", yonlendir);
// Başka sekmede yapılan değişikliği al; eski veriyle üzerine yazma.
addEventListener("storage", function (e) { if (e.key === ANAHTAR) { ist = listele(oku(ANAHTAR)); if (!/^#\/(yeni|duzenle|debi)/.test(location.hash)) yonlendir(); } });
yonlendir();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
})();
