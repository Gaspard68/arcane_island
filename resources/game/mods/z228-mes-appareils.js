/* ===== Liste 8 (étape 5) : mes appareils (/appareils) et conseil pour un mot de passe trop court ===== */
(() => {
  'use strict';
  const K = K2, P = 'appareils228', D = {list: null, sure: false, busy: false};
  const ico = n => (/iPhone|Android/.test(n) ? '📱' : /iPad/.test(n) ? '📲' : '💻');
  const when = at => { const m = Math.max(0, Math.round((Date.now() - new Date(at)) / 60000)); return m < 5 ? __t('à l’instant') : m < 60 ? __tt`il y a ${m} min` : m < 1440 ? __tt`il y a ${Math.round(m / 60)} h` : __tt`il y a ${Math.round(m / 1440)} jour(s)`; };
  const call = async (m, u) => { if (D.busy) return; D.busy = true; const d = await K.call(m, u); D.busy = false; if (d) { D.list = d.devices; K.refresh(P); } return d; };
  PANELS[P] = {title: () => __t('📱 Mes appareils'), html: () => {
    if (!K.online()) return K.item(__t('Il faut un compte'), __t('Connecte-toi pour voir les appareils reliés à ton compte.'));
    if (!D.list) return `<small>${__t('Chargement…')}</small>`;
    const others = D.list.filter(d => !d.here).length;
    return K.item(__t('Où ton compte est ouvert'), __t('Tu ne reconnais pas un appareil, ou tu as prêté le tien ? Déconnecte-le ici, puis change ton mot de passe.'))
      + D.list.map(d => `<div class="item"><div class="row" style="align-items:center;gap:8px"><span style="flex:1;min-width:0"><b>${ico(d.name)} ${d.name === 'Appareil' ? __t('Appareil') : esc(d.name)}</b><br><small>${d.here ? '🟢 ' + __t('C’est celui-ci') : __tt`Vu ${when(d.at)}`}</small></span>${d.here ? '' : K.btn('dv228x', __t('Déconnecter'), ` data-id="${d.id}" aria-label="${esc(__tt`Déconnecter ${d.name}`)}"`, 'red')}</div></div>`).join('')
      + K.row((others > 1 ? K.btn('dv228all', D.sure ? __t('Oui, tous les autres') : __t('Déconnecter tous les autres'), '', 'red') : '') + K.btn('dv228pw', '🔑 ' + __t('Changer de mot de passe'), '', 'alt'));
  }};
  ACTS.dv228x = async b => { if (await call('DELETE', '/account/appareils/' + (+b.dataset.id))) K.ok(__t('Appareil déconnecté')); };
  ACTS.dv228all = async () => { if (!D.sure) { D.sure = true; renderPanel(); return; } D.sure = false; if (await call('POST', '/account/appareils/autres')) K.ok(__t('Tous les autres appareils sont déconnectés')); };
  const toPw = () => { openPanel('account'); setTimeout(() => { const e = document.getElementById('pwOld'); if (e) { e.scrollIntoView({block: 'center'}); e.focus(); } }, 80); };
  ACTS.dv228pw = toPw;
  window.devBtn228 = () => `<div class="item"><b>${__t('📱 Mes appareils')}</b><small>${__t('Vois où ton compte est ouvert, et déconnecte un appareil perdu ou prêté.')}</small>${K.row(K.btn('cmd', __t('Voir mes appareils'), ' data-cmd="/appareils"'))}</div>`;
  K.add({cmd: '/appareils', alias: ['/mesappareils'], cat: 'reglages', title: __t('📱 Mes appareils'), desc: __t('vois où ton compte est ouvert et déconnecte un appareil'),
    help: __t('la liste des téléphones et ordinateurs où ton compte est ouvert. Tu peux en déconnecter un, ou tous les autres d’un coup.'), run: () => { D.list = null; D.sure = false; openPanel(P); if (K.online()) call('GET', '/account/appareils'); }});
  /* le serveur dit à la connexion si le mot de passe ne serait plus accepté aujourd'hui */
  window.weak228 = () => setTimeout(() => toast(__t('🔑 Ton mot de passe est facile à deviner : change-le (/monmotdepasse)'), '#ffc933'), 9000);
  CMDS['/monmotdepasse'] = toPw; TOAST_CMDS.add('/monmotdepasse');
})();
