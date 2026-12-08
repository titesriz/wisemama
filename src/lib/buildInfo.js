// Which version of WenGarden is running, for the parent space. The values
// come from the build: vercel.json's buildCommand passes Vercel's commit,
// branch and environment as VITE_BUILD_* variables. A local server has none
// of them.

const ENV_LABELS = {
  production: 'Production',
  preview: 'Préproduction',
};

function formatBuildTime(iso, timeZone) {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return '';
  const options = { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' };
  if (timeZone) options.timeZone = timeZone;
  return date.toLocaleString('fr-FR', options);
}

/**
 * One line describing the running build, e.g.
 * « Préproduction · cloud-dev · e6b4ff3 · construite le 8 déc. 2026, 20:30 ».
 * `env` holds VITE_BUILD_COMMIT, VITE_BUILD_REF, VITE_BUILD_ENV and
 * VITE_BUILD_TIME (all optional).
 */
export function describeBuild(env = {}, { timeZone } = {}) {
  const commit = String(env.VITE_BUILD_COMMIT || '').trim().slice(0, 7);
  if (!commit) return 'locale (serveur de développement ou build sur cet ordinateur)';
  const parts = [ENV_LABELS[env.VITE_BUILD_ENV] || 'Build'];
  const ref = String(env.VITE_BUILD_REF || '').trim();
  if (ref) parts.push(ref);
  parts.push(commit);
  const builtAt = formatBuildTime(env.VITE_BUILD_TIME, timeZone);
  if (builtAt) parts.push(`construite le ${builtAt}`);
  return parts.join(' · ');
}
