// Traduction du jeu (2.163) : repère dans resources/game/index.html les textes affichés aux joueurs
// (chaînes '…' "…" et gabarits `…${x}…` écrits en français), sans rien exécuter.
// - scan(code) : liste des morceaux { start, end, kind: 'str' | 'tpl', key }
// - la clé d'un gabarit remplace chaque ${…} par {0}, {1}… (le texte brut, tel qu'il est écrit dans le fichier)
// Utilisé par scripts/i18n-build.mjs (qui entoure ces textes de __t('…') / __tt`…`) et pour lister les textes à traduire.

const FR_WORDS = /(^|[^\p{L}])(le|la|les|de|des|du|un|une|et|ou|tu|te|ton|ta|tes|toi|vous|votre|vos|pour|avec|dans|sur|au|aux|est|sont|pas|plus|ne|il|elle|ils|on|ce|cette|ces|qui|que|par|tout|tous|toute|toutes|mon|ma|mes|son|sa|ses|leur|leurs|chez|sans|encore|déjà|ici|aussi|fois|monde|monstre|monstres|niveau|argent|vie|joueur|joueurs|arme|armes|monture|montures|quête|quêtes|île|îles|compte|aide|commandes?|fermer|retour|acheter|vendre|choisir|ouvrir|jouer|session|partie|carte|coffre|potion|potions|minerai|minerais|bois|pierre|force|œuf|œufs|compagnon|compagnons|poisson|poissons|boutique|forge|sac|écurie|profil|son|musique|météo|nuit|jour|admin|admins|roi|rois|invité|invités|tenue|tenues|maison|base|tour|étage|succès|potager|course|courses|expédition|expéditions|boss|doré|dorée|dorés|dorées|oui|non|annuler|valider|suivant|terminer|passer|bravo|attention|erreur|impossible|réservé|réservée|désactivé|activé|activées|désactivées|libre|prêt|prête|paisible|paisibles|niv|nv|relâché|relâchée|vaincu|vaincus|sauvage|apprivoisé)(?=$|[^\p{L}])/iu;
const ACCENT = /[àâäéèêëîïôöùûüçœæÀÂÉÈÊÎÔÙÛÇŒ’«»]/;

