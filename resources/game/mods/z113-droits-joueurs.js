/* ===== Module 113 : 🔒 Ce qu'un joueur a le droit de faire (fiche Infos du tableau des comptes, admins)
   Vendre, acheter, donner, miser en combat, échanger, écrire dans le tchat : autorisé ou interdit, joueur par joueur.
   C'est le serveur qui bloque : même avec un jeu modifié, le joueur ne peut pas le faire. ===== */
(() => {
  'use strict';
  const PERMS = [
    ['vendre', '💰 Vendre', 'marché, stand, enchères'],
    ['acheter', '🛒 Acheter', 'marché, stand, enchères'],
    ['donner', '🎁 Donner', 'argent et objets par courrier, banque de guilde'],
    ['miser', '⚔️ Miser en combat', 'mises dans l’arène'],
    ['echanger', '🤝 Échanger', 'échanges avec un joueur'],
    ['tchat', '💬 Tchat', 'écrire dans le tchat (les commandes restent permises)']
  ];
  const busy = new Set();

  window.admPermsHtml = (v, U) => {
    if (!v || U.admin) return '';
    const bl = v.blocked || [];
    const n = bl.length;
    return `<div class="item" style="gap:6px;${n ? 'background:#fff0f0' : ''}"><b>🔒 Ce qu’il a le droit de faire${n ? ` (${n} interdit${n > 1 ? 's' : ''})` : ''}</b><small>Touche un droit pour l’autoriser ou l’interdire. C’est le serveur qui bloque : s’il essaie quand même, un message lui dit qu’un admin le lui a retiré.</small>`
      + PERMS.map(([k, nm, d]) => { const off = bl.includes(k); return `<div class="row" style="justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap"><span><b>${nm}</b> <small>(${d})</small></span><button class="btn ${off ? 'red' : 'green'}" data-act="admperm" data-p="${esc(v.pseudo)}" data-k="${k}" data-on="${off ? 1 : 0}" ${busy.has(k) ? 'disabled' : ''} style="min-width:130px">${off ? '🚫 Interdit' : '✅ Autorisé'}</button></div>`; }).join('')
      + '</div>';
  };

  ACTS.admperm = async b => {
    const k = b.dataset.k, p = b.dataset.p, allow = b.dataset.on === '1';
    if (busy.has(k)) return; busy.add(k); b.disabled = true;
    try {
      const r = await api('POST', `/admin/user/${encodeURIComponent(p)}/perms`, {key: k, allowed: allow});
      if (r.ok) {
        if (ADM.infoData && ADM.infoData.pseudo === r.data.pseudo) ADM.infoData.blocked = r.data.blocked || [];
        const nm = (PERMS.find(x => x[0] === k) || [k, k])[1];
        toast(allow ? `✅ ${p} peut de nouveau : ${nm}` : `🚫 ${p} ne peut plus : ${nm}`, allow ? '#7ee0a1' : '#ff9a8b');
      } else toast(apiError(r.data), '#ff9a8b');
    } catch (e) { toast('Impossible de joindre le serveur.', '#ff9a8b'); }
    busy.delete(k); if (panelOpen === 'accounts') renderPanel();
  };

  HELP_EXTRA.push('<div class="item"><b>🔒 Droits d’un joueur (admins)</b><small>Dans le tableau des comptes, ouvre « Infos » sur un joueur : la partie « Ce qu’il a le droit de faire » permet d’autoriser ou d’interdire, pour lui seul, de vendre, d’acheter, de donner, de miser dans les combats, d’échanger et d’écrire dans le tchat. C’est le serveur qui bloque.</small></div>');
})();
