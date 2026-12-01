// Match whole words or bounded phrases so names containing a fragment are allowed.
const blocked = [
  'fuck', 'fucker', 'fucking', 'shit', 'bullshit', 'bitch', 'asshole', 'motherfucker',
  'bastard', 'dickhead', 'cunt', 'whore', 'slut', 'porn', 'nigger', 'nigga', 'faggot',
  'putangina', 'putang ina', 'tangina', 'pakyu', 'gago', 'gaga', 'tanga', 'bobo',
  'boba', 'ulol', 'gunggong', 'punyeta', 'pucha', 'leche', 'hayop ka', 'kantot',
  'kantutan', 'kupal', 'burat', 'pekpek', 'tite', 'titi', 'pokpok', 'sira ulo',
];

const substitutions = { '0': 'o', '1': '[il]', '2': 'z', '3': 'e', '4': 'a',
  '5': 's', '6': 'g', '7': 't', '8': 'b', '9': 'g', '@': 'a', '$': 's', '!': 'i' };
const separator = '[^\\p{L}\\p{N}]*';
const patterns = blocked.map(term => {
  const letters = [...term.replaceAll(' ', '')];
  const pattern = letters.map(letter => {
    const alternatives = Object.entries(substitutions)
      .filter(([, alternatives]) => alternatives.includes(letter))
      .map(([symbol]) => symbol === '$' ? '\\$' : symbol);
    return '(?:' + [letter, ...alternatives].join('|') + ')';
  }).join(separator);
  return new RegExp('(?:^|[^\\p{L}\\p{N}])' + pattern + '(?=$|[^\\p{L}\\p{N}])', 'u');
});

export function hasInappropriateLanguage(username) {
  const normalized = username.normalize('NFKD').toLowerCase()
    .replace(/[\p{M}\p{Cf}]/gu, '');
  return patterns.some(pattern => pattern.test(normalized));
}
