// LocaCheck V78.5 — private Agent bridge (13B.10).
// Separate from the existing authenticated site API; no personal data in responses.
// Reuses original normalizer; no extra lookups of related people.
import crypto from 'node:crypto';
const COMPLETE_DATASETS = String(process.env.BIGDATA_COMPLETE_DATASETS || 'basic_data,registration_data,addresses_extended.limit(20),phones_extended.limit(20),emails_extended.limit(20)').split(',').map(x=>x.trim()).filter(Boolean);
const ADVANCED_DATASETS = String(process.env.BIGDATA_ADVANCED_DATASETS || 'basic_data,registration_data,addresses_extended.limit(20),phones_extended.limit(20),emails_extended.limit(20),related_people_phones.limit(20),related_people_emails.limit(20),processes.limit(20)').split(',').map(x=>x.trim()).filter(Boolean);
const ADVANCED_CREDITS = 3;
function onlyDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

function isValidCpf(value) {
  const cpf = onlyDigits(value);
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += Number(cpf[i]) * (10 - i);
  let firstDigit = (sum * 10) % 11;
  if (firstDigit === 10) firstDigit = 0;
  if (firstDigit !== Number(cpf[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i += 1) sum += Number(cpf[i]) * (11 - i);
  let secondDigit = (sum * 10) % 11;
  if (secondDigit === 10) secondDigit = 0;
  return secondDigit === Number(cpf[10]);
}

function hashIdentifier(type, value) {
  const salt = process.env.BIGDATA_CACHE_HASH_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY || 'locacheck-cache';
  return crypto.createHash('sha256').update(`${salt}:${type}:${String(value || '').toLowerCase()}`).digest('hex');
}

function normalizeEmailValue(value) {
  return String(value || '').trim().toLowerCase();
}

function normalizePhoneValue(value) {
  const digits = onlyDigits(value);
  if (digits.length === 10 || digits.length === 11) return digits;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) return digits.slice(2);
  return digits;
}

function resolveSearchInput(body = {}) {
  const requestedType = String(body.searchType || body.search_type || '').toLowerCase();
  const rawValue = String(body.searchValue || body.search_value || body.cpf || body.document || '').trim();
  const inferredType = requestedType || (rawValue.includes('@') ? 'email' : onlyDigits(rawValue).length === 11 && isValidCpf(rawValue) ? 'cpf' : 'phone');
  const value = inferredType === 'email'
    ? normalizeEmailValue(rawValue)
    : inferredType === 'cpf'
      ? onlyDigits(rawValue)
      : normalizePhoneValue(rawValue);

  if (inferredType === 'cpf' && !isValidCpf(value)) {
    return { error: 'Informe um CPF completo e válido.' };
  }
  if (inferredType === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
    return { error: 'Informe um e-mail válido.' };
  }
  if (inferredType === 'phone' && (value.length < 10 || value.length > 11)) {
    return { error: 'Informe um telefone com DDD válido.' };
  }

  const queryKey = inferredType === 'cpf' ? 'doc' : inferredType;
  return {
    type: inferredType,
    value,
    query: `${queryKey}{${value}}`,
    display: value,
    hash: hashIdentifier(inferredType, value),
  };
}

function normalizeDatasetName(dataset) {
  return String(dataset || '').trim();
}

function getConsultConfig(type) {
  if (type === 'external_basic') {
    return {
      type: 'external_advanced',
      label: 'Consulta Externa Completa',
      credits: ADVANCED_CREDITS,
      datasets: ADVANCED_DATASETS.length ? ADVANCED_DATASETS : ['basic_data', 'registration_data', 'addresses_extended.limit(20)', 'phones_extended.limit(20)', 'emails_extended.limit(20)', 'related_people_phones.limit(20)', 'related_people_emails.limit(20)', 'processes.limit(20)'],
    };
  }

  if (type === 'external_advanced') {
    return {
      type,
      label: 'Consulta Externa Completa',
      credits: ADVANCED_CREDITS,
      datasets: ADVANCED_DATASETS.length ? ADVANCED_DATASETS : ['basic_data', 'registration_data', 'addresses_extended.limit(20)', 'phones_extended.limit(20)', 'emails_extended.limit(20)', 'related_people_phones.limit(20)', 'related_people_emails.limit(20)', 'processes.limit(20)'],
    };
  }

  return {
    type: 'external_advanced',
    label: 'Consulta Externa Completa',
    credits: ADVANCED_CREDITS,
    datasets: ADVANCED_DATASETS.length ? ADVANCED_DATASETS : ['basic_data', 'registration_data', 'addresses_extended.limit(20)', 'phones_extended.limit(20)', 'emails_extended.limit(20)', 'related_people_phones.limit(20)', 'related_people_emails.limit(20)', 'processes.limit(20)'],
  };
}

function findDeep(obj, keys) {
  if (!obj || typeof obj !== 'object') return null;
  const queue = [obj];
  const lowerKeys = keys.map((key) => key.toLowerCase());

  while (queue.length) {
    const current = queue.shift();
    if (!current || typeof current !== 'object') continue;

    for (const [key, value] of Object.entries(current)) {
      if (lowerKeys.includes(String(key).toLowerCase()) && value !== null && value !== undefined && value !== '') {
        return value;
      }
      if (value && typeof value === 'object') queue.push(value);
    }
  }

  return null;
}

function findAllDeep(obj, keys) {
  if (!obj || typeof obj !== 'object') return [];
  const queue = [obj];
  const lowerKeys = keys.map((key) => key.toLowerCase());
  const found = [];

  while (queue.length) {
    const current = queue.shift();
    if (!current || typeof current !== 'object') continue;

    for (const [key, value] of Object.entries(current)) {
      if (lowerKeys.includes(String(key).toLowerCase()) && value !== null && value !== undefined && value !== '') {
        found.push(value);
      }
      if (value && typeof value === 'object') queue.push(value);
    }
  }

  return found;
}

function asArray(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === 'object') return [value];
  return [value];
}

