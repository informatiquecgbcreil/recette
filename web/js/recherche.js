// Chercher de nouvelles recettes : on ouvre le moteur de recherche du site lui-même, comme tout visiteur.
const MOTEURS = {
  'undejeunerdesoleil.com': '/?s=',
  'encoreungateau.com': '/?s=',
  'iletaitunefoislapatisserie.com': '/search?q=',
  'marmiton.org': '/recettes/recherche.aspx?aqt=',
};

export function adresseDeRecherche(site, mots) {
  const { origin, hostname } = new URL(site);
  const domaine = hostname.replace(/^(?:www|m)\./, '');
  const cherche = encodeURIComponent(mots.trim().replace(/[\s,;]+/g, ' ')).replace(/%20/g, '+');
  const moteur = MOTEURS[domaine] ?? (/\.blogspot\./.test(domaine) ? '/search?q=' : null);
  return moteur ? `${origin}${moteur}${cherche}` : `https://duckduckgo.com/?q=site%3A${domaine}+${cherche}`;
}
