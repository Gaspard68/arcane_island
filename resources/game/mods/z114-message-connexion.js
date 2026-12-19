/* ===== Module 114 : ✉️ Message qui bloque une connexion (fiche Infos du tableau des comptes, admins)
   L'admin écrit un message : la prochaine fois que le joueur essaie de se connecter (ou rouvre le jeu), la connexion est
   refusée UNE fois et le message s'affiche, comme pour un joueur banni. Ensuite, il peut se connecter normalement. ===== */
(() => {
  'use strict';
  let busy = false, draft = null, draftFor = null; // le texte en cours reste si le tableau se redessine
  const btn = (act, txt, extra, cls) => `<button class="btn${cls ? ' ' + cls : ''}" data-act="${act}"${extra || ''}>${txt}</button>`;
  document.addEventListener('input', e => { if (e.target && e.target.id === 'admNotice') { draft = e.target.value; draftFor = e.target.dataset.p; } });

  window.admNoticeHtml = (v, U) => {
    if (!v || !U || U.pseudo === account) return '';
    const cur = v.login_notice;
    return `<div class="item" style="gap:6px;${cur ? 'background:#fff7e0' : ''}"><b>✉️ Message à sa prochaine connexion</b>`
      + `<small>La prochaine fois qu’il essaie de se connecter, la connexion est bloquée une seule fois et ce message s’affiche (comme pour un joueur banni). Ensuite, il peut se connecter normalement.</small>`
      + (cur ? `<div style="background:#fff;border:1px solid #f0c36d;border-radius:8px;padding:6px"><small>En attente${v.login_notice_by ? ' (écrit par ' + esc(v.login_notice_by) + ')' : ''} :</small><br>${esc(cur)}</div>` : '')
      + `<textarea id="admNotice" maxlength="500" rows="3" data-p="${esc(v.pseudo)}" placeholder="${esc(__t('Ex. : Lis les règles du jeu avant de revenir.'))}" style="width:100%;box-sizing:border-box;border-radius:8px;padding:6px">${esc(draftFor === v.pseudo && draft != null ? draft : (cur || ''))}</textarea>`
      + `<div class="row" style="gap:6px;flex-wrap:wrap">${btn('admnotice', cur ? '💾 Changer le message' : '✉️ Envoyer le message', ` data-p="${esc(v.pseudo)}"${busy ? ' disabled' : ''}`, 'green')}`
      + (cur ? btn('admnotice', '🗑️ Annuler le message', ` data-p="${esc(v.pseudo)}" data-clear="1"${busy ? ' disabled' : ''}`, 'red') : '') + '</div></div>';
  };

  ACTS.admnotice = async b => {
    if (busy) return; const p = b.dataset.p, clear = b.dataset.clear === '1', ta = $('#admNotice');
    const msg = clear ? '' : ((ta && ta.value) || '').trim();
    if (!clear && !msg) { toast('Écris d’abord le message.', '#ff9a8b'); return; }
    busy = true; b.disabled = true;
    try {
      const r = await api('POST', `/admin/user/${encodeURIComponent(p)}/notice`, {message: msg});
      if (r.ok) {
        draft = draftFor = null;
        if (ADM.infoData && ADM.infoData.pseudo === r.data.pseudo) { ADM.infoData.login_notice = r.data.login_notice; ADM.infoData.login_notice_by = r.data.login_notice ? account : null; }
        toast(r.data.login_notice ? `✉️ ${p} verra ton message à sa prochaine connexion` : `🗑️ Message pour ${p} annulé`, '#7ee0a1');
      } else toast(apiError(r.data), '#ff9a8b');
    } catch (e) { toast('Impossible de joindre le serveur.', '#ff9a8b'); }
    busy = false; if (panelOpen === 'accounts') { const sc = $('#panelBody').scrollTop; renderPanel(); $('#panelBody').scrollTop = sc; }
  };
})();
