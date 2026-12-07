/* Nettoyage Borderouge — accès au Google Sheet (Apps Script) avec le code restaurant.
 * Le code est le même que pour l'app Borderouge (même adresse mcadeac.github.io : tapé une seule fois par tablette).
 * Aucune donnée (prénoms, journal) n'est stockée sur GitHub. */
(function () {
  var CLE = 'br_code';
  function code() { try { return localStorage.getItem(CLE) || ''; } catch (e) { return ''; } }
  function setCode(c) { try { localStorage.setItem(CLE, c); } catch (e) {} }

  var attente = null;
  function demanderCode(msg) {
    if (attente) return attente;
    attente = new Promise(function (ok) {
      var old = document.getElementById('br-code'); if (old) old.remove();
      var w = document.createElement('div'); w.id = 'br-code';
      w.innerHTML = '<form><img src="logo.png" alt="KFC"><b>Code restaurant</b><p></p>' +
        '<input type="password" inputmode="text" autocomplete="off" aria-label="Code restaurant">' +
        '<button type="submit">Valider</button></form>';
      w.querySelector('p').textContent = msg || 'À taper une seule fois sur cette tablette.';
      document.body.appendChild(w);
      var i = w.querySelector('input'); setTimeout(function () { i.focus(); }, 50);
      w.querySelector('form').onsubmit = function (e) {
        e.preventDefault(); if (!i.value.trim()) return;
        setCode(i.value.trim()); w.remove(); attente = null; ok();
      };
    });
    return attente;
  }

  function appel(fn, arg, quelScript) {
    var url = (window.NT_CONFIG || {})[quelScript || 'url'];
    if (!url) { var e0 = new Error('L\'adresse du script n\'est pas encore renseignée (config.js).'); e0.install = true; return Promise.reject(e0); }
    var go = function () {
      return fetch(url, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ fn: fn, arg: arg === undefined ? null : arg, key: code() }) })
        .then(function (r) { if (!r.ok) throw new Error('Réseau : ' + r.status); return r.json(); })
        .then(function (j) {
          if (j.ok) return j.data;
          if (/^CODE:/.test(j.error)) { var e = new Error('code'); e.code = true; throw e; }
          throw new Error(j.error || 'Erreur');
        });
    };
    var essai = function () {
      return (code() ? Promise.resolve() : demanderCode()).then(go).catch(function (e) {
        if (e.code) { setCode(''); return demanderCode('Code incorrect, réessaie.').then(essai); }
        if (e instanceof TypeError) throw new Error('Pas de connexion internet');
        throw e;
      });
    };
    return essai();
  }

  window.NT = { srv: appel, clo: function (fn, arg) { return appel(fn, arg, 'clo'); } };
  if ('serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
})();
