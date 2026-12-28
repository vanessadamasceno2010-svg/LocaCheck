// Presentation only: allowlist of useful fields already returned in the consultation.
// Deliberately excludes provider telemetry, identifiers already shown elsewhere,
// match keys, confidence/uniqueness scores, raw related people's contact fields.
const normalized = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const text = value => ['string','number'].includes(typeof value) ? String(value).replace(/[\x00-\x1f\x7f]/g,' ').trim() : '';
export function dateBr(value) {
 const str=text(value);
 const m=/^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(str);
 if(!m)return '';
 const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));
 return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[3]?m[3]+'/'+m[2]+'/'+m[1]:'';
}
export function usefulConsultationDetails(item={}) {
 const incoming=Array.isArray(item.extra_fields)?item.extra_fields:[];
 const lookup=(...keys)=>{
  const wanted=new Set(keys.map(normalized));
  const found=[...new Set(incoming.filter(f=>wanted.has(normalized(f?.label))).map(f=>text(f?.value)).filter(v=>v&&v.length<=120))];
  return found.length===1?found[0]:'';
 };
 const rows=[];
 const add=(label,value)=>{if(value)rows.push({label,value});};
 // Useful age and alias, if provided; primary identity is not repeated.
 const age=lookup('Basic Data - Age','Dados básicos - Idade');
 if(/^\d{1,3}$/.test(age)&&+age<=125)add('Idade informada',age+' anos');
 const alias=lookup('Aliases - Common Name','Nomes alternativos - Nome usual');
 if(alias&&normalized(alias)!==normalized(item.name||item.nome))add('Nome usual',alias);
 const origin=lookup('Basic Data - Birth Country','Dados básicos - País de nascimento');
 if(origin&&!text(item.nationality)){
  const n=normalized(origin);
  add('País de nascimento',['brasil','brazil','brasileira','brasileiro'].includes(n)?'Brasil':origin);
 }
 const source=lookup('Basic Data - Tax Id Origin','Dados básicos - Origem do CPF');
 if(source)add('Origem do cadastro',normalized(source)==='receita federal'?'Receita Federal':source);
 const region=lookup('Basic Data - Tax Id Fiscal Region','Dados básicos - Região fiscal');
 if(region&&/^[A-Z]{2}(?:\s*[-/,]\s*[A-Z]{2})*$/i.test(region))add('Região fiscal do CPF',region.toUpperCase());
 add('Data de referência da situação cadastral',dateBr(lookup('Basic Data - Tax Id Status Date','Dados básicos - Data da situação cadastral')));
 add('Última atualização cadastral informada',dateBr(lookup('Basic Data - Last Update Date','Dados básicos - Última atualização')));
 return rows;
}
