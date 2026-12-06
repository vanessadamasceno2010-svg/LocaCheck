// Nome é apenas uma sugestão local, nunca uma identificação autenticada.
const simplify = value => value.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();
const label = /^(?:\s*[12]\s*(?:E|&)\s*[12]\s*[.\-:]?\s*)?NOME(?:\s+E\s+SOBRENOME)?\b\s*[:|.\-]?\s*/i;
const otherField = /\b(?:CPF|REGISTRO|NASCIMENTO|VALIDADE|FILIACAO|CATEGORIA|HABILITACAO|DOC(?:UMENTO)?\s+IDENTIDADE|NACIONALIDADE|ASSINATURA|REPUBLICA|BRASIL|CARTEIRA|PERMISSAO|EMISSAO|LOCAL|OBSERVACOES|DETRAN|SENATRAN|NOME)\b/;
function clean(value) {
  const name = value.trim().replace(/\s+/g, ' ');
  if (name.length > 100 || !/^\p{L}[\p{L}\p{M}'’ -]*$/u.test(name) || name.split(' ').length < 2 || otherField.test(simplify(name))) return '';
  return name;
}
export function extractCnhName(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n').map(l => l.trim());
  const names = new Map();
  for (let i=0;i<lines.length;i++) {
    if (/^NOME\s+(?:DO|DA|DOS|DAS)\b/i.test(lines[i])) continue;
    const match = lines[i].match(label);
    if (!match) continue;
    const same = lines[i].slice(match[0].length).trim();
    const candidate = clean(same || lines[i+1] || '');
    if (candidate) names.set(simplify(candidate),candidate);
  }
  return names.size === 1 ? [...names.values()][0] : '';
}
