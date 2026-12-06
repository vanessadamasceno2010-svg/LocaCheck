export function extractCpfCandidates(text, validate) {
  const found = new Set();
  const add = (s) => {
    const cpf = s.replace(/\D/g, '');
    if (validate(cpf)) found.add(cpf);
  };
  const normalized = String(text || '').replace(/\r/g, '').replace(/[–—−]/g, '-');
  // Não corrige letras para números nem concatena linhas arbitrárias.
  const formatted = /(?<!\d)\d{3}[. \t]+\d{3}[. \t]+\d{3}[- \t]+\d{2}(?!\d)/g;
  for (const match of normalized.matchAll(formatted)) add(match[0]);
  // Uma sequência sem separadores só é candidata quando próxima do rótulo CPF.
  const labeled = /\bCPF\b(?:[ \t]*[/|][ \t]*(?:PERSONAL\s+NUMBER|TAX\s+ID))?[ \t:|.\-]*(?:\n[ \t]*)?(\d{11})(?!\d)/gi;
  for (const match of normalized.matchAll(labeled)) add(match[1]);
  return [...found];
}
