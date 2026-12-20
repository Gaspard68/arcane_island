/* =========================================================
   2.215 : SONS — musique des boss (114) et bruits de pas selon le sol (115)
   ========================================================= */
(function () {
  if (typeof STYLES === 'undefined' || typeof SFX_SAMP === 'undefined') return;

  /* ---------- 114 : une musique à part pendant les combats de boss ---------- */
  Object.assign(STYLES, {
    boss2: {name: __t('Duel de titans'), bpm: 156, root: 48, sc: 'phr', prog: [0, 1, 0, 6], lead: 'square', bass: 'sawtooth', pad: 'sawtooth', dr: 'metal', dens: 0.62, lf: 1800},
    boss3: {name: __t('Colère ancienne'), bpm: 138, root: 53, sc: 'min', prog: [0, 5, 6, 4], lead: 'sawtooth', bass: 'square', pad: 'sawtooth', dr: 'tribal', dens: 0.6, arp: true, lf: 2200},
    bossRage: {name: __t('Dernier souffle du boss'), bpm: 172, root: 50, sc: 'harm', prog: [0, 1, 5, 4], lead: 'sawtooth', bass: 'sawtooth', pad: 'sawtooth', dr: 'heavy', dens: 0.75, arp: true, lf: 2600}
  });
  const BOSS_TRACKS = ['boss', 'boss2', 'boss3'];
  const isBoss = e => e && !e.dead && e.def && (e.def.boss || e.sboss || e.dfBoss || e.evBoss);
  const hashName = s => { let h = 7; s = String(s || ''); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
  const MB = {e: null, at: 0, keep: 0, track: null};
  function bossNear() {
    const now = performance.now();
    if (now - MB.at < 400) return MB.e; MB.at = now;
    let best = null, bd = 1e9;
    if (typeof enemies !== 'undefined' && player && player.pos) for (const e of enemies) {
      if (!isBoss(e) || !e.pos) continue;
      const d = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z);
      if (d < 32 && (d < 18 || player.combatT > 0 || e.aggro) && d < bd) { bd = d; best = e; }
    }
    if (best) { MB.e = best; MB.keep = now + 4000; } /* 4 s de plus après le combat : la musique ne saute pas */
    else if (now > MB.keep) MB.e = null;
    else if (MB.e && MB.e.dead) MB.e = null;
    return MB.e;
  }
  function bossTrack(e) {
    if (e.maxHp && e.hp / e.maxHp < 0.3) return 'bossRage'; /* le boss est presque battu : la musique s'emballe */
    return BOSS_TRACKS[hashName(e.def.name || e.kind) % BOSS_TRACKS.length];
  }
  window.m125 = {bossNear, bossTrack, MB};
  if (typeof musicFor === 'function') {
    const orig = musicFor;
    musicFor = function () {
      const w = orig.apply(this, arguments);
      try {
        if (!running || !W || voyage || mgOpen) return w;
        const b = bossNear();
        if (b) return bossTrack(b);
        if (w === 'boss' && typeof SBOSS !== 'undefined' && SBOSS.e && !SBOSS.e.dead && SBOSS.e.maxHp && SBOSS.e.hp / SBOSS.e.maxHp < 0.3) return 'bossRage';
      } catch (e) { void e; }
      return w;
    };
  }

  /* ---------- 115 : bruits de pas selon le sol sous les pieds ---------- */
  const G = {cur: 'grass', ride: 0, last: null};
  const SAMPLE = {grass: 'step_grass', snow: 'step_snow', wood: 'step_wood', stone: 'step_stone'};
  const baseGroup = SFX_SAMP.step && typeof SFX_SAMP.step[0] === 'function' ? SFX_SAMP.step[0] : null;
  function groundKind() {
    if (!W || !player || !player.pos) return 'grass';
    const T = THEMES[W.theme] || {}, x = player.pos.x, z = player.pos.z;
    if (W.interior === 'mine' || W.tower) return 'stone';
    if (W.interior) return 'wood'; /* maisons, boutiques : plancher */
    const sea = typeof inSea === 'function' && inSea(x, z), terr = sea ? -0.6 : (typeof hAt === 'function' ? hAt(x, z) : 0);
    if ((player.jy || 0) > terr + 0.25) return 'wood'; /* ponton, pont, terrasse, estrade */
    if (T.fam === 'glace' || (typeof WX !== 'undefined' && WX.acc && WX.acc.snow > 0.3)) return 'snow';
    const e = typeof edgeAt === 'function' ? edgeAt(x, z) : R;
    if (e - Math.hypot(x, z) < 1.6) return 'sand'; /* la plage au bord de l'île */
    if (/desert|sable|dune/.test(W.theme || '') || W.uni === 'sable' || T.fam === 'sable') return 'sand';
    const b = baseGroup ? baseGroup() : 'step_grass';
    return b === 'step_stone' ? 'stone' : b === 'step_snow' ? 'snow' : b === 'step_wood' ? 'wood' : 'grass';
  }
  SFX_SAMP.step[0] = function () { G.cur = groundKind(); return G.cur === 'sand' ? '__sable' : SAMPLE[G.cur]; };
  const stepSynth = SFX.step;
  const VR = (v, k) => (typeof vr === 'function' ? vr(v, k) : v);
  SFX.step = function () {
    if (G.cur === 'sand') { /* pas dans le sable : un crissement doux et étouffé */
      noise(0.11, {type: 'bandpass', freq: VR(820, 0.25), q: 0.6, vol: 0.075, attack: 0.012});
      noise(0.07, {type: 'highpass', freq: VR(3600, 0.2), vol: 0.018, at: 0.02});
      return;
    }
    if (G.cur === 'wood') { tone(VR(210, 0.15), 0.07, {type: 'triangle', vol: 0.05, filter: 900}); noise(0.05, {type: 'lowpass', freq: 1200, vol: 0.05}); return; }
    if (G.cur === 'stone') { noise(0.05, {type: 'bandpass', freq: VR(1800, 0.2), q: 1.5, vol: 0.06}); return; }
    if (G.cur === 'snow') { noise(0.12, {type: 'lowpass', freq: VR(1400, 0.2), vol: 0.06, attack: 0.02}); return; }
    stepSynth();
  };
  /* sur une monture : des sabots, plus lourds, au rythme de la course */
  if (typeof HOOK !== 'undefined' && HOOK.tick) HOOK.tick.push(dt => {
    if (!running || !player || !player.riding || voyage || player.swim || player.soar || (typeof UW !== 'undefined' && UW.on)) { G.ride = 0; G.last = null; return; }
    const p = player.pos, l = G.last; G.last = {x: p.x, z: p.z};
    if (!l || !dt) return;
    const sp = Math.hypot(p.x - l.x, p.z - l.z) / dt;
    if (sp < 2 || sp > 60 || (player.vy || 0) !== 0) { G.ride = 0; return; }
    G.ride -= dt;
    if (G.ride <= 0) { G.ride = Math.max(0.16, 0.34 - sp * 0.008); sfx('step', 0.1); if (typeof AU !== 'undefined' && !AU.mute && AU.sfx > 0) tone(VR(95, 0.15), 0.07, {vol: 0.045, slide: 60}); }
  });
  window.m125.groundKind = groundKind;
  window.m125.G = G;

  if (typeof HELP_EXTRA !== 'undefined') HELP_EXTRA.push(`<div class="item"><b>🔊 ${__t('Sons')}</b><small>${__t('Pendant un combat de boss, une musique à part se lance (chaque boss a la sienne, et elle s’emballe quand il est presque battu). Les bruits de pas changent selon le sol : herbe, sable de la plage, bois des pontons et des maisons, pierre, neige. Sur une monture, on entend ses sabots.')}</small></div>`);
})();
