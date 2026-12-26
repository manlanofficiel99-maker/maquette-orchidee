'use strict';
/* ---------- RÉGLAGES DU SALON ---------- */
const SALON = {
  tel: '+22676166668',
  whatsapp: '22676166668', // sans « + » ni espaces ; laisser vide ('') pour revenir au SMS
  soins: ['Tresses', 'Shampoing', 'Manucure', 'Pédicure', 'Vernis semi-permanent', 'Soin visage ou corps'],
  // jour (0 = dimanche) : [ouverture, fermeture] ; null = fermé
  horaires: { 0: [12, 21], 1: null, 2: [9, 21], 3: [9, 21], 4: [9, 21], 5: [9, 21], 6: [9, 21] }
};
const $ = id => document.getElementById(id), html = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const doux = matchMedia('(prefers-reduced-motion: reduce)').matches;
html.classList.add('js');
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
scrollTo(0, 0);

/* ---------- le film ---------- */
const cv = $('film'), ctx = cv.getContext('2d');
let VH = 0, VW = 0, WALK = 0, HOLD = 0, sale = true, dernier = -1, derniereImg = null;
const image = src => { const i = new Image(); i.onload = () => { sale = true; }; i.src = src; return i; };
const debut = image('assets/rue.webp'), arrivee = image('assets/accueil-large.webp');
const film = { n: 0, blobs: [], diff: [], ordre: [], bmp: new Map(), fini: false, secours: !('VideoDecoder' in window) };
if (!film.secours) {
  const w = new Worker('js/film-worker.js');
  w.onmessage = ({ data: m }) => {
    if (m.count) film.n = m.count;
    if (m.blob) { film.blobs[m.i] = m.blob; film.diff[m.i] = m.d; sale = true; }
    if (m.done) { film.n = film.blobs.length; film.ordre = distinctes(); film.fini = true; sale = true; }
    if (m.err) { film.secours = true; sale = true; }
  };
  w.onerror = () => { film.secours = true; sale = true; };
  const grand = Math.min(screen.width, screen.height) > 820;
  w.postMessage({ url: new URL(grand ? 'assets/entree.mp4' : 'assets/entree-mobile.mp4', location.href).href, cw: grand ? 1920 : 1280, ch: grand ? 1080 : 720 });
}
// Les images répétées par le générateur feraient un à-coup : on les saute.
function distinctes() {
  const d = film.diff, out = [];
  for (let i = 0; i < film.n; i++) {
    if (!film.blobs[i]) continue;
    if (i > 0 && i < film.n - 1 && d[i] < .25 * Math.min(d[i - 1] ?? 0, d[i + 1] ?? 0)) continue;
    out.push(i);
  }
  return out;
}
const proche = i => { for (let k = i; k >= 0; k--) if (film.blobs[k]) return k; return -1; };
function bitmap(i) {
  if (i < 0) return null;
  let e = film.bmp.get(i);
  if (e) { film.bmp.delete(i); film.bmp.set(i, e); return e.b; }
  e = { b: null }; film.bmp.set(i, e);
  createImageBitmap(film.blobs[i]).then(b => { e.b = b; sale = true; });
  if (film.bmp.size > 36) { const k = film.bmp.keys().next().value, o = film.bmp.get(k); if (o.b && o.b !== derniereImg) o.b.close(); film.bmp.delete(k); }
  return null;
}
// Point de l'image à garder au centre, le long de la marche
const REPERES = [[0, .515, .4], [.35, .55, .6], [.58, .59, .55], [.68, .56, .5], [1, .555, .52]];
function repere(p) {
  let k = 0; while (k < REPERES.length - 2 && p > REPERES[k + 1][0]) k++;
  const a = REPERES[k], b = REPERES[k + 1], t = clamp((p - a[0]) / (b[0] - a[0]));
  return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}
