/* Nettoyage Borderouge — checklist du jour, contrôle encadrant, classement, options. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var el = function (tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  var S = { jour: null, filtre: 'tout', vue: 'jour', mdp: null, admin: null, oTab: 'equipe', occupe: {} };
  var ZONES = { 'Friteuses': ['🍟', '#e8a900'], 'Production': ['🔥', '#e4002b'], 'Caisse & salle': ['🧾', '#2f6fd6'], 'Plonge': ['💧', '#0f9aa8'],
    'Chambres froides': ['❄️', '#5bb3e6'], 'Arrières & vestiaires': ['🚪', '#7c4dbd'], 'Extérieur & poubelles': ['🗑️', '#2f9d4b'] };
  var ORDRE_Z = Object.keys(ZONES);
  var DUREE = { 4: 'Long', 3: 'Moyen', 2: 'Court', 1: 'Très rapide' };
  var COUL = { 4: '#e4002b', 3: '#e8a900', 2: '#2f6fd6', 1: '#2f9d4b' };
  var BRAVO = ['Bien joué', 'Top', 'Merci', 'Bravo', 'Nickel', 'Au top', 'Chapeau', 'Impeccable'];
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

  function fmt(n) { return String(Math.round((Number(n) || 0) * 10) / 10).replace('.', ','); }
  function base(l) { return l.depuis ? Math.max(1, Math.min(4, Math.round(l.points / 1.3))) : l.points; }
  function dt(d) { return new Date(d + 'T12:00:00Z'); }
  function longDate(d) { var x = dt(d); return JOURS[x.getUTCDay()] + ' ' + x.getUTCDate() + ' ' + MOIS[x.getUTCMonth()]; }
  function court(d) { var x = dt(d); return JOURS[x.getUTCDay()].slice(0, 3) + '. ' + ('0' + x.getUTCDate()).slice(-2) + '/' + ('0' + (x.getUTCMonth() + 1)).slice(-2); }
  function heure(s) { var m = String(s || '').match(/(\d{2}):(\d{2})/); return m ? m[1] + 'h' + m[2] : ''; }
  function addJ(d, n) { var x = dt(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
  function lsGet(k, def) { try { var v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  function toast(t, err) { var b = $('toast'); b.textContent = t; b.className = 'toast' + (err ? ' err' : ''); b.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { b.hidden = true; }, err ? 4500 : 2600); }

  /* ---------- confettis ---------- */
  function confetti(x, y, n) {
    var c = $('confetti'), g = c.getContext('2d'); c.width = innerWidth; c.height = innerHeight;
    var cols = ['#e4002b', '#1a1a1a', '#e8a900', '#ffffff', '#2f9d4b', '#2f6fd6'], P = [];
    for (var i = 0; i < (n || 70); i++) P.push({ x: x, y: y, vx: (Math.random() - .5) * 14, vy: -Math.random() * 14 - 4, r: Math.random() * 6 + 4, c: cols[i % cols.length], a: Math.random() * 6, va: (Math.random() - .5) * .4 });
    var t0 = performance.now();
    (function f(t) {
      g.clearRect(0, 0, c.width, c.height);
      P.forEach(function (p) { p.vy += .45; p.x += p.vx; p.y += p.vy; p.a += p.va; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.fillRect(-p.r / 2, -p.r / 3, p.r, p.r * .66); g.restore(); });
      if (t - t0 < 2200) requestAnimationFrame(f); else g.clearRect(0, 0, c.width, c.height);
    })(t0);
  }
  function plus(x, y, txt) { var p = el('div', 'plus', txt); p.style.left = (x - 30) + 'px'; p.style.top = (y - 30) + 'px'; document.body.append(p); setTimeout(function () { p.remove(); }, 1400); }

  /* ---------- chargement ---------- */
  function charger(silencieux) {
    return NT.srv('getJour').then(function (d) {
      var avant = S.jour; S.jour = d; lsSet('nt_jour', d); afficher();
      if (avant && avant.jour === d.jour) finJournee(avant);
    }).catch(function (e) {
      if (e.install) { $('msg').textContent = 'Appli en cours d\'installation'; $('etat').textContent = 'Le script du Sheet « NETTOYAGE LENBOR » n\'est pas encore relié (adresse à mettre dans config.js).'; return; }
      if (!silencieux) toast('Pas de mise à jour : ' + e.message, true);
      $('etat').textContent = 'Dernière mise à jour impossible (' + e.message + ').';
    });
  }

  function stats(L) {
    var tot = 0, ok = 0, faites = 0, n = L.length, nOk = 0;
    L.forEach(function (l) { tot += l.points; if (l.statut === 'Validé') { ok += l.points; nOk++; } if (l.statut === 'Validé' || l.statut === 'Fait') faites++; });
    return { tot: tot, ok: ok, faites: faites, n: n, nOk: nOk, pct: tot ? Math.round(ok / tot * 100) : 0 };
  }

  function afficher() {
    var d = S.jour; if (!d) return;
    var ld = longDate(d.jour); $('h-date').textContent = ld.charAt(0).toUpperCase() + ld.slice(1);
    var L = d.lignes, st = stats(L);
    // seau
    var niv = 122 - (st.pct / 100) * 90; $('eau').style.transform = 'translateY(' + niv + 'px)';
    $('pct').textContent = st.pct + ' %';
    var m = $('mini'), avant = $('mini-pct').textContent;
    $('eau2').setAttribute('y', String(122 - (st.pct / 100) * 90)); $('mini-pct').textContent = st.pct + ' %';
    $('mini-s').textContent = fmt(st.ok) + '/' + fmt(st.tot) + ' pts · ' + st.nOk + '/' + st.n + ' validées';
    m.classList.toggle('plein', st.pct === 100 && st.n > 0);
    if (avant !== st.pct + ' %' && avant !== '0 %') { m.classList.remove('bump'); void m.offsetWidth; m.classList.add('bump'); }
    $('k-pts').textContent = fmt(st.ok) + ' / ' + fmt(st.tot);
    $('k-tch').textContent = st.faites + ' / ' + st.n;
    $('k-serie').textContent = d.serie || 0;
    var reste = L.filter(function (l) { return l.statut !== 'Validé'; }).length, actrl = L.filter(function (l) { return l.statut === 'Fait'; }).length;
    $('msg').textContent = !L.length ? 'Rien de prévu aujourd\'hui : profitez-en !' : st.pct === 100 ? 'Journée nickel ! Tout est validé 🎉'
      : reste === actrl ? 'Tout est fait ! Il reste ' + actrl + ' contrôle' + (actrl > 1 ? 's' : '') + ' encadrant'
      : st.faites === 0 ? 'Au boulot l\'équipe ! ' + L.length + ' tâches pour remplir le seau'
      : 'Encore ' + (L.length - st.faites) + ' tâche' + (L.length - st.faites > 1 ? 's' : '') + ' pour remplir le seau !';
    var top = $('top'); top.innerHTML = '';
    if (d.top && d.top.length) { top.append(el('em', '', 'Top de la semaine')); d.top.slice(0, 3).forEach(function (p, i) { top.append(el('span', '', ['🥇', '🥈', '🥉'][i] + ' ' + p.prenom + ' · ' + fmt(p.points) + ' pts')); }); }
    // compteurs des filtres
    var nb = { tout: L.length, afaire: L.filter(function (l) { return l.statut === 'À faire' || l.statut === 'À refaire'; }).length, ctrl: actrl, ok: st.nOk };
    Object.keys(nb).forEach(function (k) { $('n-' + k).textContent = nb[k] || ''; });
    liste();
    $('etat').textContent = 'Mis à jour à ' + heure(d.maj) + ' · objectif du jour : ' + String(d.vise).replace('.', ',') + ' points (réparti selon la fréquentation)' + (d.v ? '' : ' · ⚠️ script du Sheet à mettre à jour');
  }

  function garde(l) {
    var f = S.filtre;
    return f === 'tout' || (f === 'afaire' && (l.statut === 'À faire' || l.statut === 'À refaire')) || (f === 'ctrl' && l.statut === 'Fait') || (f === 'ok' && l.statut === 'Validé');
  }

  function liste() {
    var box = $('liste'); box.innerHTML = '';
    var L = S.jour.lignes.filter(garde);
    if (!S.jour.lignes.length) { var v = el('div', 'vide'); v.append(el('b', '', 'Pas de tâche aujourd\'hui')); v.append(document.createTextNode('La liste se remplit toute seule chaque jour.')); box.append(v); return; }
    if (!L.length) { var v2 = el('div', 'vide'); v2.append(el('b', '', S.filtre === 'afaire' ? 'Plus rien à faire 💪' : S.filtre === 'ctrl' ? 'Rien à contrôler' : 'Rien ici pour l\'instant')); box.append(v2); return; }
    var zs = {}; L.forEach(function (l) { (zs[l.zone] = zs[l.zone] || []).push(l); });
    Object.keys(zs).sort(function (a, b) { var ia = ORDRE_Z.indexOf(a), ib = ORDRE_Z.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b); }).forEach(function (z) {
      var zi = ZONES[z] || ['🧽', '#555'], w = el('div', 'zone'), h = el('div', 'zone-t');
      h.style.borderLeft = '8px solid ' + zi[1];
      h.append(el('span', 'zi', zi[0]), el('span', '', z));
      var tz = zs[z], okz = tz.filter(function (l) { return l.statut === 'Validé'; }).length; h.append(el('small', '', okz + ' / ' + tz.length + ' validée' + (okz > 1 ? 's' : '')));
      var c = el('div', 'zone-c');
      var ord = { 'À refaire': 0, 'À faire': 1, 'Fait': 2, 'Validé': 3 };
      tz.sort(function (a, b) { return (ord[a.statut] - ord[b.statut]) || b.points - a.points; }).forEach(function (l) { c.append(ligne(l)); });
      w.append(h, c); box.append(w);
    });
  }

  function ligne(l) {
    var cls = l.statut === 'Validé' ? 'ok' : l.statut === 'Fait' ? 'fait' : l.statut === 'À refaire' ? 'refaire' : '';
    var r = el('div', 't ' + cls); r.dataset.id = l.id;
    var p = el('div', 'pts' + (l.depuis ? ' bonus' : '')); p.style.setProperty('--c', COUL[base(l)] || '#999'); p.append(el('b', '', fmt(l.points)), el('span', '', l.depuis ? '×1,3' : 'pts')); r.append(p);
    var nm = el('div', 'nm'); nm.append(el('b', '', l.nom)); var sm = el('small');
    sm.append(el('span', 'tag', DUREE[base(l)] || ''));
    if (l.depuis) { var j = Math.max(1, Math.round((dt(S.jour.jour) - dt(l.depuis)) / 864e5)); sm.append(el('span', 'tag rep', '🔥 En retard' + (j > 1 ? ' de ' + j + ' jours' : ' d\'hier') + ' · +30 % de points')); }
    if (l.statut === 'À refaire') sm.append(el('span', 'tag ko', '✗ À refaire' + (l.com ? ' : ' + l.com : '') + (l.ctrl ? ' (' + l.ctrl + ')' : '')));
    if (l.statut === 'Fait') sm.append(el('span', 'tag qui', '✓ Fait par ' + l.par + (heure(l.le) ? ' à ' + heure(l.le) : '')));
    if (l.statut === 'Validé') sm.append(el('span', 'tag v', l.par + ' · contrôlé par ' + l.ctrl + (heure(l.ctrlLe) ? ' à ' + heure(l.ctrlLe) : '')));
    if (l.com && l.statut === 'Validé') sm.append(el('span', 'tag', l.com));
    if (l.com === 'Ajoutée par le directeur' && l.statut === 'À faire') sm.append(el('span', 'tag', '★ Ajoutée par le directeur'));
    nm.append(sm); r.append(nm);
    var a = el('div', 'act');
    if (S.occupe[l.id]) a.append(el('span', 'tag', 'Envoi…'));
    else if (l.statut === 'À faire' || l.statut === 'À refaire') { var b = el('button', 'go faire', 'Fait ✓'); b.onclick = function () { choisirPrenom(l); }; a.append(b); }
    else if (l.statut === 'Fait') { var b2 = el('button', 'go ctrl', 'Contrôle 👀'); b2.onclick = function () { controle(l); }; a.append(b2); a.append(bAnnuler(l, 'annuler')); }
    else if (l.statut === 'Validé') { a.append(el('span', 'tampon', 'VALIDÉ ✓')); a.append(bAnnuler(l, 'annuler')); }
    if (S.mdp && l.statut === 'À faire' && !l.depuis) { var rm = el('button', 'ann', 'retirer de la liste'); rm.onclick = function () { retirer(l); }; a.append(rm); }
    r.append(a);
    return r;
  }
  function bAnnuler(l, t) { var b = el('button', 'ann', t); b.onclick = function () {
    var q = l.statut === 'Validé' ? 'Annuler la validation de « ' + l.nom + ' » ?' : 'Annuler « fait par ' + l.par + ' » pour « ' + l.nom + ' » ?';
    if (confirm(q)) envoyer(l, 'annuler', { id: l.id }, null); }; return b; }

  /* ---------- présents (planning du jour envoyé par le TDB dans le Sheet CLO LENBOR) ---------- */
  var PL = lsGet('nt_plan', null);
  function chargerPlanning() {
    if (!(window.NT_CONFIG || {}).clo) return;
    NT.clo('getPlanning').then(function (d) { PL = { rows: (d && d.rows) || [], lu: Date.now() }; lsSet('nt_plan', PL); }).catch(function () {});
  }
  function hm(t) { var m = String(t).match(/(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : 0; }
  function segs(h) { var out = []; String(h || '').split('/').forEach(function (s) { var m = s.match(/(\d{1,2}):(\d{2})\D+(\d{1,2}):(\d{2})/); if (!m) return; var a = hm(m[1] + ':' + m[2]), z = hm(m[3] + ':' + m[4]); if (z <= a) z += 1440; out.push([a, z]); }); return out; }
  function nowM() { var d = new Date(), m = d.getHours() * 60 + d.getMinutes(); return m < 5 * 60 ? m + 1440 : m; }
  function sans2(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
  // Présent = au planning aujourd'hui (statut travail, pas Synergy) et sur son créneau maintenant (15 min avant → 30 min après)
  function presents() {
    if (!PL || !PL.rows || !S.jour) return null;
    var J = PL.rows.filter(function (r) { return r.date === S.jour.jour; }); if (!J.length) return null;
    var n = nowM(), out = [];
    J.forEach(function (r) { if (r.statut !== 'travail') return; if (segs(r.h).some(function (s) { return n >= s[0] - 15 && n <= s[1] + 30; })) out.push(sans2(r.nom)); });
    return out;
  }
  function estPresent(prenom, P) {
    var p = sans2(prenom); if (!p) return false;
    return P.some(function (nom) { var w = nom.split(/\s+/)[0]; return nom === p || w === p || (p.length >= 3 && w.indexOf(p) === 0) || (w.length >= 3 && p.indexOf(w) === 0); });
  }
  // Grille de prénoms : d'abord les présents, bouton pour afficher les autres
  function grille(c, gens, moi, onPick, quoi) {
    var P = presents(), pres = P ? gens.filter(function (m) { return estPresent(m.prenom, P); }) : gens, autres = P ? gens.filter(function (m) { return pres.indexOf(m) < 0; }) : [];
    if (P && !pres.length) { pres = gens; autres = []; c.append(el('p', 'q', 'Personne de cette liste n\'est au planning en ce moment : tout le monde est affiché.')); }
    var mk = function (L) { var g = el('div', 'noms'); L.forEach(function (m) { var b = el('button', m.prenom === moi ? 'moi' : '', m.prenom); b.type = 'button'; b.onclick = function (e) { onPick(m.prenom, e); }; g.append(b); }); return g; };
    if (P && autres.length && pres !== gens) c.append(el('p', 'pres', '🟢 Présent' + (pres.length > 1 ? 's' : '') + ' maintenant (planning du jour)'));
    c.append(mk(pres));
    if (autres.length) { var t = el('button', 'tous', 'Afficher les autres (' + autres.length + ')'); t.type = 'button'; var g2 = mk(autres); g2.hidden = true;
      t.onclick = function () { g2.hidden = !g2.hidden; t.textContent = g2.hidden ? 'Afficher les autres (' + autres.length + ')' : 'Masquer les autres'; }; c.append(t, g2); }
  }

  /* ---------- feuille du bas ---------- */
  function ouvrir(build) { var c = $('ov-c'); c.innerHTML = ''; build(c); $('ov').hidden = false; }
  function fermer() { $('ov').hidden = true; }
  $('ov-x').onclick = fermer; $('ov').addEventListener('click', function (e) { if (e.target === $('ov')) fermer(); });

  function choisirPrenom(l) {
    var moi = lsGet('nt_moi', '');
    ouvrir(function (c) {
      c.append(el('h3', '', l.nom));
      c.append(el('p', 'q', 'Qui a fait cette tâche ? Touche ton prénom (' + fmt(l.points) + ' point' + (l.points > 1 ? 's' : '') + (l.depuis ? ', bonus retard compris,' : '') + ' après le contrôle de l\'encadrant).'));
      var tous = (S.jour.equipe || []).slice().sort(function (a, b) { return a.prenom.localeCompare(b.prenom, 'fr'); });
      grille(c, tous, moi, function (p, e) { fait(l, p, e); }, 'Équipe');
      var f = el('form', 'autre'), i = el('input'); i.placeholder = 'Pas dans la liste ? Tape ton prénom'; i.maxLength = 30; i.autocomplete = 'off';
      var ok = el('button', 'btn', 'Valider'); f.append(i, ok);
      f.onsubmit = function (e) { e.preventDefault(); var v = i.value.trim(); if (!v) return; v = v.charAt(0).toUpperCase() + v.slice(1); fait(l, v, null); };
      c.append(f);
    });
  }
  function fait(l, prenom, ev) {
    lsSet('nt_moi', prenom); fermer();
    var x = ev ? ev.clientX : innerWidth / 2, y = ev ? ev.clientY : innerHeight / 2;
    var row = document.querySelector('.t[data-id="' + l.id + '"]'); if (row) { var rc = row.getBoundingClientRect(); x = rc.left + rc.width * .75; y = rc.top + rc.height / 2; }
    confetti(x, y, 60); plus(x, y, '+' + fmt(l.points) + ' pts');
    toast(BRAVO[Math.floor(Math.random() * BRAVO.length)] + ' ' + prenom + ' ! 🧽 Un encadrant va contrôler.');
    envoyer(l, 'faire', { id: l.id, prenom: prenom }, { statut: 'Fait', par: prenom, le: maintenant(), ctrl: '', ctrlLe: '' });
  }

  function controle(l) {
    var moi = lsGet('nt_enca', '');
    ouvrir(function (c) {
      c.append(el('span', 'etape', 'Contrôle encadrant'));
      c.append(el('h3', '', l.nom));
      c.append(el('p', 'q', 'Fait par ' + l.par + (heure(l.le) ? ' à ' + heure(l.le) : '') + '. Quel encadrant contrôle ?'));
      var En = (S.jour.equipe || []).filter(function (m) { return m.role === 'Encadrant'; }).sort(function (a, b) { return a.prenom.localeCompare(b.prenom, 'fr'); });
      if (!En.length) c.append(el('p', 'q', 'Aucun encadrant dans la liste : ajoute-le dans ⚙︎ Options.'));
      grille(c, En, moi, function (p) { lsSet('nt_enca', p); verdict(l, p); }, 'Encadrant');
    });
  }
  function verdict(l, enca) {
    ouvrir(function (c) {
      c.append(el('span', 'etape', 'Contrôle par ' + enca));
      c.append(el('h3', '', l.nom));
      c.append(el('p', 'q', 'C\'est propre ?'));
      var d = el('div', 'choix2'), o = el('button', 'oui', '✓ C\'est propre'), n = el('button', 'non', '✗ À refaire');
      d.append(o, n); c.append(d);
      var mz = el('div', 'motifs'), motif = ''; mz.hidden = true;
      ['Pas fini', 'Traces / gras', 'Mauvais produit', 'Zone oubliée'].forEach(function (m) { var b = el('button', '', m); b.type = 'button'; b.onclick = function () { motif = m; [].forEach.call(mz.children, function (x) { x.classList.toggle('on', x === b); }); }; mz.append(b); });
      var f = el('form', 'autre'), i = el('input'); i.placeholder = 'Précision (facultatif)'; i.maxLength = 120; var go = el('button', 'btn', 'Envoyer : à refaire'); f.append(i, go); f.hidden = true;
      c.append(mz, f);
      o.onclick = function (e) { fermer(); confetti(e.clientX, e.clientY, 90); plus(e.clientX, e.clientY, '+' + fmt(l.points) + ' pts ' + l.par);
        toast('Validé ✓ · ' + fmt(l.points) + ' pts pour ' + l.par);
        envoyer(l, 'controler', { id: l.id, enca: enca, ok: true }, { statut: 'Validé', ctrl: enca, ctrlLe: maintenant() }); };
      n.onclick = function () { mz.hidden = false; f.hidden = false; n.classList.add('on'); i.focus(); };
      f.onsubmit = function (e) { e.preventDefault(); var com = [motif, i.value.trim()].filter(Boolean).join(' · ') || 'À refaire'; fermer();
        toast('Renvoyée à l\'équipe : ' + com);
        envoyer(l, 'controler', { id: l.id, enca: enca, ok: false, com: com }, { statut: 'À refaire', ctrl: enca, ctrlLe: maintenant(), com: com }); };
    });
  }

  function maintenant() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }

  // Mise à jour immédiate à l'écran, puis envoi ; en cas d'erreur on revient en arrière
  function envoyer(l, fn, arg, opti) {
    var avant = JSON.parse(JSON.stringify(l));
    if (opti) Object.keys(opti).forEach(function (k) { l[k] = opti[k]; });
    S.occupe[l.id] = 1; afficher();
    NT.srv(fn, arg).then(function (r) {
      delete S.occupe[l.id]; Object.keys(r).forEach(function (k) { l[k] = r[k]; }); lsSet('nt_jour', S.jour); afficher();
      var row = document.querySelector('.t[data-id="' + l.id + '"]'); if (row) row.classList.add('flash');
      finJournee(null);
    }).catch(function (e) {
      delete S.occupe[l.id]; Object.keys(avant).forEach(function (k) { l[k] = avant[k]; }); afficher();
      toast('Pas enregistré : ' + e.message, true); charger(true);
    });
  }

  // Célébration quand toute la liste est validée
  function finJournee(avant) {
    var st = stats(S.jour.lignes); if (st.pct !== 100 || !st.n) return;
    if (avant && stats(avant.lignes).pct === 100) return;
    var k = 'nt_bravo_' + S.jour.jour; if (lsGet(k, 0)) return; lsSet(k, 1);
    $('seau').classList.add('plein');
    var b = el('div', 'bravo'); b.append(el('b', '', 'Journée nickel !'), el('span', '', 'Toutes les tâches sont validées. Merci l\'équipe 🙌'));
    document.body.append(b); confetti(innerWidth / 2, innerHeight / 3, 200); setTimeout(function () { confetti(innerWidth / 4, innerHeight / 2, 120); confetti(innerWidth * .75, innerHeight / 2, 120); }, 500);
    b.onclick = function () { b.remove(); }; setTimeout(function () { b.remove(); }, 5000);
  }

  /* ---------- filtres et onglets ---------- */
  [].forEach.call($('filtres').children, function (b) { b.onclick = function () { S.filtre = b.dataset.f; [].forEach.call($('filtres').children, function (x) { x.classList.toggle('on', x === b); }); liste(); }; });
  [].forEach.call(document.querySelectorAll('.tabs button[role=tab]'), function (b) { b.onclick = function () { vue(b.dataset.v); }; });
  $('mini').onclick = function () { if (S.vue !== 'jour') vue('jour'); setTimeout(function () { $('hero').scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 50); };
  function vue(v) {
    S.vue = v;
    [].forEach.call(document.querySelectorAll('.tabs button[role=tab]'), function (x) { x.setAttribute('aria-selected', String(x.dataset.v === v)); });
    $('v-jour').hidden = v !== 'jour'; $('v-classement').hidden = v !== 'classement'; $('v-options').hidden = v !== 'options'; $('v-echelles').hidden = v !== 'echelles';
    if (v === 'classement') classement();
    if (v === 'echelles') echelles();
    if (v === 'jour') charger(true);
    scrollTo(0, 0);
  }

  /* ---------- classement ---------- */
  var P = { p: 'semaine', du: null, au: null };
  [].forEach.call($('periodes').children, function (b) { b.onclick = function () {
    P.p = b.dataset.p; [].forEach.call($('periodes').children, function (x) { x.classList.toggle('on', x === b); });
    $('perso').hidden = P.p !== 'perso'; if (P.p !== 'perso') classement(); }; });
  $('p-ok').onclick = function () { if ($('p-du').value && $('p-au').value) classement(); };
  function bornes() {
    var j = S.jour ? S.jour.jour : new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
    if (P.p === 'jour') return [j, j];
    if (P.p === 'semaine') return [addJ(j, -((dt(j).getUTCDay() + 6) % 7)), j];
    if (P.p === 'mois') return [j.slice(0, 8) + '01', j];
    if (P.p === '30') return [addJ(j, -29), j];
    return [$('p-du').value, $('p-au').value];
  }
  function classement() {
    var b = bornes(); $('cl-titre').textContent = 'Du ' + longDate(b[0]) + ' au ' + longDate(b[1]) + ' · chargement…';
    var k = 'nt_cl_' + P.p, c = lsGet(k, null); if (c && P.p !== 'perso' && c.du === b[0]) dessinerCl(c, true);
    NT.srv('classement', { du: b[0], au: b[1] }).then(function (d) { if (P.p !== 'perso') lsSet(k, d); dessinerCl(d); })
      .catch(function (e) { $('cl-titre').textContent = 'Classement indisponible : ' + e.message; });
  }
  function dessinerCl(d, cache) {
    $('cl-titre').textContent = (d.du === d.au ? longDate(d.du) : 'Du ' + longDate(d.du) + ' au ' + longDate(d.au)) + (cache ? ' · mise à jour…' : '');
    var E = d.equipiers, pod = $('podium'); pod.innerHTML = '';
    [1, 0, 2].forEach(function (i) { var p = E[i], w = el('div', 'pod p' + (i + 1)); if (!p) { pod.append(w); return; }
      w.append(el('div', 'av', p.prenom.charAt(0).toUpperCase()), el('div', 'nm', p.prenom), el('div', 'pp', fmt(p.points) + ' pts · ' + p.n + ' tâche' + (p.n > 1 ? 's' : '')), el('div', 'socle', String(i + 1))); pod.append(w); });
    var max = E.length ? E[0].points : 1, ol = $('rang'); ol.innerHTML = '';
    E.forEach(function (p, i) { var li = el('li'); li.append(el('span', 'n', i < 3 ? ['🥇', '🥈', '🥉'][i] : String(i + 1)), el('span', 'p', p.prenom));
      var br = el('span', 'bar'), bi = el('i'); bi.style.width = Math.round(p.points / max * 100) + '%'; br.append(bi); li.append(br);
      var s = el('span', 's', fmt(p.points) + ' pts'); s.append(el('small', '', p.n + ' tâche' + (p.n > 1 ? 's' : ''))); li.append(s); ol.append(li); });
    var oe = $('rang-enca'); oe.innerHTML = ''; var mx = d.encadrants.length ? d.encadrants[0].n : 1;
    d.encadrants.forEach(function (p, i) { var li = el('li'); li.append(el('span', 'n', String(i + 1)), el('span', 'p', p.prenom));
      var br = el('span', 'bar'), bi = el('i'); bi.style.width = Math.round(p.n / mx * 100) + '%'; br.append(bi); li.append(br, el('span', 's', p.n + ' ✓')); oe.append(li); });
    var J = $('cl-jours'); J.innerHTML = '';
    if (!d.jours.length) J.append(el('p', 'sous', 'Aucune liste sur la période.'));
    d.jours.slice().reverse().forEach(function (j) { var r = el('div', 'jr'); r.append(el('b', '', court(j.jour)));
      var bx = el('div', 'bx'); [['v', j.valides], ['f', j.faits], ['r', j.total - j.valides - j.faits]].forEach(function (x) { var i = el('i', x[0]); i.style.width = (j.total ? x[1] / j.total * 100 : 0) + '%'; bx.append(i); });
      bx.title = j.valides + ' validée(s), ' + j.faits + ' faite(s) non contrôlée(s), ' + (j.total - j.valides - j.faits) + ' non faite(s) / reportée(s)';
      r.append(bx, el('span', '', j.valides + '/' + j.total + ' · ' + fmt(j.points) + ' pts')); J.append(r); });
  }

  /* ---------- échelles poulet ---------- */
  var EC = lsGet('nt_ech', null);
  function echelles() {
    if (EC) dessinerEch();
    NT.srv('getEchelles', { jours: 30 }).then(function (d) { EC = d; lsSet('nt_ech', d); dessinerEch(); })
      .catch(function (e) { $('ech-etat').textContent = /Fonction inconnue/.test(e.message) ? '⚠️ script du Sheet à mettre à jour pour les échelles' : 'Pas de mise à jour : ' + e.message; });
  }
  function dessinerEch() {
    var d = EC, g = $('ech-grille'); g.innerHTML = ''; if (!d) return;
    var auj = {}, der = {}; d.lignes.forEach(function (e) { if (e.jour === d.jour) auj[e.num] = e; });
    (d.derniere || []).forEach(function (e) { der[e.num] = e; });
    for (var n = 1; n <= (d.nb || 8); n++) (function (n) {
      var e = auj[n], dr = der[n], b = el('button', 'ech'); b.type = 'button';
      b.append(el('span', 'ico', 'Échelle'), el('span', 'num', String(n)));
      if (e) { b.classList.add('auj'); b.append(el('span', 'ok', '✓'), el('span', 'st', 'Aujourd\'hui · ' + e.par)); }
      else if (dr) { var j = Math.round((dt(d.jour) - dt(dr.jour)) / 864e5); b.classList.add(j >= 7 ? 'vieux' : j >= 3 ? 'moyen' : 'ok2');
        b.append(el('span', 'st', (j === 1 ? 'Hier' : 'Il y a ' + j + ' jours') + ' · ' + dr.par)); }
      else { b.classList.add('vieux'); b.append(el('span', 'st', 'Pas encore notée')); }
      b.onclick = function () { if (e) annulerEch(e); else noterEch(n); };
      g.append(b);
    })(n);
    // historique : 14 jours × échelles
    var h = $('ech-histo'); h.innerHTML = ''; var t = el('table'), tr = el('tr'); tr.append(el('th', '', 'Jour'));
    for (var k = 1; k <= (d.nb || 8); k++) tr.append(el('th', '', String(k))); t.append(tr);
    var par = {}; d.lignes.forEach(function (e) { (par[e.jour] = par[e.jour] || {})[e.num] = e.par; });
    for (var i = 0; i < 14; i++) { var jj = addJ(d.jour, -i), r = el('tr'); r.append(el('td', '', i === 0 ? 'Auj.' : court(jj)));
      for (var m = 1; m <= (d.nb || 8); m++) { var p = (par[jj] || {})[m]; var td = el('td', p ? 'f' : '', p ? p.slice(0, 7) : '·'); if (p) td.title = p; r.append(td); }
      t.append(r); }
    h.append(t);
    var nAuj = Object.keys(auj).length; $('ech-etat').textContent = nAuj + ' échelle' + (nAuj > 1 ? 's' : '') + ' nettoyée' + (nAuj > 1 ? 's' : '') + ' aujourd\'hui. Vert = aujourd\'hui, orange = 3 jours ou plus, rouge = 7 jours ou plus.';
  }
  function noterEch(n) {
    ouvrir(function (c) {
      c.append(el('span', 'etape', 'Échelle poulet'));
      c.append(el('h3', '', 'Échelle ' + n + ' nettoyée'));
      c.append(el('p', 'q', 'Qui l\'a nettoyée ? Touche ton prénom.'));
      var tous = (S.jour && S.jour.equipe || []).slice().sort(function (a, b) { return a.prenom.localeCompare(b.prenom, 'fr'); });
      grille(c, tous, lsGet('nt_moi', ''), function (p, ev) { enregistrerEch(n, p, ev); }, 'Équipe');
      var f = el('form', 'autre'), i = el('input'); i.placeholder = 'Pas dans la liste ? Tape ton prénom'; i.maxLength = 30; i.autocomplete = 'off';
      f.append(i, el('button', 'btn', 'Valider')); f.onsubmit = function (e) { e.preventDefault(); var v = i.value.trim(); if (!v) return; enregistrerEch(n, v.charAt(0).toUpperCase() + v.slice(1), null); };
      c.append(f);
    });
  }
  function enregistrerEch(n, prenom, ev) {
    lsSet('nt_moi', prenom); fermer();
    var x = ev ? ev.clientX : innerWidth / 2, y = ev ? ev.clientY : innerHeight / 3; confetti(x, y, 60);
    toast('Échelle ' + n + ' nettoyée par ' + prenom + ' ✓');
    var tmp = { id: '', jour: EC.jour, num: n, par: prenom, le: '' }; EC.lignes.push(tmp);
    EC.derniere = (EC.derniere || []).filter(function (e) { return e.num !== n; }).concat([{ num: n, jour: EC.jour, par: prenom }]); dessinerEch();
    NT.srv('noterEchelle', { num: n, prenom: prenom }).then(function (r) { tmp.id = r.id; tmp.le = r.le; lsSet('nt_ech', EC); echelles(); })
      .catch(function (e) { toast('Pas enregistré : ' + e.message, true); echelles(); });
  }
  function annulerEch(e) {
    if (!e.id) return;
    if (!confirm('Annuler « échelle ' + e.num + ' nettoyée par ' + e.par + ' » ?')) return;
    EC.lignes = EC.lignes.filter(function (x) { return x !== e; }); dessinerEch();
    NT.srv('annulerEchelle', { id: e.id }).then(function () { toast('Annulé'); echelles(); }).catch(function (er) { toast(er.message, true); echelles(); });
  }

  /* ---------- options (mot de passe) ---------- */
  $('b-opt').onclick = function () {
    if (S.mdp) { ouvrirOptions(); return; }
    ouvrir(function (c) {
      c.append(el('h3', '', 'Options'), el('p', 'q', 'Réservé au directeur et aux encadrants : mot de passe.'));
      var f = el('form', 'autre'), i = el('input'); i.type = 'password'; i.inputMode = 'numeric'; i.placeholder = 'Mot de passe'; i.autocomplete = 'off';
      var b = el('button', 'btn', 'Entrer'); f.append(i, b); c.append(f); setTimeout(function () { i.focus(); }, 60);
      f.onsubmit = function (e) { e.preventDefault(); var mdp = i.value; if (!mdp) return; b.disabled = true; b.textContent = 'Vérification…';
        empreinte(mdp).then(function (h) {
          var cache = lsGet('nt_admin', null);
          // Mot de passe déjà vérifié sur cette tablette : ouverture immédiate avec la dernière copie, mise à jour en fond
          if (h && h === lsGet('nt_mh', '') && cache) { entrer(mdp, cache, false); rechargerAdmin(true); return; }
          return NT.srv('adminOuvrir', { mdp: mdp }).then(function (d) { lsSet('nt_mh', h || ''); entrer(mdp, d, true); });
        }).catch(function (er) { b.disabled = false; b.textContent = 'Entrer'; i.value = ''; toast(er.message, true); }); };
    });
  };
  $('o-fermer').onclick = function () { vue('jour'); };
  [].forEach.call($('o-tabs').children, function (b) { b.onclick = function () { S.oTab = b.dataset.o; dessinerOptions(); }; });
  function ouvrirOptions(frais) {
    $('v-jour').hidden = true; $('v-classement').hidden = true; $('v-echelles').hidden = true; $('v-options').hidden = false; S.vue = 'options';
    [].forEach.call(document.querySelectorAll('.tabs button[role=tab]'), function (x) { x.setAttribute('aria-selected', 'false'); });
    if (frais) dessinerOptions(); else rechargerAdmin();
    if (S.jour) liste();
  }
  function empreinte(t) { try { return crypto.subtle.digest('SHA-256', new TextEncoder().encode('nettoyage-lenbor|' + t)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }).catch(function () { return ''; }); } catch (e) { return Promise.resolve(''); } }
  function entrer(mdp, d, frais) { S.mdp = mdp; S.admin = d; lsSet('nt_admin', d); fermer(); ouvrirOptions(true); clearTimeout(entrer.t); entrer.t = setTimeout(function () { S.mdp = null; }, 20 * 60e3); }
  function rechargerAdmin(fond) {
    return NT.srv('adminOuvrir', { mdp: S.mdp }).then(function (d) { S.admin = d; lsSet('nt_admin', d); if (S.vue === 'options') dessinerOptions(); })
      .catch(function (e) { if (/mot de passe/i.test(e.message)) { S.mdp = null; lsSet('nt_mh', ''); lsSet('nt_admin', null); toast('Mot de passe changé : entre le nouveau', true); vue('jour'); } else if (!fond) toast(e.message, true); });
  }
  // Modification immédiate à l'écran, puis envoi ; en cas d'échec on recharge la vraie liste
  function adminEnvoi(fn, arg, msg) {
    if (S.vue === 'options') dessinerOptions();
    return NT.srv(fn, arg).then(function (r) { if (msg) toast(msg); rechargerAdmin(true); charger(true); return r; })
      .catch(function (er) { toast('Pas enregistré : ' + er.message, true); rechargerAdmin(true); });
  }
  function dessinerOptions() {
    [].forEach.call($('o-tabs').children, function (x) { x.classList.toggle('on', x.dataset.o === S.oTab); });
    $('o-equipe').hidden = S.oTab !== 'equipe'; $('o-taches').hidden = S.oTab !== 'taches'; $('o-repart').hidden = S.oTab !== 'repart';
    if (!S.admin) return;
    if (S.oTab === 'equipe') dessinerEquipe(); else if (S.oTab === 'taches') dessinerTaches(); else dessinerRepart();
  }

  // Équipe
  var roleNouv = 'Équipier';
  [].forEach.call($('m-role').children, function (b) { b.onclick = function () { roleNouv = b.dataset.r; [].forEach.call($('m-role').children, function (x) { x.classList.toggle('on', x === b); }); }; });
  $('f-membre').onsubmit = function (e) { e.preventDefault(); var p = $('m-prenom').value.trim(); if (!p) return;
    p = p.charAt(0).toUpperCase() + p.slice(1);
    if (S.admin.equipe.some(function (m) { return m.actif && m.role === roleNouv && m.prenom.toLowerCase() === p.toLowerCase(); })) { toast(p + ' est déjà dans la liste', true); return; }
    S.admin.equipe.push({ id: '', prenom: p, role: roleNouv, actif: true }); $('m-prenom').value = '';
    adminEnvoi('adminMembre', { mdp: S.mdp, membre: { prenom: p, role: roleNouv } }, p + ' ajouté(e) ✓'); };
  function dessinerEquipe() {
    var box = $('o-liste-equipe'); box.innerHTML = '';
    ['Encadrant', 'Équipier'].forEach(function (role) {
      var M = S.admin.equipe.filter(function (m) { return m.role === role; }).sort(function (a, b) { return (b.actif - a.actif) || a.prenom.localeCompare(b.prenom, 'fr'); });
      var w = el('div', 'ol'); w.append(el('h4', '', (role === 'Encadrant' ? 'Encadrants' : 'Équipiers') + ' (' + M.filter(function (m) { return m.actif; }).length + ')'));
      M.forEach(function (m) { var r = el('div', 'or' + (m.actif ? '' : ' off')); var p = el('span', 'p', m.prenom); if (!m.actif) p.append(el('small', '', 'retiré(e) de la liste'));
        var rb = el('button', 'mini', '✎ Renommer'), tb = el('button', 'mini', role === 'Encadrant' ? '→ Équipier' : '→ Encadrant'), ab = el('button', 'mini', m.actif ? 'Retirer' : 'Remettre');
        var save = function (ch) { var x = { id: m.id, prenom: m.prenom, role: m.role, actif: m.actif }; Object.keys(ch).forEach(function (k) { x[k] = ch[k]; });
          Object.keys(ch).forEach(function (k) { m[k] = ch[k]; }); adminEnvoi('adminMembre', { mdp: S.mdp, membre: x }); };
        rb.onclick = function () { var n = prompt('Nouveau prénom', m.prenom); if (n && n.trim()) save({ prenom: n.trim() }); };
        tb.onclick = function () { save({ role: role === 'Encadrant' ? 'Équipier' : 'Encadrant' }); };
        ab.onclick = function () { save({ actif: !m.actif }); };
        if (m.id) r.append(p, rb, tb, ab); else r.append(p, el('span', 'tag', 'enregistrement…')); w.append(r); });
      box.append(w);
    });
  }

  // Tâches
  $('t-cherche').oninput = function () { dessinerTaches(); };
  $('t-nouvelle').onclick = function () { formTache({}); };
  function sans(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function dessinerTaches() {
    var q = sans($('t-cherche').value), T = S.admin.taches, box = $('o-liste-taches'); box.innerHTML = '';
    var auj = {}; (S.jour ? S.jour.lignes : []).forEach(function (l) { auj[l.tache] = 1; });
    $('t-info').textContent = T.filter(function (t) { return t.active; }).length + ' tâches actives · charge ' + String(S.admin.charge).replace('.', ',') + ' points par semaine (≈ ' + String(Math.round(S.admin.charge / 7 * 10) / 10).replace('.', ',') + ' par jour en moyenne)';
    var zs = {}; T.filter(function (t) { return !q || sans(t.nom + ' ' + t.zone + ' ' + t.freq).indexOf(q) >= 0; }).forEach(function (t) { (zs[t.zone] = zs[t.zone] || []).push(t); });
    Object.keys(zs).sort(function (a, b) { var ia = ORDRE_Z.indexOf(a), ib = ORDRE_Z.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); }).forEach(function (z) {
      var w = el('div', 'ol'); w.append(el('h4', '', ((ZONES[z] || ['🧽'])[0]) + ' ' + z + ' (' + zs[z].length + ')'));
      zs[z].sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); }).forEach(function (t) {
        var r = el('div', 'or' + (t.active ? '' : ' off')), p = el('span', 'p', t.nom);
        p.append(el('small', '', t.freq + ' · ' + t.duree + ' (' + t.points + ' pts)' + (t.derniere ? ' · faite le ' + court(t.derniere) : '') + (t.echeance ? ' · prochaine : ' + court(t.echeance) : '') + (t.active ? '' : ' · désactivée')));
        if (!t.id) { r.append(p, el('span', 'tag', 'enregistrement…')); w.append(r); return; }
        var e = el('button', 'mini', '✎ Modifier'); e.onclick = function () { formTache(t); };
        r.append(p, e);
        if (t.active && !auj[t.id]) { var a = el('button', 'mini', '＋ Aujourd\'hui'); a.onclick = function () { a.disabled = true;
          NT.srv('adminAjouterJour', { mdp: S.mdp, id: t.id }).then(function () { toast('« ' + t.nom + ' » ajoutée à la liste du jour'); charger(true).then(dessinerTaches); }).catch(function (er) { a.disabled = false; toast(er.message, true); }); }; r.append(a); }
        else if (auj[t.id]) r.append(el('span', 'tag', 'dans la liste du jour'));
        w.append(r); });
      box.append(w);
    });
  }
  var FREQS = [['Tous les jours', 1], ['Tous les 2 jours', 2], ['Tous les 3 jours', 3], ['Hebdomadaire', 7], ['Tous les 15 jours', 14], ['Mensuel', 28], ['Tous les 2 mois', 56], ['Trimestriel', 91], ['Semestriel', 182], ['Annuel', 365]];
  function formTache(t) {
    ouvrir(function (c) {
      c.append(el('h3', '', t.id ? 'Modifier la tâche' : 'Nouvelle tâche'));
      var f = el('form', 'fm');
      var lab = function (txt, inp, l2) { var l = el('label', l2 ? 'l2' : '', txt); l.append(inp); f.append(l); return inp; };
      var nom = lab('Tâche', el('input'), true); nom.value = t.nom || ''; nom.required = true; nom.maxLength = 120;
      var zone = lab('Zone', el('select')); ORDRE_Z.concat(t.zone && ORDRE_Z.indexOf(t.zone) < 0 ? [t.zone] : []).forEach(function (z) { var o = el('option', '', z); o.value = z; zone.append(o); }); zone.value = t.zone || 'Production';
      var fr = lab('Fréquence', el('select')); FREQS.forEach(function (x) { var o = el('option', '', x[0]); o.value = x[1]; fr.append(o); });
      if (t.jours && !FREQS.some(function (x) { return x[1] === t.jours; })) { var o2 = el('option', '', t.freq || ('Tous les ' + t.jours + ' jours')); o2.value = t.jours; fr.append(o2); }
      fr.value = String(t.jours || 7);
      var du = lab('Durée (poids)', el('select')); [['Long', 4], ['Moyen', 3], ['Court', 2], ['Très rapide', 1]].forEach(function (x) { var o = el('option', '', x[0] + ' · ' + x[1] + ' pts'); o.value = x[0]; du.append(o); }); du.value = t.duree || 'Court';
      var ac = lab('Active', el('select')); [['OUI', 'Oui, à planifier'], ['NON', 'Non (désactivée)']].forEach(function (x) { var o = el('option', '', x[1]); o.value = x[0]; ac.append(o); }); ac.value = t.active === false ? 'NON' : 'OUI';
      var bt = el('div', 'bt'), an = el('button', 'btn sec', 'Annuler'), ok = el('button', 'btn', 'Enregistrer'); an.type = 'button'; an.onclick = fermer; bt.append(an, ok); f.append(bt);
      f.onsubmit = function (e) { e.preventDefault(); if (!nom.value.trim()) return;
        var j = Number(fr.value), fl = (FREQS.filter(function (x) { return x[1] === j; })[0] || [t.freq])[0], PTS = { 'Long': 4, 'Moyen': 3, 'Court': 2, 'Très rapide': 1 };
        var nt = { id: t.id, nom: nom.value.trim(), zone: zone.value, jours: j, freq: fl, duree: du.value, active: ac.value === 'OUI' };
        var loc = t.id ? t : { id: '', derniere: '', echeance: '' }; Object.keys(nt).forEach(function (k) { if (k !== 'id') loc[k] = nt[k]; }); loc.points = PTS[du.value] || 2;
        if (!t.id) S.admin.taches.push(loc);
        else if (S.jour) { // liste du jour mise à jour tout de suite (tâches pas encore validées)
          S.jour.lignes = S.jour.lignes.filter(function (l) { return !(l.tache === t.id && !nt.active && l.statut === 'À faire'); });
          S.jour.lignes.forEach(function (l) { if (l.tache === t.id && l.statut !== 'Validé') { l.nom = nt.nom; l.zone = nt.zone; l.points = l.depuis ? Math.round(loc.points * 13) / 10 : loc.points; } });
          lsSet('nt_jour', S.jour); afficher();
        }
        fermer(); adminEnvoi('adminTache', { mdp: S.mdp, tache: nt }, 'Tâche enregistrée ✓'); };
      c.append(f);
      if (!t.id) c.append(el('p', 'q', 'Une nouvelle tâche est planifiée dès aujourd\'hui (selon les points du jour), puis selon sa fréquence.'));
    });
  }

  function dessinerRepart() {
    var box = $('o-repart'); box.innerHTML = ''; var R = S.admin.repartition, mx = Math.max.apply(null, R.map(function (r) { return r.part; }));
    box.append(el('p', 'sous', 'Les tâches sont réparties sur la semaine selon la fréquentation : moins il y a de transactions, plus il y a de tâches. Charge totale : ' + String(S.admin.charge).replace('.', ',') + ' points par semaine.'));
    var t = el('table', 'rp'), h = el('tr'); ['Jour', 'Transactions / jour', 'Part', 'Points visés'].forEach(function (x) { h.append(el('th', '', x)); }); t.append(h);
    R.forEach(function (r) { var tr = el('tr'); tr.append(el('td', '', r.jour), el('td', '', r.tx == null ? '—' : String(r.tx)));
      var td = el('td'), b = el('span', 'b'); b.style.width = Math.round(r.part / mx * 120) + 'px'; td.append(b, document.createTextNode(' ' + Math.round(r.part * 1000) / 10 + ' %')); tr.append(td, el('td', '', String(r.points).replace('.', ','))); t.append(tr); });
    box.append(t);
    if (S.admin.repartMaj) box.append(el('p', 'note', S.admin.repartMaj));
  }

  function retirer(l) {
    if (!confirm('Retirer « ' + l.nom + ' » de la liste du jour ?')) return;
    NT.srv('adminRetirerJour', { mdp: S.mdp, id: l.id }).then(function () { toast('Retirée'); charger(true); }).catch(function (e) { toast(e.message, true); });
  }

  /* ---------- démarrage ---------- */
  chargerPlanning(); setInterval(chargerPlanning, 10 * 60e3);
  var c0 = lsGet('nt_jour', null); if (c0) { S.jour = c0; afficher(); $('etat').textContent = 'Copie de ' + heure(c0.maj) + ' · mise à jour…'; }
  charger(!!c0);
  setInterval(function () { if (!document.hidden && S.vue === 'jour' && !Object.keys(S.occupe).length && $('ov').hidden) charger(true); }, 45000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S.vue === 'jour') charger(true); });
})();