/** Ce texte est-il un texte affiché en français (et pas un identifiant, du CSS, une couleur, une commande…) ? */
export function isFrench(raw) {
  const core = raw.trim().replace(/^[^\p{L}]+/u, ''); /* 2.168 : « 🏦 Banque » se teste comme « Banque » */
  if (core && core !== raw.trim() && /^[A-ZÀ-Ý]/.test(core) && isFrench(core)) return true;
  const t = raw.replace(/\$\{[^}]*\}|\{\d+\}/g, ' ').replace(/<[^>]*>/g, ' ');
  if ((/^\s*(dans|avec|pour|de|du|des|et|ou|sur|par|chez|au|aux|en|le|la|les|un|une|sans|vers|contre|puis|mais|à)\s*$/.test(raw) && /^\s|\s$/.test(raw)) || (/\{\d+\}/.test(raw) && /^\s*[\s·:,()]*(dans|avec|pour|de|du|des|et|ou|sur|par|chez|au|aux|sans|vers|contre|puis|mais|à)[\s·:,()]*\s*$/.test(t))) return true; // petit mot de liaison (« dans », « avec »…)
  if (!/\p{L}{2}/u.test(t)) return false;
  if (/^\s*\/[a-z]/.test(raw) && !/\s/.test(raw.trim())) return false; // une commande seule (/aide)
  if (/^[A-ZÀ-Ý][a-zà-ÿœ’'-]+[ !?.…:]*$/.test(raw.trim()) && !/^(Bearer|Escape|Enter|Shift|Tab|Space|Backspace|Delete|Control|Alt|Meta|Arial|Helvetica|Inter|Fredoka|Nunito|Arrow\w*|Key\w*|Digit\w*|Numpad\w*)$/.test(raw.trim())) return true; // un mot seul en majuscule (Compte, Sac, Quitter…)
  if (/^[a-z0-9_:\-.#\/]+$/i.test(raw)) return false; // identifiant
  if (/^(rgba?|hsla?|#|url\(|calc\(|translate|cubic-bezier|linear-gradient|radial-gradient)/.test(raw.trim())) return false;
  if (/[;{}]\s*[a-z-]+\s*:/.test(raw.replace(/<[^>]*>/g, ' ')) && !ACCENT.test(t)) return false; // du CSS (hors balises HTML)
  if (/^[A-ZÀ-Ý][\p{L}’'-]*( [\p{L}’'-]+){1,5}$/u.test(raw.trim()) && !/^(Arcane Island|Bad Request|Not Found)$/.test(raw.trim())) return true; // un nom propre en plusieurs mots (Station Orbitale)
  return ACCENT.test(t) || (/\s/.test(t.trim()) && FR_WORDS.test(t));
}

const ID = /[\p{L}\p{N}_$]/u;
const KW_BEFORE_REGEX = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await']);

/**
 * Découpe le code en jetons juste assez pour trouver les chaînes et les gabarits (en sautant commentaires et regex).
 * Renvoie la liste des chaînes/gabarits trouvés, gabarits imbriqués compris (avec leur profondeur).
 */
export function scan(code) {
  const out = [];
  let i = 0, prev = ''; // prev : dernier jeton significatif (pour savoir si « / » commence une regex)
  const stack = []; // pile des gabarits ouverts : { start, parts: [], partStart, braces, exprs: [] }
  let braceDepth = 0;
  const regexAllowed = () => {
    if (prev === '') return true;
    if (/^[\p{L}\p{N}_$]+$/u.test(prev)) return KW_BEFORE_REGEX.has(prev);
    return !/^[)\]}]$/.test(prev) && prev !== '`str' && prev !== 'str' && prev !== 'num';
  };
  while (i < code.length) {
    const c = code[i], n = code[i + 1];
    if (stack.length && c === '}' && braceDepth === stack[stack.length - 1].braces) { // fin d'un ${…}
      const T = stack[stack.length - 1]; T.exprs.push([T.exprStart, i]); i++; T.partStart = i; readTplText(); continue;
    }
    if (c === '/' && n === '/') { while (i < code.length && code[i] !== '\n') i++; continue; }
    if (c === '/' && n === '*') { const e = code.indexOf('*/', i + 2); i = e < 0 ? code.length : e + 2; continue; }
    if (c === '\'' || c === '"') {
      const s = i; i++; while (i < code.length && code[i] !== c) { if (code[i] === '\\') i++; i++; } i++;
      out.push({ start: s, end: i, kind: 'str', key: code.slice(s + 1, i - 1), prev, depth: stack.length });
      prev = 'str'; continue;
    }
    if (c === '`') { const T = { start: i, parts: [], exprs: [], braces: 0, prev, depth: stack.length }; stack.push(T); i++; T.partStart = i; readTplText(); continue; }
    if (c === '/' && regexAllowed()) { // regex littérale
      i++; let cls = false; while (i < code.length) { const d = code[i]; if (d === '\\') { i += 2; continue; } if (d === '[') cls = true; else if (d === ']') cls = false; else if (d === '/' && !cls) break; else if (d === '\n') break; i++; }
      i++; while (i < code.length && /[a-z]/i.test(code[i])) i++; prev = 'regex'; continue;
    }
    if (c === '{') { braceDepth++; prev = '{'; i++; continue; }
    if (c === '}') { braceDepth--; prev = '}'; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (ID.test(c)) { const s = i; while (i < code.length && ID.test(code[i])) i++; const w = code.slice(s, i); prev = /^\d/.test(w) ? 'num' : w; continue; }
    prev = c; i++;
  }
  return out;

  // lit le texte d'un gabarit jusqu'à « ` » (fin) ou « ${ » (début d'une expression)
  function readTplText() {
    const T = stack[stack.length - 1];
    while (i < code.length) {
      const d = code[i];
      if (d === '\\') { i += 2; continue; }
      if (d === '`') { T.parts.push(code.slice(T.partStart, i)); i++; stack.pop(); finishTpl(T); prev = '`str'; return; }
      if (d === '$' && code[i + 1] === '{') { T.parts.push(code.slice(T.partStart, i)); i += 2; braceDepth++; T.braces = braceDepth - 1; T.exprStart = i; braceDepth--; T.braces = braceDepth; prev = '('; return; }
      i++;
    }
  }
  function finishTpl(T) {
    const key = T.parts.map((p, k) => (k ? '{' + (k - 1) + '}' : '') + p).join('');
    out.push({ start: T.start, end: i, kind: 'tpl', key, parts: T.parts, exprs: T.exprs, prev: T.prev, depth: T.depth });
  }
}