function peindre(img, alpha, p) {
  const iw = img.width, ih = img.height; if (!iw) return;
  const W = cv.width, H = cv.height, plein = Math.max(W / iw, H / ih);
  // Écran en hauteur : la façade entre d'abord entière, puis l'image grandit et enveloppe l'écran.
  const entier = W / (iw * .52), t = clamp(p / .34), s = entier < plein ? lerp(entier, plein, t * t * (3 - 2 * t)) : plein;
  const dw = iw * s, dh = ih * s, [fx, fy] = repere(p);
  const x = clamp(W / 2 - dw * fx, W - dw, 0), y = dh <= H ? 0 : clamp(H / 2 - dh * fy, H - dh, 0);
  ctx.globalAlpha = alpha; ctx.drawImage(img, x, y, dw, dh); ctx.globalAlpha = 1;
}
function dessiner(p) {
  if (!sale && Math.abs(p - dernier) < 1e-4) return;
  sale = false; dernier = p;
  if (cv.width && VH > VW) ctx.clearRect(0, 0, cv.width, cv.height);
  const seq = film.fini ? film.ordre : null, n = seq ? seq.length : film.n;
  if (film.secours || !film.blobs.length) {
    if (debut.naturalWidth) peindre(debut, 1, p);
    if (film.secours && arrivee.naturalWidth && p > .35) peindre(arrivee, clamp((p - .35) / .3), p);
    return;
  }
  const f = p * (n - 1), i = Math.floor(f), j = Math.min(n - 1, i + 1), t = f - i, at = k => seq ? seq[k] : k;
  for (let k = -3; k <= 8; k++) { const q = i + k; if (q >= 0 && q < n && film.blobs[at(q)]) bitmap(at(q)); }
  const a = bitmap(film.blobs[at(i)] ? at(i) : proche(at(i))), b = film.blobs[at(j)] ? bitmap(at(j)) : null;
  if (a) { peindre(a, 1, p); if (b && t > .01) peindre(b, t, p); derniereImg = a; }
  else if (derniereImg) peindre(derniereImg, 1, p);
  else if (debut.naturalWidth) peindre(debut, 1, p);
}

/* ---------- mise en page ---------- */
const haut = el => el.getBoundingClientRect().top + scrollY;
const photos = [...document.querySelectorAll('.photo')], ticket = document.querySelector('.ticket-zone');
function mesurer() {
  VH = innerHeight; VW = html.clientWidth;
  html.style.setProperty('--vh', VH + 'px');
  WALK = Math.round(VH * 2.4); HOLD = Math.round(VH * .45);
  $('entree').style.height = WALK + HOLD + 2 * VH + 'px';
  const r = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(cv.clientWidth * r); cv.height = Math.round(cv.clientHeight * r); sale = true;
}

