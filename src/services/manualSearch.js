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

// Every numeric entry must be explicitly classified before choosing a consultation.
export function manualSearchIntent(value, validateCpf, validateEmail) {
  const text=String(value||'').trim();
  if (/^[\d().+\s-]+$/.test(text) && /\d/.test(text)) return {kind:'numeric',value:text};
  const candidates=manualSearchCandidates(text,validateCpf,validateEmail);
  return candidates[0]?.type==='email' ? {kind:'email',item:candidates[0]} : {kind:'invalid'};
}
export function confirmedNumeric(value,type,validateCpf) {
  const text=String(value||'').trim();if(!/^[\d().+\s-]+$/.test(text))return null;
  const digits=text.replace(/\D/g,'');
  if(type==='cpf') return digits.length===11 && validateCpf(digits) ? {type,value:digits}:null;
  if(type==='phone') {
    const local=digits.length===13&&digits.startsWith('55')?digits.slice(2):digits;
    const ddd=local.slice(0,2);
    const ddds='11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99'.split(' ');
    return ddds.includes(ddd)&&/^\d{2}9\d{8}$/.test(local)?{type,value:local}:null;
  }
  return null;
}