function uniqueByText(items, limit = 10) {
  const seen = new Set();
  const result = [];
  for (const item of items) {
    const key = JSON.stringify(item).toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(item);
    if (result.length >= limit) break;
  }
  return result;
}

function countFromAny(value) {
  if (typeof value === 'number') return value;
  if (Array.isArray(value)) return value.length;
  if (value && typeof value === 'object') {
    const direct = findDeep(value, ['TotalLawsuits', 'TotalProcesses', 'Total', 'Count', 'ProcessesCount', 'LawsuitsCount', 'NumberOfProcesses']);
    const parsed = Number(direct);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function formatMaybeDate(value) {
  if (!value) return null;
  const text = String(value);
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return text;
  return date.toISOString().slice(0, 10);
}

function titleCasePt(value) {
  const text = String(value || '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  return text
    .toLowerCase()
    .split(' ')
    .map((word) => {
      if (['de', 'da', 'do', 'das', 'dos', 'e', 'em'].includes(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

function translateExtraLabel(key) {
  const clean = String(key || '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  const lower = clean.toLowerCase();
  const map = {
    'zodiac sign': 'Signo',
    'zodiacsign': 'Signo',
    'specific type': 'Envolvimento da pessoa',
    'specifictype': 'Envolvimento da pessoa',
    'tax id number': 'CPF/CNPJ',
    'taxidnumber': 'CPF/CNPJ',
    'tax id': 'CPF/CNPJ',
    'taxid': 'CPF/CNPJ',
    'name': 'Nome',
    'full name': 'Nome completo',
    'phone': 'Telefone',
    'phones': 'Telefones',
    'email': 'E-mail',
    'emails': 'E-mails',
    'address': 'Endereço',
    'addresses': 'Endereços',
    'relationship': 'Relacionamento',
    'relationship type': 'Tipo de relacionamento',
    'economic relationship': 'Relacionamento econômico',
    'economic relationships': 'Relacionamentos econômicos',
    'mother name': 'Nome da mãe',
    'father name': 'Nome do pai',
    'birth date': 'Nascimento',
    'social number': 'Número social',
  };
  return map[lower] || clean;
}

function normalizeRoleText(value) {
  const text = titleCasePt(value);
  if (!text) return null;
  const upper = String(value || '').toUpperCase();
  const relationshipTranslations = {
    MOTHER: 'Mãe',
    FATHER: 'Pai',
    SON: 'Filho(a)',
    BROTHER: 'Irmão(ã)',
    SPOUSE: 'Cônjuge',
    PARTNER: 'Companheiro(a)',
    COUSIN: 'Primo(a)',
    UNCLE: 'Tio(a)',
    NEPHEW: 'Sobrinho(a)',
    GRANDSON: 'Neto(a)',
    GRANDPARENT: 'Avô/Avó',
    RELATIVE: 'Parente',
    HOUSEHOLD: 'Pessoa do mesmo domicílio',
    COWORKER: 'Colega de trabalho',
    NEIGHBOR: 'Vizinho(a)',
    RELATED: 'Pessoa relacionada',
  };
  if (relationshipTranslations[upper]) return relationshipTranslations[upper];
  if (upper.includes('VITIMA')) return text.replace('Vitima', 'Vítima');
  if (upper === 'LEAO') return 'Leão';
  return text;
}

function normalizePhone(item) {
  if (!item) return null;
  if (typeof item === 'string' || typeof item === 'number') {
    const digits = onlyDigits(item);
    return digits.length >= 8 ? { number: String(item) } : null;
  }
  const rawNumber = findDeep(item, ['Number', 'PhoneNumber', 'Telefone', 'Phone', 'FormattedNumber', 'FullNumber', 'Numero']);
  const areaCode = onlyDigits(findDeep(item, ['AreaCode', 'DDD', 'PhoneAreaCode']) || '');
  let numberDigits = onlyDigits(rawNumber || '');
  if ((numberDigits.length === 8 || numberDigits.length === 9) && areaCode.length === 2) {
    numberDigits = `${areaCode}${numberDigits}`;
  }
  if ((numberDigits.length === 12 || numberDigits.length === 13) && numberDigits.startsWith('55')) {
    numberDigits = numberDigits.slice(2);
  }
  const number = numberDigits || rawNumber;
  if (!number) return null;
  return {
    number: String(number),
    type: findDeep(item, ['Type', 'Tipo']) || null,
    ranking: findDeep(item, ['Ranking', 'Priority', 'Score']) || null,
    status: findDeep(item, ['ValidationStatus', 'Status', 'IsActive', 'Active', 'Ativo']) || null,
    is_main: findDeep(item, ['IsMain', 'Main', 'Principal']) || null,
    is_recent: findDeep(item, ['IsRecent', 'Recent', 'Recente']) || null,
    relationship: findDeep(item, ['Relationship', 'RelationshipType', 'TipoRelacionamento']) || null,
  };
}

function normalizeEmail(item) {
  if (!item) return null;
  if (typeof item === 'string') return item.includes('@') ? { email: item } : null;
  const email = findDeep(item, ['Email', 'EmailAddress', 'Address', 'EnderecoEmail']);
  if (!email || !String(email).includes('@')) return null;
  return {
    email: String(email),
    ranking: findDeep(item, ['Ranking', 'Priority', 'Score']) || null,
    type: findDeep(item, ['Type', 'Tipo']) || null,
    status: findDeep(item, ['ValidationStatus', 'Status', 'IsActive', 'Active', 'Ativo']) || null,
    is_main: findDeep(item, ['IsMain', 'Main', 'Principal']) || null,
    is_recent: findDeep(item, ['IsRecent', 'Recent', 'Recente']) || null,
    relationship: findDeep(item, ['Relationship', 'RelationshipType', 'TipoRelacionamento']) || null,
  };
}

function normalizeAddress(item) {
  if (!item) return null;
  if (typeof item === 'string') return { full: item };
  const street = findDeep(item, ['Street', 'AddressMain', 'Logradouro', 'Address', 'Endereco']);
  const number = findDeep(item, ['Number', 'Numero']);
  const complement = findDeep(item, ['Complement', 'Complemento']);
  const neighborhood = findDeep(item, ['Neighborhood', 'Bairro']);
  const city = findDeep(item, ['City', 'Cidade']);
  const state = findDeep(item, ['State', 'UF', 'Estado']);
  const zip = findDeep(item, ['ZipCode', 'PostalCode', 'CEP']);

  const full = [street, number, complement, neighborhood, city, state, zip].filter(Boolean).join(', ');
  if (!full) return null;

  return {
    full,
    street: street || null,
    number: number || null,
    complement: complement || null,
    neighborhood: neighborhood || null,
    city: city || null,
    state: state || null,
    zip: zip || null,
    type: findDeep(item, ['Type', 'Tipo']) || null,
    is_main: findDeep(item, ['IsMain', 'Main', 'Principal']) || null,
    is_recent: findDeep(item, ['IsRecent', 'Recent', 'Recente']) || null,
    relationship: findDeep(item, ['Relationship', 'RelationshipType', 'TipoRelacionamento']) || null,
  };
}

function normalizeProcess(item, index = 0, cpf = '') {
  if (!item || typeof item !== 'object') return null;
  const number = findDeep(item, ['Number', 'ProcessNumber', 'LawsuitNumber', 'CaseNumber', 'CNJNumber', 'NumeroProcesso']);
  const court = findDeep(item, ['CourtName', 'Court', 'Tribunal', 'ForumName']);
  const state = findDeep(item, ['State', 'UF', 'Estado']);
  const type = findDeep(item, ['CourtType', 'Type', 'Nature', 'Natureza', 'ProcedureType', 'CnjProcedureType']);
  const subject = findDeep(item, ['MainSubject', 'Subject', 'Assunto', 'CnjSubject']);
  const status = findDeep(item, ['Status', 'Situation', 'Situacao']);
  const distributionDate = formatMaybeDate(findDeep(item, ['NoticeDate', 'DistributionDate', 'DataDistribuicao', 'FilingDate']));
  const value = findDeep(item, ['Value', 'Amount', 'Valor']);
  const parties = asArray(findDeep(item, ['Parties', 'Partes', 'RelatedParties']));
  const cpfDigits = onlyDigits(cpf);
  const matchedParty = parties.find((party) => {
    const partyDoc = onlyDigits(findDeep(party, ['Doc', 'Document', 'TaxIdNumber', 'TaxId', 'CPF', 'Cpf', 'DocumentNumber']));
    return cpfDigits && partyDoc && partyDoc === cpfDigits;
  });
  const userParty = matchedParty || parties.find((party) => {
    const polarity = String(findDeep(party, ['Polarity', 'Polaridade']) || '').toUpperCase();
    const role = String(findDeep(party, ['Role', 'Type', 'PartyType', 'Tipo', 'Parte']) || '').toUpperCase();
    return polarity || role;
  });
  const polarity = userParty ? findDeep(userParty, ['Polarity', 'Polaridade']) : findDeep(item, ['PartyPolarity', 'Polaridade']);
  const specificType = userParty
    ? findDeep(userParty, ['SpecificType', 'Specific Type', 'TipoEspecifico', 'TipoEspecífico'])
    : findDeep(item, ['SpecificType', 'Specific Type', 'TipoEspecifico', 'TipoEspecífico']);
  const partyType = userParty
    ? findDeep(userParty, ['Role', 'Type', 'PartyType', 'Tipo', 'Parte'])
    : findDeep(item, ['PartyType', 'TipoParte', 'Role']);

  if (!number && !court && !type && !subject && !status) return null;

  return {
    title: number ? `Processo ${number}` : `Processo ${index + 1}`,
    number: number || null,
    court: court || null,
    state: state || null,
    type: type || null,
    subject: subject || null,
    status: status || null,
    distribution_date: distributionDate || null,
    value: value || null,
    person_role: simplifyProcessRole(polarity, partyType, specificType),
    specific_type: normalizeRoleText(specificType) || null,
    raw_role: specificType || partyType || polarity || null,
  };
}

function simplifyProcessRole(polarity, partyType, specificType) {
  if (specificType) return normalizeRoleText(specificType);
  const joined = `${polarity || ''} ${partyType || ''}`.toUpperCase();

  if (joined.includes('TESTEM') || joined.includes('WITNESS')) return 'Testemunha';
  if (joined.includes('ACUS') || joined.includes('REU') || joined.includes('RÉU') || joined.includes('DEFEND') || joined.includes('PASSIVE') || joined.includes('CLAIMED') || joined.includes('REQUERIDO') || joined.includes('EXECUTADO')) {
    return 'Réu, acusado ou parte acionada';
  }
  if (joined.includes('VICTIM') || joined.includes('VITIMA') || joined.includes('VÍTIMA')) return 'Vítima';
  if (joined.includes('AUTHOR') || joined.includes('AUTOR') || joined.includes('ACTIVE') || joined.includes('CLAIMANT') || joined.includes('REQUERENTE') || joined.includes('EXEQUENTE')) {
    return 'Autor, requerente ou parte que entrou com a ação';
  }
  if (joined.includes('ADVOG')) return 'Advogado vinculado ao processo';
  if (joined.includes('TERCEIRO') || joined.includes('INTERESS')) return 'Terceiro ou interessado';
  if (partyType || polarity) return `Parte relacionada: ${partyType || polarity}`;
  return 'Envolvimento não especificado pela fonte';
}

function collectContacts(firstResult) {
  const phoneNodes = findAllDeep(firstResult, ['Phones', 'PhoneNumbers', 'Telefones', 'PhoneData', 'MobilePhones', 'PhonesExtended', 'ExtendedPhones', 'PhonesData']);
  const emailNodes = findAllDeep(firstResult, ['Emails', 'EmailAddresses', 'E-mails', 'EmailData', 'EmailsExtended', 'ExtendedEmails', 'EmailsData']);
  const addressNodes = findAllDeep(firstResult, ['Addresses', 'Enderecos', 'Endereços', 'AddressData', 'AddressesExtended', 'ExtendedAddresses', 'AddressesData']);

  const phones = uniqueByText(phoneNodes.flatMap(asArray).map(normalizePhone).filter(Boolean), 50);
  const emails = uniqueByText(emailNodes.flatMap(asArray).map(normalizeEmail).filter(Boolean), 50);
  const addresses = uniqueByText(addressNodes.flatMap(asArray).map(normalizeAddress).filter(Boolean), 50);

  return { phones, emails, addresses };
}

function normalizeRelatedPerson(item) {
  if (!item || typeof item !== 'object') return null;
  const technicalType = String(item.Type || item.type || '');
  const technicalTypeParts = technicalType.split('-').map((part) => part.trim());
  const relatedCpfFromType = technicalTypeParts.find((part) => onlyDigits(part).length === 11);
  const relationshipFromType = technicalTypeParts.find((part) => [
    'COWORKER', 'NEIGHBOR', 'BROTHER', 'NEPHEW', 'MOTHER', 'SON', 'HOUSEHOLD',
    'GRANDSON', 'SPOUSE', 'RELATIVE', 'GRANDPARENT', 'UNCLE', 'COUSIN',
    'FATHER', 'PARTNER', 'RELATED',
  ].includes(String(part).toUpperCase()));
  const name = findDeep(item, [
    'Name', 'FullName', 'Nome', 'PersonName', 'RelatedName', 'RelatedPersonName',
    'RelatedEntityName', 'RelativeName', 'NomeRelacionado', 'NomePessoaRelacionada',
  ]);
  const taxId = findDeep(item, [
    'TaxIdNumber', 'TaxId', 'CPF', 'CNPJ', 'Document', 'DocumentNumber', 'FiscalNumber',
    'NumeroIdentificacaoFiscal', 'RelatedTaxIdNumber', 'RelatedPersonTaxIdNumber',
    'RelatedEntityTaxIdNumber', 'RelatedDocument', 'RelativeTaxIdNumber',
  ]) || relatedCpfFromType;
  const relationship = findDeep(item, ['Kinship', 'KinshipDegree', 'Degree', 'RelationDegree', 'GrauParentesco', 'Relationship', 'RelationshipType', 'TipoRelacionamento', 'EconomicRelationship', 'EconomicRelationshipType', 'SpecificType'])
    || relationshipFromType;
  const phonesRaw = findAllDeep(item, ['Phones', 'PhoneNumbers', 'Telefones', 'PhoneData', 'MobilePhones', 'Phone']);
  const phones = uniqueByText(phonesRaw.flatMap(asArray).map(normalizePhone).filter(Boolean), 10);
  if (!name && !taxId && !relationship && phones.length === 0) return null;
  return {
    name: name ? String(name) : null,
    full_name: name ? String(name) : null,
    tax_id: taxId ? String(taxId) : null,
    relationship: relationship ? normalizeRoleText(relationship) : null,
    phones,
    email: findDeep(item, ['Email', 'EmailAddress', 'E-mail']) || null,
  };
}

function mergeRelatedPeople(items) {
  const merged = new Map();
  const peopleWithCpf = items.filter((person) => onlyDigits(person?.tax_id || '').length === 11);
  const cpfKeysByRelationship = new Map();

  for (const person of peopleWithCpf) {
    const relationshipKey = String(person?.relationship || '').trim().toUpperCase();
    if (!relationshipKey) continue;
    const keys = cpfKeysByRelationship.get(relationshipKey) || new Set();
    keys.add(`cpf:${onlyDigits(person.tax_id)}`);
    cpfKeysByRelationship.set(relationshipKey, keys);
  }

  const orderedItems = [
    ...peopleWithCpf,
    ...items.filter((person) => onlyDigits(person?.tax_id || '').length !== 11),
  ];

  for (const person of orderedItems) {
    const cpf = onlyDigits(person?.tax_id || '');
    const relationshipKey = String(person?.relationship || '').trim().toUpperCase();
    const compatibleCpfKeys = cpfKeysByRelationship.get(relationshipKey);
    const safeRelatedCpfKey = cpf.length !== 11 && compatibleCpfKeys?.size === 1
      ? Array.from(compatibleCpfKeys)[0]
      : null;
    const key = cpf.length === 11
      ? `cpf:${cpf}`
      : safeRelatedCpfKey
        || `relation:${relationshipKey}:${String(person?.email || '')}`;
    const current = merged.get(key);
    if (!current) {
      merged.set(key, person);
      continue;
    }
    merged.set(key, {
      ...current,
      ...person,
      name: current.name || person.name || null,
      full_name: current.full_name || person.full_name || null,
      tax_id: current.tax_id || person.tax_id || null,
      relationship: current.relationship || person.relationship || null,
      email: current.email || person.email || null,
      phones: uniqueByText([...(current.phones || []), ...(person.phones || [])], 10),
    });
  }
  return Array.from(merged.values()).slice(0, 50);
}

function collectRelatedPeople(firstResult) {
  const relationNodes = findAllDeep(firstResult, [
    'RelatedPeople',
    'RelatedPersons',
    'RelatedEntities',
    'Relationships',
    'EconomicRelationships',
    'EconomicRelationshipData',
    'BusinessRelationships',
    'PersonalRelationships',
    'PeopleRelationships',
    'KycRelationships',
    'RelatedPeoplePhones',
    'RelatedPeopleEmails',
    'RelatedPeopleData',
    'Relacionamentos',
    'PessoasRelacionadas',
  ]);

  const flattened = [];
  for (const node of relationNodes) {
    if (Array.isArray(node)) flattened.push(...node);
    else if (node && typeof node === 'object') {
      const nested = findDeep(node, ['Items', 'Results', 'People', 'Persons', 'Relationships', 'RelatedPeople', 'RelatedPersons']);
      if (Array.isArray(nested)) flattened.push(...nested);
      else flattened.push(node);
    }
  }

  return mergeRelatedPeople(flattened.map(normalizeRelatedPerson).filter(Boolean));
}

function collectProcesses(firstResult, cpf = '') {
  const processNodes = findAllDeep(firstResult, ['Processes', 'Lawsuits', 'LawsuitData', 'Processos']);
  const flattened = [];
  for (const node of processNodes) {
    if (Array.isArray(node)) flattened.push(...node);
    else if (node && typeof node === 'object') {
      const nested = findDeep(node, ['Items', 'Results', 'Processes', 'Lawsuits']);
      if (Array.isArray(nested)) flattened.push(...nested);
      else flattened.push(node);
    }
  }
  return uniqueByText(flattened.map((item, index) => normalizeProcess(item, index, cpf)).filter(Boolean), 20);
}

function prettifyKey(key) {
  return translateExtraLabel(key);
}

function collectExtraFields(obj, limit = 120) {
  const ignored = new Set(['result', 'results', 'queryid', 'queryid', 'raw_response', 'processes', 'lawsuits', 'parties', 'addresses', 'phones', 'emails']);
  const fields = [];
  const seen = new Set();

  function walk(value, path = []) {
    if (fields.length >= limit) return;
    if (value === null || value === undefined || value === '') return;

    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      const key = path[path.length - 1] || 'Informação';
      const lower = String(key).toLowerCase();
      if (ignored.has(lower)) return;
      const label = path.slice(-2).map(prettifyKey).join(' - ');
      const text = String(value);
      const signature = `${label}:${text}`.toLowerCase();
      if (!seen.has(signature) && text.length <= 240) {
        seen.add(signature);
        fields.push({ label: label || 'Informação', value: text });
      }
      return;
    }

    if (Array.isArray(value)) {
      value.slice(0, 12).forEach((item, index) => walk(item, [...path, `${path[path.length - 1] || 'Item'} ${index + 1}`]));
      return;
    }

    if (typeof value === 'object') {
      Object.entries(value).forEach(([key, val]) => {
        if (!ignored.has(String(key).toLowerCase())) walk(val, [...path, key]);
      });
    }
  }

  walk(obj, []);
  return fields;
}

function buildSummary(rawResponse, consultationType, cached = false, cpf = '', search = null) {
  const firstResult = Array.isArray(rawResponse?.Result) ? rawResponse.Result[0] : rawResponse?.Result || rawResponse || {};

  const name = findDeep(firstResult, ['Name', 'FullName', 'Nome', 'nome']);
  const foundCpf = onlyDigits(findDeep(firstResult, ['TaxIdNumber', 'TaxId', 'CPF', 'Cpf', 'Document', 'DocumentNumber']) || cpf);
  const documentStatus = findDeep(firstResult, ['TaxIdStatus', 'CPFStatus', 'Status', 'StatusCPF', 'RegistrationStatus']);
  const birthDate = findDeep(firstResult, ['BirthDate', 'Nascimento', 'DateOfBirth']);
  const motherName = findDeep(firstResult, ['MotherName', 'NomeMae', 'MothersName', 'Mother']);
  const fatherName = findDeep(firstResult, ['FatherName', 'NomePai', 'FathersName', 'Father']);
  const socialNumber = findDeep(firstResult, ['SocialNumber', 'NIS', 'PIS', 'PASEP', 'NisPisPasep', 'SocialSecurityNumber']);
  const zodiacSign = normalizeRoleText(findDeep(firstResult, ['ZodiacSign', 'Zodiac Sign', 'Signo']));
  const lawsuitsNode = findDeep(firstResult, ['Processes', 'Lawsuits', 'LawsuitsDistributionData', 'LawsuitsDistribution']);
  const lawsuitsTotal = countFromAny(lawsuitsNode || firstResult);
  const queryId = rawResponse?.QueryId || rawResponse?.QueryID || findDeep(rawResponse, ['QueryId', 'QueryID']);
  const contacts = consultationType === 'external_advanced' || consultationType === 'external_complete' ? collectContacts(firstResult) : { phones: [], emails: [], addresses: [] };
  const processes = consultationType === 'external_advanced' ? collectProcesses(firstResult, foundCpf) : [];
  const related_people = consultationType === 'external_advanced' || consultationType === 'external_complete' ? collectRelatedPeople(firstResult) : [];

  return {
    source: 'BigDataCorp',
    cached,
    consultation_type: consultationType,
    name: name || null,
    cpf: foundCpf || null,
    cpf_masked: foundCpf || null,
    searched_type: search?.type || 'cpf',
    searched_value: search?.display || cpf || null,
    document_status: documentStatus || null,
    birth_date: birthDate || null,
    mother_name: motherName || null,
    father_name: fatherName || null,
    social_number: socialNumber || null,
    zodiac_sign: zodiacSign || null,
    mother_name_available: Boolean(motherName),
    lawsuits_total: lawsuitsTotal || processes.length || 0,
    has_lawsuit_indicators: Boolean(lawsuitsTotal > 0 || lawsuitsNode || processes.length),
    phones: contacts.phones,
    emails: contacts.emails,
    addresses: contacts.addresses,
    related_people,
    processes: processes,
    query_id: queryId || null,
    extra_fields: collectExtraFields(firstResult),
    message: 'Resultado externo tratado para apoio à análise. Use com responsabilidade e finalidade legítima.',
  };
}

// HMAC authenticated server-to-server envelope. The pre-existing Supabase service
// key stays on each backend, never transmitted. Domain-separated signing key.
const PURPOSE='locacheck-agent-complete-v1';
const exact=(obj,keys)=>obj && typeof obj==='object' && !Array.isArray(obj) && Object.keys(obj).length===keys.length && keys.every(k=>Object.hasOwn(obj,k));
const hex64=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const phone=x=>typeof x==='string'&&/^55\d{10,11}$/.test(x);
const group=x=>typeof x==='string'&&/^\d{1,30}(-\d{1,30})?@g\.us$/.test(x);
const aliasFor=(a,b)=>{if(!phone(a)||!phone(b))return false;const hi=a.length>b.length?a:b,lo=a.length>b.length?b:a;return hi.length===13&&lo.length===12&&hi[4]==='9'&&hi.slice(0,4)+hi.slice(5)===lo;};
function payloadParts(b){
 if(exact(b,['action'])&&b.action==='check')return ['check'];
 if(!exact(b,['action','phone','group','cpf','request_id','verified_alias'])||!['execute','execute_pdf'].includes(b.action)||
   !phone(b.phone)||!group(b.group)||typeof b.cpf!=='string'||!/^\d{11}$/.test(b.cpf)||!isValidCpf(b.cpf)||!hex64(b.request_id)||
   !(b.verified_alias===null||aliasFor(b.phone,b.verified_alias)))return null;
 return [b.action,b.phone,b.group,b.cpf,b.request_id,b.verified_alias];
}
export function signature(key,time,parts){
 const derived=crypto.createHmac('sha256',key).update(PURPOSE).digest();
 return crypto.createHmac('sha256',derived).update(JSON.stringify([time,...parts])).digest('hex');
}
const compare=(a,b)=>hex64(a)&&hex64(b)&&crypto.timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
function verifiedBody(req,key,now){
 if(typeof key!=='string'||key.length<40)return null;
 const time=req.headers['x-lc-time'],sig=req.headers['x-lc-signature'];
 if(typeof time!=='string'||!/^\d{13}$/.test(time)||Math.abs(now-Number(time))>90000)return null;
 let body=req.body;
 if(typeof body==='string'){if(body.length>2048)return null;try{body=JSON.parse(body);}catch{return null;}}
 const parts=payloadParts(body);if(!parts||!compare(sig,signature(key,time,parts)))return null;
 return body;
}
// Never trust a supplied CPF fallback, a related person's document, or a provider
// error object. A genuine top-level basic/registration identity must match.
export function matchedIdentity(raw,cpf){
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.Result)||raw.Result.length!==1)return false;
 const first=raw.Result[0];
 const sections=[first?.BasicData,first?.RegistrationData,first?.DadosBasicos,first?.DadosCadastrais,first].filter(x=>x&&typeof x==='object'&&!Array.isArray(x));
 let matches=false;
 for(const section of sections){
  const id=section.TaxIdNumber??section.TaxId??section.CPF??section.Cpf??section.DocumentNumber;
  if(id===undefined||id===null||String(id).trim()==='')continue;
  const actual=onlyDigits(id);
  if(actual.length!==11||actual!==cpf)return false;
  const name=section.Name??section.FullName??section.Nome??section.nome;
  if(typeof name==='string'&&name.trim().length>=3)matches=true;
 }
 return matches;
}
async function limitedJson(res){
 const reader=res.body?.getReader();if(!reader)throw Error('provider response unavailable');
 const chunks=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1500000){await reader.cancel();throw Error('provider response limit');}chunks.push(Buffer.from(value));}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
const cleanResult=(state,extra={})=>({ok:true,state,...extra});
const allowedReasons=new Set(['invalid','group','account','recharge','credits','busy','limit','expired']);
export function createHandler({admin,request=fetch,env=process.env,clock=Date.now}={}){
 return async function(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  const send=(status,body)=>res.status(status).json(body);
  if(req.method==='GET')return send(200,{ok:true,version:'13B.10',mode:'server-only'});
  if(req.method!=='POST')return send(405,{ok:false});
  const body=verifiedBody(req,env.LOCACHECK_AGENT_BRIDGE_SECRET||env.SUPABASE_SERVICE_ROLE_KEY,clock());
  if(!body)return send(401,{ok:false});
  const hasProvider=Boolean(env.BIGDATA_TOKEN_ID&&env.BIGDATA_ACCESS_TOKEN);
  if(body.action==='check')return send(200,{ok:true,version:'13B.10',provider_configured:hasProvider});
  if(!hasProvider)return send(503,{ok:false});
  const endpoint=env.BIGDATA_BASE_URL||'https://plataforma.bigdatacorp.com.br';
  // Retain existing configured official provider, reject redirects / other hosts.
  let provider;
  try{provider=new URL(endpoint);if(provider.protocol!=='https:'||provider.username||provider.password||
      !(provider.hostname==='bigdatacorp.com.br'||provider.hostname.endsWith('.bigdatacorp.com.br')))throw Error();}catch{return send(503,{ok:false});}
  const cfg=getConsultConfig('external_advanced');
  const subjectHash=crypto.createHash('sha256').update((env.BIGDATA_CACHE_HASH_SALT||env.SUPABASE_SERVICE_ROLE_KEY)+':cpf:'+body.cpf).digest('hex');
  const base={p_sender_phone:body.phone,p_group:body.group,p_request_id:body.request_id,p_subject_hash:subjectHash,p_verified_alias:body.verified_alias};
  const invoke=async(name,args)=>{const {data,error}=await admin.rpc(name,args);if(error)throw Error('database request failed');return data;};
  let claimed=false,finalAttempt=false;
  async function fail(){if(claimed&&!finalAttempt)try{await invoke('lc_wa_complete_fail',base);}catch{}}
  try{
   const claim=await invoke('lc_wa_complete_claim',base);
   if(claim?.ok!==true)return send(200,{ok:false,reason:allowedReasons.has(claim?.reason)?claim.reason:'site_rejected'});
   if(claim.duplicate===true)return send(200,cleanResult('duplicate'));
   if(claim.state!=='started'||typeof claim.user_id!=='string')throw Error('invalid claim');
   claimed=true;
   // Use the site's cache when valid. Old/incomplete entries don't trigger a blind debit.
   const cached=await admin.from('external_consultation_cache').select('raw_response').eq('cpf_hash',subjectHash).eq('consultation_type',cfg.type).gt('expires_at',new Date(clock()).toISOString()).order('created_at',{ascending:false}).limit(1).maybeSingle();
   if(cached.error)throw Error('cache lookup failed');
   let raw=cached.data?.raw_response;
   let cacheHit=matchedIdentity(raw,body.cpf);
   if(!cacheHit){
    const response=await request(endpoint.replace(/\/$/,'')+'/pessoas',{method:'POST',redirect:'error',headers:{accept:'application/json','content-type':'application/json',AccessToken:env.BIGDATA_ACCESS_TOKEN,TokenId:env.BIGDATA_TOKEN_ID},body:JSON.stringify({q:'doc{'+body.cpf+'}',Datasets:cfg.datasets.join(','),Limit:1}),signal:AbortSignal.timeout(15000)});
    if(!response.ok){await fail();return send(200,{ok:false,reason:'provider_error'});}
    raw=await limitedJson(response);
   }
   if(!matchedIdentity(raw,body.cpf)){await fail();return send(200,cleanResult('not_found'));}
   const summary=buildSummary(raw,cfg.type,cacheHit,body.cpf,{type:'cpf',display:body.cpf});
   if(summary.cpf!==body.cpf||!summary.name||JSON.stringify(summary).length>500000||JSON.stringify(raw).length>2000000){await fail();return send(200,cleanResult('not_found'));}
   // No calls for additional identities/relatives, and no raw personal data in HTTP response.
   // Existing site history, not WhatsApp, is the place to review authorized results.
   finalAttempt=true;
   const result=await invoke('lc_wa_complete_finish',{...base,p_cpf:body.cpf,p_datasets:cfg.datasets,p_summary:summary,p_raw:raw,p_cache_hit:cacheHit});
   if(result?.ok!==true)return send(200,{ok:false,reason:allowedReasons.has(result?.reason)?result.reason:'site_rejected'});
   if(result.duplicate===true)return send(200,cleanResult('duplicate'));
   if(result.state!=='completed')throw Error('unexpected finish');
   // Cache is best-effort only after atomic debit+history; no retry of a consultation.
   if(!cacheHit){
    try{const days=Math.min(7,Math.max(1,Number(env.BIGDATA_CACHE_DAYS)||7));await admin.from('external_consultation_cache').upsert({cpf_hash:subjectHash,cpf4:body.cpf.slice(-4),search_type:'cpf',search_value:body.cpf,search_hash:subjectHash,consultation_type:cfg.type,datasets:cfg.datasets,result_summary:summary,raw_response:raw,expires_at:new Date(clock()+days*86400000).toISOString(),updated_at:new Date(clock()).toISOString()},{onConflict:'cpf_hash,consultation_type'});}catch{}
   }
   // Only a new signed PDF request may receive a document after committed history/debit.
   // Never return raw response, never accept an alternate destination, never repeat a debit.
   if(body.action==='execute_pdf'){
    try{
     const uid=await invoke('lc_wa_match_user',{p_sender_phone:body.phone,p_verified_alias:body.verified_alias});
     const access=await invoke('lc_wa_access_auto',{p_sender_phone:body.phone,p_group:body.group,p_verified_alias:body.verified_alias});
     const profile=await admin.from('profiles').select('id,is_blocked,account_status').eq('id',claim.user_id).maybeSingle();
     if(uid===claim.user_id&&access?.group_allowed===true&&access?.recognized===true&&!profile.error&&profile.data?.id===uid&&profile.data.is_blocked!==true&&['ativo','active','approved','aprovado'].includes(String(profile.data.account_status||'').toLowerCase())){
      const {createAgentPdf}=await import('../_utils/agent-pdf.js');
      const pdf=createAgentPdf(summary,new Date(clock()));
      return send(200,cleanResult('completed',{pdf_b64:pdf.toString('base64')}));
     }
    }catch{}
    // The paid result was already saved: fallback to history, no retry.
   }
   return send(200,cleanResult('completed'));
  }catch{
   await fail();
   return send(503,{ok:false,reason:'uncertain'});
  }
 };
}
// Lazy import ensures the health page never discloses configuration, and the
// test harness can inject a fake database without importing credentials.
export default async function handler(req,res){
 if(req.method==='GET'){res.setHeader('Cache-Control','no-store');return res.status(200).json({ok:true,version:'13B.10',mode:'server-only'});}
 try{const {supabaseAdmin}=await import('../_utils/supabaseAdmin.js');return await createHandler({admin:supabaseAdmin})(req,res);}
 catch{return res.status(503).json({ok:false});}
}