/* ---------- défilement ---------- */
const lenis = doux || !window.Lenis ? null : new Lenis({ lerp: .1, autoRaf: false });
const nav = () => $('nav').offsetHeight;
function cible(h) {
  if (h === '#entree') return 0;
  if (h === '#salon') return haut($('feuille'));
  return haut(document.querySelector(h)) - nav() + 1;
}
function aller(h) {
  const y = cible(h);
  if (lenis) lenis.scrollTo(y, { duration: 1.8, easing: t => 1 - Math.pow(1 - t, 4), force: true }); else scrollTo(0, y);
}
document.querySelectorAll('[data-go]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); menu(false); aller(a.getAttribute('href')); }));

/* ---------- menu mobile ---------- */
function menu(on) {
  if (on === html.classList.contains('menu-ouvert')) return;
  html.classList.toggle('menu-ouvert', on); $('ouvre').setAttribute('aria-expanded', on);
  if (lenis) on ? lenis.stop() : lenis.start();
  (on ? $('ferme') : $('ouvre')).focus({ preventScroll: true });
}
$('ouvre').addEventListener('click', () => menu(true)); $('ferme').addEventListener('click', () => menu(false));
addEventListener('keydown', e => {
  if (!html.classList.contains('menu-ouvert')) return;
  if (e.key === 'Escape') menu(false);
  if (e.key === 'Tab') {
    const l = [...$('menu').querySelectorAll('a,button')], a = l[0], z = l[l.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }
});

/* ---------- rendu : tout lit la même position ---------- */
const montre = (el, o) => { el.style.opacity = o.toFixed(3); el.style.visibility = o > .01 ? 'visible' : 'hidden'; el.style.transform = `translateY(${((1 - o) * 18).toFixed(1)}px)`; };
const fenetre = (p, a, b, c, d) => clamp((p - a) / (b - a)) * (1 - clamp((p - c) / (d - c)));
const liens = [...document.querySelectorAll('#menu a[data-go]')];
function rendre(y) {
  const p = clamp(y / WALK);
  dessiner(p);
  const debutE = 1 - clamp((p - .06) / .12), seuil = fenetre(p, .24, .32, .46, .54), fin = clamp((p - .9) / .09);
  // Avec motion.js, le film se réduit jusqu'à la photo du salon : ses textes s'effacent d'abord.
  const sortie = window.mouvement ? clamp((y - WALK - HOLD) / (VH * .18)) : 0;
  montre($('e0'), window.mouvement ? 1 - clamp((p - .12) / .06) : debutE); montre($('indice'), debutE); montre($('e1'), seuil); montre($('e2'), fin * (1 - sortie));
  $('ombre').style.opacity = Math.max(debutE, seuil * .8, fin) * (1 - sortie);
  if (!doux) for (const f of photos) {
    const r = f.getBoundingClientRect();
    if (r.bottom > 0 && r.top < VH) f.firstElementChild.style.setProperty('--py', (-clamp((VH - r.top) / (VH + r.height)) * 10.7).toFixed(2) + '%');
  }
  const t = ticket.getBoundingClientRect().top;
  ticket.style.setProperty('--sorti', doux ? 1 : clamp((VH * .92 - t) / (VH * .5)).toFixed(3));
  let ici = null;
  for (const l of liens) if (document.querySelector(l.getAttribute('href')).getBoundingClientRect().top < VH * .45) ici = !ici || document.querySelector(l.getAttribute('href')).getBoundingClientRect().top > document.querySelector(ici.getAttribute('href')).getBoundingClientRect().top ? l : ici;
  for (const l of liens) l === ici ? l.setAttribute('aria-current', 'location') : l.removeAttribute('aria-current');
  if (window.mouvement) window.mouvement(y, p);
}
function boucle(t) { if (lenis) lenis.raf(t); rendre(scrollY); requestAnimationFrame(boucle); }
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vu'); io.unobserve(e.target); } }), { threshold: .15 });
document.querySelectorAll('.rv').forEach(el => io.observe(el));

/* ---------- rendez-vous (heure de Ouagadougou = UTC) ---------- */
const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const maintenant = new Date(), hNow = maintenant.getUTCHours(), auj = maintenant.getUTCDay();
function puce(boite, type, nom, valeur, texte, coche) {
  const l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span');
  Object.assign(i, { type, name: nom, value: valeur, checked: coche }); s.textContent = texte; l.append(i, s); boite.append(l); return i;
}
const cSoins = SALON.soins.map(s => puce($('p-soins'), 'checkbox', 'soin', s, s, false));
const dates = [];
for (let k = 0; dates.length < 6 && k < 14; k++) {
  const d = new Date(maintenant.getTime() + k * 864e5), h = SALON.horaires[d.getUTCDay()];
  if (!h || (k === 0 && hNow + 1 > h[1] - 1)) continue;
  const nom = JOURS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MOIS[d.getUTCMonth()];
  dates.push({ nom, h, k }); puce($('p-jours'), 'radio', 'jour', dates.length - 1, k === 0 ? 'Aujourd’hui' : nom, dates.length === 1);
}
const leJour = () => dates[+document.querySelector('[name=jour]:checked').value];
function heures() {
  const { h, k } = leJour(), sel = $('heure'), avant = sel.value; sel.replaceChildren();
  for (const [nom, a, b] of [['Matin', 0, 12], ['Après-midi', 12, 17], ['Soir', 17, 24]]) {
    const g = document.createElement('optgroup'); g.label = nom;
    for (let x = Math.max(a, h[0], k === 0 ? hNow + 1 : 0); x < Math.min(b, h[1]); x++) g.append(new Option(x + ' h', x + ' h'));
    if (g.children.length) sel.append(g);
  }
  if ([...sel.options].some(o => o.value === avant)) sel.value = avant;
}
const choisis = () => cSoins.filter(c => c.checked).map(c => c.value);
function message() {
  const n = $('prenom').value.trim();
  return `Bonjour L'Orchidée, ${n ? `je suis ${n}. J` : 'j'}e souhaite un rendez-vous ${leJour().nom.toLowerCase()} à ${$('heure').value} pour : ${choisis().join(', ')}. Merci de me confirmer.`;
}
let imprimes = [];
function ticketMaj() {
  const l = choisis();
  $('t-soins').replaceChildren(...(l.length ? l : ['Choisissez un soin']).map(s => { const li = document.createElement('li'); li.textContent = s; if (l.length && !imprimes.includes(s)) li.className = 'neuf'; return li; }));
  imprimes = l;
  $('t-jour').textContent = leJour().nom; $('t-heure').textContent = $('heure').value;
  if (l.length) erreur('');
}
function erreur(t) { $('err-soins').textContent = t; cSoins.forEach(c => t ? c.setAttribute('aria-invalid', 'true') : c.removeAttribute('aria-invalid')); }
function valide() {
  if (choisis().length) return true;
  erreur('Choisissez au moins un soin.');
  const y = haut($('fs-soins')) - nav() - 24; lenis ? lenis.scrollTo(y, { duration: .8 }) : scrollTo(0, y);
  cSoins[0].focus({ preventScroll: true }); return false;
}
$('form').addEventListener('change', e => { if (e.target.name === 'jour') heures(); $('etat').textContent = ''; ticketMaj(); });
$('form').addEventListener('submit', e => {
  e.preventDefault(); if (!valide()) return;
  const m = encodeURIComponent(message());
  $('etat').textContent = 'Votre message est prêt : il reste à appuyer sur Envoyer.';
  location.href = SALON.whatsapp ? `https://wa.me/${SALON.whatsapp}?text=${m}` : `sms:${SALON.tel}?&body=${m}`;
});
$('copie').addEventListener('click', async () => {
  if (!valide()) return;
  try { await navigator.clipboard.writeText(message()); $('etat').textContent = 'Message copié. Collez-le dans l’application de votre choix.'; }
  catch { $('etat').textContent = message(); }
});
if (!SALON.whatsapp) $('envoi').textContent = 'Envoyer par SMS';
document.querySelectorAll('[data-soin]').forEach(a => a.addEventListener('click', e => {
  e.preventDefault(); const c = cSoins.find(x => x.value === a.dataset.soin); if (c) c.checked = true; ticketMaj(); aller('#rdv');
}));
heures(); ticketMaj();
const hj = SALON.horaires[auj];
$('statut').textContent = hj && hNow >= hj[0] && hNow < hj[1] ? `Ouvert, jusqu’à ${hj[1]} h` : hj && hNow < hj[0] ? `Fermé, ouvre à ${hj[0]} h` : 'Fermé en ce moment';
document.querySelector(`#horaires [data-j="${auj}"]`).classList.add('auj');

let lw = innerWidth;
addEventListener('resize', () => { if (innerWidth !== lw || Math.abs(innerHeight - VH) > 120) { lw = innerWidth; mesurer(); } });
mesurer(); requestAnimationFrame(boucle);
