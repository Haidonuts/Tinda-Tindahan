// Require word boundaries unless the expression is distinctive enough to match inside a name.
const blocked = [
  'fuck', 'fucker', 'fucking', 'shit', 'bullshit', 'bitch', 'asshole', 'motherfucker',
  'bastard', 'dick', 'dickhead', 'cunt', 'whore', 'slut', 'porn', 'nigger', 'nigga', 'faggot',
  'piss', 'douchebag', 'jackass', 'dumbass', 'dipshit', 'wanker', 'twat', 'blowjob', 'handjob',
  'putangina', 'putang ina', 'tangina', 'pakyu', 'gago', 'gaga', 'tanga', 'bobo',
  'boba', 'ulol', 'gunggong', 'punyeta', 'pucha', 'leche', 'hayop ka', 'kantot',
  'kantutan', 'kupal', 'burat', 'pekpek', 'tite', 'titi', 'pokpok', 'sira ulo',
  'puta', 'bwisit', 'buwisit', 'lintik', 'tarantado', 'tarantada',
  'hinayupak', 'ungas', 'engot', 'inutil', 'bilat', 'iyot',
];

const embedded = new Set([
  'fuck', 'fucker', 'fucking', 'bullshit', 'bitch', 'asshole', 'motherfucker',
  'dickhead', 'nigger', 'nigga', 'faggot', 'douchebag', 'jackass', 'dumbass', 'dipshit',
  'wanker', 'blowjob', 'handjob', 'putangina', 'putang ina', 'tangina', 'pakyu',
  'gunggong', 'punyeta', 'kantot', 'kantutan', 'pekpek', 'tarantado', 'tarantada', 'hinayupak',
]);
const repeatable = new Set(['bitch', 'fuck', 'putangina', 'putang ina', 'tangina', 'pakyu']);

const substitutions = { '0': 'o', '1': '[il]', '2': 'z', '3': 'e', '4': 'a',
  '5': 's', '6': 'g', '7': 't', '8': 'b', '9': 'g', '@': 'a', '$': 's', '!': 'i' };
const separator = '[^\\p{L}\\p{N}]*';
const patterns = blocked.map(term => {
  const letters = [...term.replaceAll(' ', '')];
  const pattern = letters.map(letter => {
    const alternatives = Object.entries(substitutions)
      .filter(([, alternatives]) => alternatives.includes(letter))
      .map(([symbol]) => symbol === '$' ? '\\$' : symbol);
    const atom = '(?:' + [letter, ...alternatives].join('|') + ')';
    return repeatable.has(term) ? atom + '{1,3}' : atom;
  }).join(separator);
  if (embedded.has(term)) return new RegExp(pattern, 'u');
  // Numeric decorations are permitted at either edge of an otherwise blocked token.
  return new RegExp('(?:^|[^\\p{L}\\p{N}])\\p{N}*' + pattern
    + '\\p{N}*(?=$|[^\\p{L}\\p{N}])', 'u');
});

export function hasInappropriateLanguage(username) {
  const normalized = username.normalize('NFKD').toLowerCase()
    .replace(/[\p{M}\p{Cf}]/gu, '');
  return patterns.some(pattern => pattern.test(normalized));
}
