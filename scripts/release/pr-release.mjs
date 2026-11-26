// Plugin semantic-release local : une PR fusionnée dans main crée toujours une release.
// La CI met MERGED_PR (numéro) et MERGED_PR_TITLE quand le commit poussé vient d'une PR fusionnée.
// - feat / fix / « ! » gardent leur effet normal (mineure, correctif, majeure) : semantic-release prend le plus fort ;
// - sinon (chore, ci, docs, dépendances…) : au moins un correctif (x.y.Z).

export const mergedPr = (env = {}) => (/^\d+$/.test(String(env.MERGED_PR || '')) ? Number(env.MERGED_PR) : null);

/** Étape « analyzeCommits » : 'patch' si une PR vient d'être fusionnée, sinon rien. */
export async function analyzeCommits(pluginConfig, context) {
  const n = mergedPr(context.env || process.env);
  if (n === null) return null;
  if (!context.commits || !context.commits.length) return null; // rien de nouveau (ex. job relancé) : pas de release vide
  if (context.logger) context.logger.log('PR #%d fusionnée : une release est créée (au moins un correctif)', n);
  return 'patch';
}
