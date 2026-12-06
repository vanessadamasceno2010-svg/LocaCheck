// Only classify identifiers already supported by the existing consultation API.
export function manualSearchCandidates(value, validateCpf, validateEmail) {
  const text=String(value||'').trim();
  if (!text) return [];
  if (text.includes('@')) return validateEmail(text) ? [{type:'email',value:text.toLowerCase()}] : [];
  if (!/^[\d().+\s-]+$/.test(text)) return [];
  const digits=text.replace(/\D/g,'');
  const cpfFormat=/^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(text);
  const phoneFormat=/[()+]/.test(text);
  const result=[];
  if (!phoneFormat && digits.length===11 && validateCpf(digits)) result.push({type:'cpf',value:digits});
  const local=digits.length>=12&&digits.startsWith('55')?digits.slice(2):digits;
  if (!cpfFormat && /^[1-9]\d(?:9\d{8}|[2-5]\d{7})$/.test(local)) result.push({type:'phone',value:digits});
  return result;
}
