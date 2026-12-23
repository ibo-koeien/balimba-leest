// Balimba leest – de tussenfeestjes op het circuit van anker 5.
//   pitstop:    na 4 bladen. De Grote Aap wisselt de banden en de auto krijgt een regenboogturbo.
//   vliegauto:  na 8 bladen. De auto springt van de schans, krijgt vleugels en maakt een looping.
//   finish:     na 12 bladen. Door het finishlint; daarna volgt het grote feest met de beker.
// Elk feestje is een klein toneelstuk van een paar seconden, getekend in één svg.

window.BalimbaFeest = (() => {
  "use strict";
  const SVG = "http://www.w3.org/2000/svg";
  const REGENBOOG = ["#ff6f8f", "#ffb04d", "#ffe066", "#7ed69a", "#6fb7ff", "#b48cf0"];
  let beurt = 0;                          // elk nieuw feestje maakt het vorige ongeldig
  let audio = null;                       // functie die de AudioContext geeft

  // ---------- Tekenen ----------
  function maak(ouder, naam, attrs, klas) {
    const e = document.createElementNS(SVG, naam);
    for (const k of Object.keys(attrs || {})) e.setAttribute(k, attrs[k]);
    if (klas) e.setAttribute("class", klas);
    ouder.appendChild(e);
    return e;
  }
  const groep = (ouder, x, y, klas) => { const g = maak(ouder, "g", {}, klas); if (x != null) g.style.transform = "translate(" + x + "px," + y + "px)"; return g; };

  // De auto staat met zijn midden onder op (0,0). Wielen, turbo en vleugels zijn los te bewegen.
  function auto(ouder, stand) {
    const plek = groep(ouder, 0, 0), kantel = groep(plek), g = maak(kantel, "g", { transform: "scale(1.7) translate(-80 -139)" });
    const turbo = maak(g, "g", { transform: "translate(8 104)" }), vlam = groep(turbo);
    REGENBOOG.forEach((k, i) => maak(vlam, "path", { d: "M4 " + (i * 5 - 14) + " q-22 -7 -44 0 t-44 0", fill: "none", stroke: k, "stroke-width": 5.4 }));
    vlam.style.transform = stand >= 1 ? "scale(1)" : "scale(0)";
    const achter = maak(g, "g", { transform: "translate(66 88)" }), vleugelA = groep(achter, null, null, "f-vleugel-vak");
    maak(groep(vleugelA, null, null, "f-vleugel"), "path", { d: "M0 0 Q-16 -52 -62 -58 Q-54 -44 -60 -38 Q-46 -34 -48 -24 Q-32 -22 -32 -10 Q-16 -8 0 0Z", fill: "#e9dcff", stroke: "#a98be0", "stroke-width": 3, "stroke-linejoin": "round" });
    maak(g, "use", { href: "#t-autolijf", width: 160, height: 150 });
    const wielen = [[38, 120], [124, 120]].map(([x, y]) => {
      const as = maak(g, "g", { transform: "translate(" + x + " " + y + ")" }), los = groep(as), w = groep(los);
      maak(w, "use", { href: "#t-wiel", x: -20, y: -20, width: 40, height: 40 });
      return { los, w };
    });
    const voor = maak(g, "g", { transform: "translate(74 94)" }), vleugelV = groep(voor, null, null, "f-vleugel-vak");
    maak(groep(vleugelV, null, null, "f-vleugel"), "path", { d: "M0 0 Q-10 -56 -58 -70 Q-52 -54 -58 -48 Q-42 -44 -46 -32 Q-28 -30 -30 -16 Q-14 -12 0 0Z", fill: "#fff", stroke: "#a98be0", "stroke-width": 3, "stroke-linejoin": "round" });
    for (const v of [vleugelA, vleugelV]) v.style.transform = stand >= 2 ? "scale(1)" : "scale(0)";
    return { plek, kantel, vlam, wielen, vleugels: [vleugelA, vleugelV] };
  }

  // De Grote Aap: dezelfde dansende aap als na een blad, met iets in zijn hand.
  function aap(ouder, x, y, schaal, inHand) {
    const plek = groep(ouder, x, y), g = maak(plek, "g", { transform: "scale(" + schaal + ") translate(-120 -246)" }, "gorilla-deel gorilla");
    for (const kind of document.getElementById("gorilla").children) g.appendChild(kind.cloneNode(true));
    const arm = g.querySelector(".g-arm.g-rechts");
    if (inHand && arm) {
      const vast = document.createElementNS(SVG, "g");
      vast.innerHTML = inHand;
      arm.insertBefore(vast, arm.firstChild);
    }
    return plek;
  }
  const SLEUTEL = '<g transform="translate(213 58) rotate(28)"><path d="M-6 6 V-52 a17 17 0 1 1 12 0 V6Z" fill="#c9cfdd" stroke="#6b7288" stroke-width="3" stroke-linejoin="round"/><path d="M-6 -86 h12 v18 h-12z" fill="#dfe9ff"/></g>';
  const VLAG = '<g transform="translate(213 58) rotate(12)"><path d="M0 20 V-88" stroke="#8a5a34" stroke-width="7" stroke-linecap="round"/><g class="f-vlag"><path d="M3 -88 h72 v48 h-72z" fill="#fff" stroke="#2b1b4a" stroke-width="3"/><path d="M4 -87 h18 v16 h-18z M40 -87 h18 v16 h-18z M22 -71 h18 v16 h-18z M58 -71 h16 v16 h-16z M4 -55 h18 v14 h-18z M40 -55 h18 v14 h-18z" fill="#2b1b4a"/></g></g>';

  // ---------- Geluid: brommen, ratelen, zoeven ----------
  function klank(soort, van, naar, duur, hard, uitstel) {
    try {
      const a = audio && audio();
      if (!a) return;
      const t = a.currentTime + (uitstel || 0), o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain();
      o.type = soort; f.type = "lowpass"; f.frequency.value = soort === "sawtooth" ? 700 : 4000;
      o.frequency.setValueAtTime(van, t); o.frequency.exponentialRampToValueAtTime(naar, t + duur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(hard, t + Math.min(0.06, duur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + duur);
      o.connect(f).connect(g).connect(a.destination); o.start(t); o.stop(t + duur + 0.05);
    } catch (e) { /* geen geluid */ }
  }
  const brom = (duur, omhoog) => klank("sawtooth", omhoog ? 70 : 170, omhoog ? 230 : 60, duur, 0.16);
  const ratel = () => { for (let i = 0; i < 7; i++) klank("square", 420 + i * 22, 300, 0.05, 0.05, i * 0.07); };
  const zoef = () => klank("sine", 260, 1200, 0.55, 0.14);
  const plop = (hz) => klank("sine", hz, hz * 1.6, 0.14, 0.2);

  // ---------- Regie ----------
  function regie(svg) {
    const mijn = ++beurt, rustig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const geldig = () => mijn === beurt && !svg.closest(".verborgen");
    // Beweeg en blijf daarna staan waar het eindigt. Geeft een belofte die klaar is als de beweging klaar is.
    const beweeg = (el, stappen, duur, verloop, uitstel) => new Promise((ok) => {
      const eind = stappen[stappen.length - 1], frames = stappen.map((s) => (typeof s === "string" ? { transform: s } : s));
      const zetEind = () => { Object.assign(el.style, typeof eind === "string" ? { transform: eind } : eind); ok(); };
      if (rustig || !el.animate) { zetEind(); return; }
      const a = el.animate(frames, { duration: duur, easing: verloop || "ease-in-out", delay: uitstel || 0, fill: "both" });
      a.onfinish = () => { zetEind(); a.cancel(); };
      a.oncancel = ok;
    });
    const wacht = (ms) => new Promise((ok) => setTimeout(ok, rustig ? Math.min(ms, 150) : ms));
    const rol = (car, graden, duur, verloop) => car.wielen.forEach((x) => beweeg(x.w, ["rotate(0deg)", "rotate(" + graden + "deg)"], duur, verloop));
    // Sterren en rondjes die uit één punt wegspringen.
    const spat = (ouder, x, y, aantal, ver) => {
      if (rustig) return;
      for (let i = 0; i < aantal; i++) {
        const g = groep(ouder, x, y), hoek = (Math.PI * 2 * i) / aantal + Math.random() * 0.4, r = ver * (0.6 + Math.random() * 0.6), k = REGENBOOG[i % 6];
        if (i % 2) maak(g, "circle", { r: 9, fill: k });
        else maak(g, "path", { d: "M0 -16 L4.5 -5 16 -4 7 4 10 15 0 9 -10 15 -7 4 -16 -4 -4.5 -5Z", fill: k });
        const naar = (s, m) => "translate(" + (x + Math.cos(hoek) * r * m) + "px," + (y + Math.sin(hoek) * r * m) + "px) scale(" + s + ") rotate(" + hoek * 90 + "deg)";
        beweeg(g, [{ transform: naar(0.2, 0), opacity: 1 }, { transform: naar(1.3, 0.8), opacity: 1 }, { transform: naar(0.6, 1.1), opacity: 0 }], 900, "ease-out").then(() => g.remove());
      }
    };
    return { geldig, beweeg, wacht, rol, spat, rustig };
  }

  const kader = (svg) => svg.setAttribute("viewBox", window.innerHeight > window.innerWidth ? "190 -190 620 900" : "0 -120 1000 770");

  // Het decor loopt ver buiten beeld door, zodat het op elk scherm vult.
  function decor(svg, grond) {
    svg.innerHTML = "";
    kader(svg);
    const G = groep(svg);
    maak(G, "rect", { x: -3000, y: grond - 34, width: 7000, height: 2000, fill: "#9ad3aa" });
    maak(G, "rect", { x: -3000, y: grond - 26, width: 7000, height: 92, fill: "#fff" });
    maak(G, "path", { d: "M-3000 " + (grond - 21) + " H4000 M-3000 " + (grond + 61) + " H4000", stroke: "#ff7b8e", "stroke-width": 10, "stroke-dasharray": "36 36" });
    maak(G, "rect", { x: -3000, y: grond - 16, width: 7000, height: 72, fill: "#6f6a86" });
    maak(G, "path", { d: "M-3000 " + (grond + 34) + " H4000", stroke: "#fff", "stroke-width": 6, "stroke-dasharray": "50 40" });
    return G;
  }
  const op = (x, y) => "translate(" + x + "px," + y + "px)";

  // ---------- 4 bladen: de pitstop ----------
  async function pitstop(svg) {
    const Y = 470, r = regie(svg), wereld = decor(svg, Y);
    // De garage
    const garage = groep(wereld, 500, Y - 30);
    garage.innerHTML = '<path d="M-270 0 V-250 H270 V0" fill="#fff6e6" stroke="#5d2fc4" stroke-width="8" stroke-linejoin="round"/><path d="M-296 -250 H296 L270 -316 H-270Z" fill="#8a4fff" stroke="#5d2fc4" stroke-width="8" stroke-linejoin="round"/><path d="M-222 0 V-190 H222 V0Z" fill="#d9cdf5"/><path d="M-222 -160 H222 M-222 -130 H222" stroke="#c3b3ea" stroke-width="5"/><text x="0" y="-266" text-anchor="middle" font-size="46" font-weight="700" fill="#fff" font-family="Andika, sans-serif">pitstop</text>';
    const baas = aap(wereld, 610, Y + 4, 1.05, SLEUTEL);
    const spetters = groep(svg);
    const car = auto(wereld, 0);
    car.plek.style.transform = op(-700, Y + 40);
    wereld.append(baas, car.plek);
    await r.wacht(500); if (!r.geldig()) return;
    brom(1.3, false); r.rol(car, 900, 1300, "ease-out");
    await r.beweeg(car.plek, [op(-700, Y + 40), op(440, Y + 40), op(420, Y + 40)], 1400, "cubic-bezier(.2,.7,.3,1)"); if (!r.geldig()) return;
    // Omhoog op de krik
    plop(240); await r.beweeg(car.kantel, ["translateY(0px)", "translateY(-62px)", "translateY(-54px)"], 450);
    ratel(); await r.wacht(550); if (!r.geldig()) return;
    // Oude banden eraf
    await Promise.all(car.wielen.map(({ los }, i) => r.beweeg(los, [op(0, 0), op(-10, 32), op(-560, 32)], 800, "ease-in", i * 160)));
    if (!r.geldig()) return;
    car.wielen.forEach(({ los, w }) => { los.style.transform = op(620, 32); w.innerHTML = ""; maak(w, "use", { href: "#t-wielregen", x: -22, y: -22, width: 44, height: 44 }); });
    // Regenboogbanden erop
    await Promise.all(car.wielen.slice().reverse().map(async (x, i) => {
      r.beweeg(x.w, ["rotate(0deg)", "rotate(-900deg)"], 800, "ease-out", i * 260);
      await r.beweeg(x.los, [op(620, 32), op(0, 32), op(0, 0)], 850, "ease-out", i * 260);
      plop(500 + i * 200);
    }));
    if (!r.geldig()) return;
    ratel(); await r.wacht(550);
    await r.beweeg(car.kantel, ["translateY(-54px)", "translateY(0px)", "translateY(-10px)", "translateY(0px)"], 420);
    if (!r.geldig()) return;
    // De regenboogturbo gaat aan
    r.spat(spetters, 420, Y - 70, 18, 260); zoef(); brom(1.1, true);
    r.beweeg(car.vlam, ["scale(0)", "scale(1.25)", "scale(1)"], 600);
    await r.beweeg(car.kantel, ["rotate(0deg)", "rotate(-7deg)", "rotate(-4deg)", "rotate(-7deg)", "rotate(0deg)"], 700);
    if (!r.geldig()) return;
    // Een rondje op volle snelheid, en weer terug voor de foto
    r.rol(car, 1100, 900, "ease-in");
    await r.beweeg(car.plek, [op(420, Y + 40), op(380, Y + 40), op(2100, Y + 40)], 900, "ease-in"); if (!r.geldig()) return;
    brom(1.1, false); r.rol(car, 1100, 1100, "ease-out");
    await r.beweeg(car.plek, [op(-1100, Y + 40), op(410, Y + 40), op(390, Y + 40)], 1100, "cubic-bezier(.2,.7,.3,1)"); if (!r.geldig()) return;
    r.spat(spetters, 390, Y - 90, 16, 280);
  }

  // ---------- 8 bladen: de vliegende auto ----------
  async function vliegauto(svg) {
    const Y = 500, r = regie(svg), wereld = decor(svg, Y);
    const wolken = groep(wereld);
    for (const [x, y, s] of [[230, 90, 1], [760, 40, 1.25], [560, 210, 0.8], [330, -90, 1.1]]) maak(wolken, "path", { transform: "translate(" + x + " " + y + ") scale(" + s + ")", d: "M-70 20 a26 26 0 0 1 14 -46 a38 38 0 0 1 70 -8 a30 30 0 0 1 50 54Z", fill: "#fff", opacity: ".85" });
    const schans = groep(wereld, 290, Y + 40);
    schans.innerHTML = '<path d="M-130 0 Q40 -6 110 -120 V0Z" fill="#ffd24a" stroke="#d99a00" stroke-width="6" stroke-linejoin="round"/><path d="M-60 -3 L-20 -14 L0 0 M20 -34 L56 -60 L70 -20 L40 -8Z" fill="#ff7b8e"/>';
    aap(wereld, 610, Y + 36, 0.92);
    const spoor = groep(svg), car = auto(svg, 1), spetters = groep(svg);
    car.wielen.forEach(({ w }) => { w.innerHTML = ""; maak(w, "use", { href: "#t-wielregen", x: -22, y: -22, width: 44, height: 44 }); });
    car.plek.style.transform = op(-700, Y + 40);
    await r.wacht(500); if (!r.geldig()) return;
    brom(1.2, true); r.rol(car, 1000, 1150, "linear");
    await r.beweeg(car.plek, [op(-700, Y + 40), op(190, Y + 34)], 900, "linear"); if (!r.geldig()) return;
    // Van de schans de lucht in
    zoef(); r.beweeg(car.kantel, ["rotate(0deg)", "rotate(-38deg)", "rotate(-30deg)", "rotate(0deg)"], 1100);
    await r.beweeg(car.plek, [op(190, Y + 34), op(370, Y - 110), op(500, 220)], 800, "cubic-bezier(.3,.4,.4,1)"); if (!r.geldig()) return;
    // Hij valt... oei... en krijgt vleugels!
    await r.beweeg(car.plek, [op(500, 220), op(505, 262)], 380, "ease-in"); if (!r.geldig()) return;
    r.spat(spetters, 505, 170, 18, 280); plop(520); plop(780);
    await Promise.all(car.vleugels.map((v) => r.beweeg(v, ["scale(0)", "scale(1.5)", "scale(1.15)"], 480))); if (!r.geldig()) return;
    // Een looping, met een regenboog als spoor
    zoef();
    const M = [500, 170], R = 118, punten = Array.from({ length: 25 }, (_, i) => { const h = Math.PI / 2 - (Math.PI * 2 * i) / 24; return [M[0] + Math.cos(h) * R, M[1] + Math.sin(h) * R + 14]; });
    await r.beweeg(car.plek, [op(505, 262), op(punten[0][0], punten[0][1])], 200); if (!r.geldig()) return;
    if (!r.rustig) REGENBOOG.forEach((k, i) => {
      const straal = 108 + i * 9, omtrek = Math.PI * 2 * straal;
      const c = maak(spoor, "circle", { cx: M[0], cy: M[1] - 26, r: straal, fill: "none", stroke: k, "stroke-width": 9.6, "stroke-dasharray": omtrek, transform: "rotate(90 " + M[0] + " " + (M[1] - 26) + ") scale(1 -1) translate(0 " + -2 * (M[1] - 26) + ")" });
      r.beweeg(c, [{ strokeDashoffset: omtrek + "px" }, { strokeDashoffset: "0px" }], 1500, "linear").then(() => r.beweeg(c, [{ opacity: 1 }, { opacity: 0.35 }], 900));
    });
    r.beweeg(car.kantel, ["rotate(0deg)", "rotate(-360deg)"], 1500, "linear");
    await r.beweeg(car.plek, punten.map((p) => op(p[0], p[1])), 1500, "linear"); if (!r.geldig()) return;
    car.kantel.style.transform = "rotate(0deg)";
    r.spat(spetters, 500, 150, 22, 320);
    // Blijven zweven boven de dansende aap
    await r.beweeg(car.plek, [op(punten[24][0], punten[24][1]), op(430, 255)], 700); if (!r.geldig() || r.rustig) return;
    car.plek.animate([{ transform: op(430, 255) }, { transform: op(470, 232) }, { transform: op(520, 258) }, { transform: op(475, 270) }, { transform: op(430, 255) }], { duration: 5200, iterations: Infinity, easing: "ease-in-out" });
  }

  // ---------- 12 bladen: door de finish ----------
  async function finish(svg) {
    const Y = 480, r = regie(svg), wereld = decor(svg, Y);
    const poort = groep(wereld, 560, Y - 20);
    let blokjes = "";
    for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2 === 0) blokjes += '<rect x="' + (-150 + i * 25) + '" y="' + (-330 + j * 25) + '" width="25" height="25" fill="#2b1b4a"/>';
    poort.innerHTML = '<path d="M-150 0 V-330 M150 0 V-330" stroke="#5d2fc4" stroke-width="16" stroke-linecap="round"/><rect x="-150" y="-330" width="300" height="50" fill="#fff"/>' + blokjes + '<rect x="-150" y="-330" width="300" height="50" fill="none" stroke="#5d2fc4" stroke-width="6"/><text x="0" y="-352" text-anchor="middle" font-size="62" font-weight="700" fill="#5d2fc4" stroke="#fff" stroke-width="10" paint-order="stroke" stroke-linejoin="round" font-family="Andika, sans-serif">finish</text>';
    aap(wereld, 606, Y - 6, 0.8, VLAG);
    const car = auto(svg, 2);
    car.wielen.forEach(({ w }) => { w.innerHTML = ""; maak(w, "use", { href: "#t-wielregen", x: -22, y: -22, width: 44, height: 44 }); });
    const lint = [groep(svg, 560, Y - 60), groep(svg, 560, Y - 60)], spetters = groep(svg);
    maak(lint[0], "path", { d: "M0 0 H-150", stroke: "#ff5f7e", "stroke-width": 16 });
    maak(lint[1], "path", { d: "M0 0 H150", stroke: "#ff5f7e", "stroke-width": 16 });
    car.plek.style.transform = op(-700, Y + 40);
    await r.wacht(450); if (!r.geldig()) return;
    brom(1.9, true); r.rol(car, 1600, 1900, "linear");
    await r.beweeg(car.plek, [op(-700, Y + 40), op(400, Y + 40)], 1500, "cubic-bezier(.3,.3,.8,.9)"); if (!r.geldig()) return;
    // Het lint knapt
    plop(700); r.spat(spetters, 560, Y - 90, 26, 420); r.spat(spetters, 560, Y - 260, 18, 360);
    r.beweeg(lint[0], [op(560, Y - 60), op(470, Y - 160) + " rotate(80deg)", { transform: op(380, Y + 30) + " rotate(170deg)", opacity: 0 }].map((s) => (typeof s === "string" ? { transform: s, opacity: 1 } : s)), 800, "ease-out");
    r.beweeg(lint[1], [op(560, Y - 60), op(650, Y - 180) + " rotate(-80deg)", { transform: op(760, Y + 30) + " rotate(-170deg)", opacity: 0 }].map((s) => (typeof s === "string" ? { transform: s, opacity: 1 } : s)), 800, "ease-out");
    await r.beweeg(car.plek, [op(400, Y + 40), op(700, Y - 10), op(2300, Y - 320)], 1200, "ease-in"); if (!r.geldig()) return;
    await r.wacht(300);
  }

  // Vuurpijlen boven het grote feest, zolang dat scherm open staat.
  async function vuurwerk(svg) {
    const mijn = ++beurt;
    svg.innerHTML = "";
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (let n = 0; n < 16 && mijn === beurt && !svg.closest(".verborgen"); n++) {
      const B = svg.clientWidth, H = svg.clientHeight, x = B * (0.12 + Math.random() * 0.76), y = H * (0.12 + Math.random() * 0.33), kleur = REGENBOOG[n % 6], ver = Math.min(B, H) * (0.12 + Math.random() * 0.08);
      svg.setAttribute("viewBox", "0 0 " + B + " " + H);
      const pijl = maak(svg, "circle", { r: 5, fill: kleur });
      klank("sine", 300, 1100, 0.5, 0.05);
      pijl.animate([{ transform: op(x, H) }, { transform: op(x, y) }], { duration: 550, easing: "ease-out", fill: "both" }).onfinish = () => {
        pijl.remove(); klank("triangle", 180, 60, 0.3, 0.12);
        for (let i = 0; i < 18; i++) {
          const h = (Math.PI * 2 * i) / 18, d = i % 2 ? ver : ver * 0.62, c = maak(svg, "circle", { r: i % 2 ? 6 : 4.5, fill: i % 3 ? kleur : "#fff4c2" });
          c.animate([{ transform: op(x, y), opacity: 1 }, { transform: op(x + Math.cos(h) * d, y + Math.sin(h) * d), opacity: 1, offset: 0.6 }, { transform: op(x + Math.cos(h) * d * 1.1, y + Math.sin(h) * d * 1.1 + 34), opacity: 0 }], { duration: 1300, easing: "ease-out", fill: "both" }).onfinish = () => c.remove();
        }
      };
      await new Promise((ok) => setTimeout(ok, 520 + Math.random() * 500));
    }
  }

  const stukken = { pitstop, vliegauto, finish };
  return { kader, zetGeluid: (f) => { audio = f; }, speel: (naam, svg) => stukken[naam](svg), vuurwerk, stop: () => { beurt++; } };
})();
