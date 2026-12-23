// Balimba leest – voortgang van een editie met rondes, en het gelijk houden van apparaten.
//
// De voortgang bestaat alleen uit dingen die erbij komen: "dit stukje is gelezen", "deze sticker
// is geplakt". Twee apparaten samenvoegen is daardoor simpel: alles van allebei telt mee, en er
// kan nooit iets verdwijnen.
//   stuk:    { "ronde.blad.stukje": tijd }
//   sticker: { "ronde.blad": [id, tijd] }
//
// Gelijk houden gaat via een privé-opslagplaats op GitHub van de ouder. De sleutel daarvan staat
// NOOIT in deze (openbare) code, alleen op de apparaten die de ouder zelf koppelt (ouders.html).

window.BalimbaSamen = (() => {
  "use strict";
  const KOPPEL = "balimba.koppel", APPARAAT = "balimba.apparaat";
  const lees = (k, anders) => { try { const v = localStorage.getItem(k); return v == null ? anders : JSON.parse(v); } catch (e) { return anders; } };
  const schrijf = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  // ---------- Samenvoegen ----------
  const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  // Neemt alleen over wat de juiste vorm heeft; de rest wordt genegeerd.
  function voegSamen(a, b) {
    const uit = { stuk: {}, sticker: {} };
    for (const v of [obj(a), obj(b)]) {
      for (const [k, t] of Object.entries(obj(v.stuk))) {
        if (!/^\d+\.\d+\.\d+$/.test(k) || typeof t !== "number") continue;
        uit.stuk[k] = k in uit.stuk ? Math.min(uit.stuk[k], t) : t;
      }
      for (const [k, s] of Object.entries(obj(v.sticker))) {
        if (!/^\d+\.\d+$/.test(k) || !Array.isArray(s) || !/^[a-z]+$/.test(s[0]) || typeof s[1] !== "number") continue;
        const nu = uit.sticker[k];
        // Dezelfde plek op twee apparaten beplakt: de eerste blijft (bij gelijke tijd de eerste van het alfabet).
        if (!nu || s[1] < nu[1] || (s[1] === nu[1] && s[0] < nu[0])) uit.sticker[k] = [s[0], s[1]];
      }
    }
    return uit;
  }
  const tekst = (v) => JSON.stringify([Object.entries(v.stuk).sort(), Object.entries(v.sticker).sort()]);
  const zelfde = (a, b) => tekst(a) === tekst(b);

  // Metingen gaan compact over de lijn: één rij per gelezen woord.
  const naarRij = (m) => [m.t, m.w, m.level, m.ronde, m.doorgang, m.msLees, m.oor ? 1 : 0, m.terug ? 1 : 0, m.uitkomst === "goed" ? 1 : 0];
  const vanRij = (r) => ({ t: r[0], w: r[1], level: r[2], ronde: r[3], doorgang: r[4], msLees: r[5], oor: !!r[6], terug: !!r[7], uitkomst: r[8] ? "goed" : "nog een keer" });
  function voegRijen(...lijsten) {
    const m = new Map();
    for (const l of lijsten) for (const r of Array.isArray(l) ? l : []) {
      if (Array.isArray(r) && typeof r[0] === "number" && typeof r[1] === "string" && /^[a-zà-ÿ'-]+$/i.test(r[1])) m.set(r[0] + "|" + r[1], r);
    }
    return [...m.values()].sort((a, b) => a[0] - b[0]);
  }

  // ---------- Koppeling ----------
  const koppeling = () => { const k = lees(KOPPEL, null); return k && k.r && k.t ? k : null; };
  const ontkoppel = () => { try { localStorage.removeItem(KOPPEL); } catch (e) { /* geen opslag */ } };
  function apparaat() {
    let a = lees(APPARAAT, null);
    if (!a) { a = Math.random().toString(36).slice(2, 10); schrijf(APPARAAT, a); }
    return a;
  }
  const naarB64 = (s) => { let b = ""; for (const x of new TextEncoder().encode(s)) b += String.fromCharCode(x); return btoa(b); };
  const vanB64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));
  // De koppelcode voor een ander apparaat: plek en sleutel samen in één reeks tekens.
  const maakCode = (k) => naarB64(JSON.stringify([k.r, k.t])).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  function leesCode(s) {
    try {
      const m = String(s).trim().match(/([A-Za-z0-9_-]{20,})\s*$/);
      const [r, t] = JSON.parse(vanB64(m[1].replace(/-/g, "+").replace(/_/g, "/")));
      return /^[\w.-]+\/[\w.-]+$/.test(r) && /^[\w-]+$/.test(t) ? { r, t } : null;
    } catch (e) { return null; }
  }

  class Fout extends Error { constructor(status, tekst) { super(tekst); this.status = status; } }
  async function api(k, pad, opties) {
    const stop = new AbortController(), wekker = setTimeout(() => stop.abort(), 15000);
    try {
      return await fetch("https://api.github.com/repos/" + k.r + pad, Object.assign({
        cache: "no-store", signal: stop.signal,
        headers: { Authorization: "Bearer " + k.t, Accept: "application/vnd.github+json" }
      }, opties));
    } catch (e) { throw new Fout(0, "Geen verbinding."); }
    finally { clearTimeout(wekker); }
  }
  const uitleg = (s) => s === 401 ? "De sleutel is verlopen of ingetrokken." : s === 403 ? "De sleutel mag hier niet schrijven." : s === 404 ? "De opslagplaats is niet gevonden met deze sleutel." : "GitHub gaf een foutmelding (" + s + ").";

  // Klopt de sleutel, en is de opslagplaats echt privé?
  async function controleer(k) {
    const r = await api(k, "");
    if (!r.ok) throw new Fout(r.status, uitleg(r.status));
    const info = await r.json();
    if (!info.private) throw new Fout(1, "Deze opslagplaats is openbaar. Zet hem eerst op privé (Private).");
    if (info.permissions && !info.permissions.push) throw new Fout(403, uitleg(403));
  }
  async function koppel(k) { await controleer(k); if (!schrijf(KOPPEL, k)) throw new Fout(2, "Dit apparaat kan de sleutel niet bewaren."); }

  async function haalBestand(k, pad) {
    const r = await api(k, "/contents/" + pad);
    if (r.status === 404) return { data: null, sha: null };
    if (!r.ok) throw new Fout(r.status, uitleg(r.status));
    const b = await r.json();
    // Boven 1 MB geeft GitHub de inhoud niet mee. Dan liever stoppen dan iets overschrijven.
    if (b.encoding !== "base64") throw new Fout(3, "Het bestand met de gegevens is te groot geworden.");
    return { data: JSON.parse(vanB64(b.content.replace(/\s/g, ""))), sha: b.sha };
  }
  // Ophalen, samenvoegen, terugschrijven. Was een ander apparaat net eerder, dan opnieuw.
  async function werkBij(k, pad, eigen, voeg, gelijk) {
    for (let poging = 0; poging < 5; poging++) {
      const { data, sha } = await haalBestand(k, pad);
      const samen = voeg(data, eigen);
      if (sha && gelijk(data, samen)) return samen;
      const lichaam = { message: "Voortgang bijgewerkt", content: naarB64(JSON.stringify(samen)) };
      if (sha) lichaam.sha = sha;
      const r = await api(k, "/contents/" + pad, { method: "PUT", body: JSON.stringify(lichaam) });
      if (r.ok) return samen;
      if (r.status !== 409 && r.status !== 422) throw new Fout(r.status, uitleg(r.status));
      await new Promise((ok) => setTimeout(ok, 200 + Math.random() * 600 * (poging + 1)));
    }
    throw new Fout(409, "Er schrijven te veel apparaten tegelijk.");
  }

  // ---------- Gelijktrekken ----------
  let status = { staat: koppeling() ? "wacht" : "los" };
  let bezig = null, nogEens = false;
  // editie: { map, opslag }. Geeft de samengevoegde voortgang terug, of null als er niet gekoppeld is.
  async function eenKeer(editie) {
    const k = koppeling();
    if (!k) { status = { staat: "los" }; return null; }
    try {
      const NS = editie.opslag;
      const samen = await werkBij(k, editie.map + "/voortgang.json", voegSamen(lees(NS + "voortgang", {}), {}), voegSamen, (a, b) => zelfde(voegSamen(a, {}), b));
      // Tijdens het ophalen kan ze hebben doorgespeeld: opnieuw samenvoegen met wat er nu staat.
      const nu = voegSamen(lees(NS + "voortgang", {}), samen);
      schrijf(NS + "voortgang", nu);
      // Metingen: elk apparaat heeft een eigen bestand, dus daar botst nooit iets.
      const eigen = lees(NS + "metingen", []);
      if (eigen.length && lees(NS + "gestuurd", 0) !== eigen.length) {
        await werkBij(k, editie.map + "/metingen-" + apparaat() + ".json", eigen.map(naarRij), voegRijen, (a, b) => JSON.stringify(a) === JSON.stringify(b));
        schrijf(NS + "gestuurd", eigen.length);
      }
      status = { staat: "goed", t: Date.now() };
      return nu;
    } catch (e) {
      status = { staat: "fout", reden: e instanceof Fout ? e.message : "Er ging iets mis bij het bijwerken." };
      return null;
    }
  }
  // Nooit twee keer tegelijk; komt er iets bij terwijl hij bezig is, dan daarna nog één keer.
  function trekGelijk(editie) {
    if (bezig) { nogEens = true; return bezig; }
    bezig = (async () => {
      let uit;
      do { nogEens = false; uit = await eenKeer(editie); } while (nogEens && status.staat === "goed");
      return uit;
    })().finally(() => { bezig = null; });
    return bezig;
  }

  // Voor het dashboard: de metingen van alle apparaten samen.
  async function alleMetingen(editie) {
    const eigen = lees(editie.opslag + "metingen", []).map(naarRij), k = koppeling();
    if (!k) return eigen.map(vanRij);
    const r = await api(k, "/contents/" + editie.map);
    if (r.status === 404) return eigen.map(vanRij);
    if (!r.ok) throw new Fout(r.status, uitleg(r.status));
    const namen = (await r.json()).map((x) => x.name).filter((n) => /^metingen-\w+\.json$/.test(n));
    const alles = await Promise.all(namen.map((n) => haalBestand(k, editie.map + "/" + n).then((x) => x.data)));
    return voegRijen(eigen, ...alles).map(vanRij);
  }

  return { voegSamen, koppeling, koppel, ontkoppel, maakCode, leesCode, trekGelijk, alleMetingen, status: () => status };
})();
