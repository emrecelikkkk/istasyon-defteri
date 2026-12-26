/* Konum yardımcıları: koordinat okuma, yol tarifi bağlantısı, cihaz konumu, harita iğnesi.
   Koordinatlar istasyon kaydında enlem ve boylam olarak saklanır. */
(function () {
  function gecerli(a, b) {
    return isFinite(a) && isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 && (a !== 0 || b !== 0);
  }
  // "37,575" ve "37.575" kabul edilir; başka karakter varsa NaN döner.
  function sayi(v) {
    var t = String(v == null ? "" : v).trim().replace(",", ".");
    return /^[+-]?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
  }
  // Yapıştırılan "37.575, 36.922" metnini veya uzun Google Haritalar bağlantısını [enlem, boylam] yapar.
  function cift(metin) {
    var t = String(metin || "").trim(), n = "([+-]?\\d+\\.\\d+)", m;
    if (/^https?:/i.test(t)) {
      try { t = decodeURIComponent(t); } catch (e) {}
      m = t.match(new RegExp("!3d" + n + "!4d" + n)) ||
          t.match(new RegExp("[?&](?:q|query|ll|destination)=" + n + ",[\\s+]*" + n)) ||
          t.match(new RegExp("@" + n + "," + n));
    } else {
      m = t.match(new RegExp("^\\(?" + n + "\\s*[,;\\s]\\s*" + n + "\\)?$")) ||
          t.match(/^([+-]?\d+,\d+)\s*[;\s]\s*([+-]?\d+,\d+)$/);
    }
    if (!m) return null;
    var a = sayi(m[1]), b = sayi(m[2]);
    return gecerli(a, b) ? [a, b] : null;
  }
  window.Konum = {
    gecerli: gecerli,
    sayi: sayi,
    cift: cift,
    oku: function (s) {
      var a = sayi(s && s.enlem), b = sayi(s && s.boylam);
      return gecerli(a, b) ? [a, b] : null;
    },
    turkiyede: function (c) { return c[0] > 35.5 && c[0] < 42.5 && c[1] > 25.5 && c[1] < 45; },
    // Başlangıç verilmez: Google Haritalar cihazın o anki konumunu kullanır ve navigasyonu başlatır.
    yolTarifi: function (c) {
      return "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(c[0] + "," + c[1]) +
        "&travelmode=driving&dir_action=navigate";
    },
    cihaz: function () {
      return new Promise(function (coz, red) {
        if (!navigator.geolocation) { red(new Error("Bu cihaz konum özelliğini desteklemiyor.")); return; }
        navigator.geolocation.getCurrentPosition(function (p) {
          coz({ enlem: p.coords.latitude, boylam: p.coords.longitude, hata: Math.round(p.coords.accuracy) });
        }, function (e) {
          red(new Error(e.code === 1 ? "Konum izni verilmedi. Tarayıcı ayarlarından bu site için konuma izin verin."
            : e.code === 3 ? "Konum zamanında alınamadı. Açık alanda tekrar deneyin."
            : "Konum alınamadı. Cihazın konum (GPS) ayarının açık olduğunu kontrol edin."));
        }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
      });
    },
    harita: function (id) {
      var h = L.map(id).setView([39, 35], 5);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(h);
      return h;
    },
    igne: function () {
      return L.divIcon({
        className: "", iconSize: [30, 40], iconAnchor: [15, 39], popupAnchor: [0, -36],
        html: '<svg width="30" height="40" viewBox="0 0 30 40" aria-hidden="true"><path d="M15 39C15 39 28 23 28 14A13 13 0 0 0 2 14C2 23 15 39 15 39Z" fill="#0f5c4c" stroke="#fff" stroke-width="2"/><circle cx="15" cy="14" r="5" fill="#fff"/></svg>'
      });
    }
  };
})();
