/* ===== Liste 12, étape 1 : « touche ici » au lieu d'une commande sur téléphone, les boutons de la mer à leur place, le bouton Réessayer ===== */
(() => {
  'use strict';
  const K = window.K2;
  ACTS.reessaie288 = () => renderPanel();

  /* ================= n° 8 : sur téléphone, on ne tape pas de commande, on touche ================= */
  const ORDRE = /\b(tape|type)( d’abord| first)? (\/[a-z0-9_]+)(?![a-z0-9_]|\s*(?:,|ou|or|\/|suivi|followed|[«<]|pseudo)\b|, \/)/gi;
  const ici = m => (/^t/.test(m) ? '' : '^') + (__t('touche ici') || 'touche ici');
  const mot = (tout, v) => { const t = ici(v); return t[0] === '^' ? t.charAt(1).toUpperCase() + t.slice(2) : t; };
  K.tactile = t => String(t).replace(ORDRE, (tout, v, d, c) => toastCmd(c) ? mot(tout, v) : tout);
  if (IS_TOUCH) {
    /* dans une fenêtre ou dans le tchat : les mots deviennent un petit bouton (seulement pour une commande sans danger, comme dans les messages) */
    const boutons = racine => {
      const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT), l = []; while (w.nextNode()) if (/\b(?:tape|type)\b.{0,12}\//i.test(w.currentNode.data) && !w.currentNode.parentElement.closest('button,input,textarea,code,a')) l.push(w.currentNode);
      l.forEach(n => { const s = n.data; let q = 0, f = null, m; ORDRE.lastIndex = 0; while ((m = ORDRE.exec(s))) { const c = toastCmd(m[3]); if (!c) continue; if (!f) f = document.createDocumentFragment(); f.append(s.slice(q, m.index)); const b = document.createElement('button'); b.type = 'button'; b.className = 'ici288'; b.dataset.act = 'cmd'; b.dataset.cmd = c; b.textContent = mot(m[0], m[1]); f.append(b); q = m.index + m[0].length; } if (f) { f.append(s.slice(q)); n.replaceWith(f); } });
    };
    const rp0 = renderPanel; renderPanel = function () { const r = rp0.apply(this, arguments); try { if (panelOpen) boutons($('#panelBody')); } catch (e) { console.warn('ici288', e); } return r; };
    const lg0 = log; log = function (t) { lg0.apply(this, arguments); if (/\b(?:tape|type)\b/i.test(t)) { const d = $('#log').lastElementChild; if (d) { boutons(d); d.querySelectorAll('.ici288').forEach(b => b.addEventListener('click', () => runCommand(b.dataset.cmd))); } } };
  }

  /* ================= n° 7 : sur téléphone, rien ne cache le tchat ni la sortie du phare ================= */
  const st = document.createElement('style');
  st.textContent = '.ici288{display:inline;border:0;background:none;padding:2px 0;margin:0;font:inherit;font-weight:800;color:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer;pointer-events:auto}.plie288{margin:8px 0;border:2px solid #d8d2f0;border-radius:12px;padding:8px 10px}.plie288>summary{cursor:pointer;font-weight:700;min-height:28px}'
    + '@media (orientation:landscape){body.touch #vue285{top:auto!important;left:150px!important;bottom:calc(14px + env(safe-area-inset-bottom))!important}body.touch #mer253{top:auto!important;bottom:calc(10px + env(safe-area-inset-bottom));max-width:min(300px,calc(100vw - 460px))!important}}'
    + '@media (orientation:portrait){body.touch #vue285{top:auto!important;left:12px!important;bottom:calc(250px + env(safe-area-inset-bottom))!important}body.touch #mer253{top:auto!important;left:auto!important;right:8px;transform:none!important;bottom:calc(266px + env(safe-area-inset-bottom));font-size:12px!important}}';
  document.head.appendChild(st);
})();
