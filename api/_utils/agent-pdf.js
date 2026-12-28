import { usefulConsultationDetails, dateBr } from "../../src/services/consultationDetails.js";
// Same dependency-free PDF writer as the site, executed in memory on the backend.
const special = {'€':128,'‚':130,'ƒ':131,'„':132,'…':133,'†':134,'‡':135,'ˆ':136,'‰':137,'Š':138,'‹':139,'Œ':140,'Ž':142,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'˜':152,'™':153,'š':154,'›':155,'œ':156,'ž':158,'Ÿ':159};
function latin(text) {
  return Array.from(String(text).normalize('NFC')).map(c=>special[c] ?? (c.charCodeAt(0)>=32 && c.charCodeAt(0)<=255 ? c.charCodeAt(0) : 63));
}
function pdfString(text) { return '<'+latin(text).map(n=>n.toString(16).padStart(2,'0')).join('')+'>'; }
function wrap(text, size) {
  // Conservative Helvetica widths, including Portuguese accented characters.
  const width=c=>{
    const base=c.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    if(c===' ')return .32*size;
    if(/[MWmw@%]/.test(base))return 1.02*size;
    if(/[A-Z]/.test(base))return .83*size;
    if(/[ilIjtfr.,:;!|]/.test(base))return .46*size;
    if(/[a-z0-9]/.test(base))return .64*size;
    return .9*size;
  };
  const measure=s=>Array.from(s).reduce((total,c)=>total+width(c),0);
  const lines=[];let line='';const max=500;
  for(const word of String(text).trim().split(/\s+/)){
    if(line&&measure(line+' '+word)>max){lines.push(line);line='';}
    if(measure(word)>max){
      for(const c of Array.from(word)){if(line&&measure(line+c)>max){lines.push(line);line='';}line+=c;}
    }else line+=(line?' ':'')+word;
  }
  if(line)lines.push(line);return lines;
}
export function createReportPdf(entries) {
  const pages=[]; let commands=[], y=746;
  function newPage() {commands=['0.07 0.18 0.35 rg','0 786 595 56 re f','BT /F2 21 Tf 1 1 1 rg 42 808 Td '+pdfString('LocaCheck')+' Tj ET'];y=759;}
  function finish() {const page=pages.length+1;commands.push('BT /F1 9 Tf 0.35 0.42 0.52 rg 42 30 Td '+pdfString('LocaCheck | Página '+page)+' Tj ET');pages.push(commands.join('\n')+'\n');}
  newPage();
  for(const entry of entries) {
    const heading=entry.heading===true;const size=heading?13:10;const step=heading?18:13;
    // Conservative width bound for Helvetica; wrap long tokens too.
    const lines=wrap(entry.text,size);
    if(heading && y<90+lines.length*step){finish();newPage();}
    if(!heading && lines.length*step<690 && y<55+lines.length*step){finish();newPage();}
    if(heading)y-=5;
    for(const line of lines) {if(y<55){finish();newPage();} commands.push(`BT /${heading?'F2':'F1'} ${size} Tf ${heading?'0.06 0.16 0.34':'0.10 0.15 0.23'} rg 42 ${y} Td ${pdfString(line)} Tj ET`);y-=step;}
    y-=2;
  }
  finish();
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  const kids=[]; for(const stream of pages){const p=objects.length+1; kids.push(`${p} 0 R`);objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${p+1} 0 R >>`,`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);}
  objects[1]=`<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
  let pdf='%PDF-1.4\n';const offsets=[0];objects.forEach((obj,i)=>{offsets.push(pdf.length);pdf+=`${i+1} 0 obj\n${obj}\nendobj\n`;}); const start=pdf.length;pdf+=`xref\n0 ${offsets.length}\n0000000000 65535 f \n`+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}
// Only the same normalized fields the authenticated site renders; never raw provider JSON.
const values=x=>Array.isArray(x)?x:[];
const scalar=x=>typeof x==='string'||typeof x==='number'?String(x).replace(/[\x00-\x1f\x7f]/g,' ').trim():typeof x==='boolean'?(x?'Sim':'Não'):'';
export function createAgentPdf(item,at=new Date()){
 const entries=[];
 const add=(text,heading=false)=>{const clean=scalar(text);if(clean)entries.push({text:clean,heading});};
 const row=(label,value)=>{const clean=scalar(value);if(clean)add(label+': '+clean);};
 const list=(title,items,render)=>{add(title,true);if(!items.length)add('Nenhuma informação retornada.');items.forEach((x,i)=>{add('Item '+(i+1),true);render(x||{});});};
 const fields=(x,pairs)=>pairs.forEach(([key,label])=>row(label,x[key]));
 add('Consulta externa completa',true);
 add('Data: '+at.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}));
 add('Dados pessoais',true);
 fields(item,[['name','Nome'],['cpf','CPF'],['document_status','Situação cadastral'],['rg','RG'],['rg_issuer','Órgão emissor'],['nis','NIS'],['social_number','Número social'],['cnh','CNH'],['nationality','Nacionalidade'],['marital_status','Estado civil'],['occupation','Profissão'],['mother_name','Nome da mãe'],['father_name','Nome do pai']]);
 row('Nascimento',dateBr(item.birth_date)||item.birth_date);
 const phoneFields=[['number','Telefone'],['type','Tipo'],['status','Situação'],['is_main','Principal'],['is_recent','Recente']];
 list('Telefones',values(item.phones),x=>fields(x,phoneFields));
 list('E-mails',values(item.emails),x=>fields(x,[['email','E-mail'],['type','Tipo'],['status','Situação'],['is_main','Principal'],['is_recent','Recente']]));
 list('Endereços',values(item.addresses),x=>fields(x,[['full','Endereço'],['type','Tipo'],['city','Cidade'],['state','UF'],['zip','CEP'],['zip_code','CEP'],['is_main','Principal'],['is_recent','Recente']]));
 list('Pessoas relacionadas',values(item.related_people),x=>{row('Nome',x.full_name||x.name);row('CPF/CNPJ',x.tax_id);row('Relacionamento',x.relationship||x.relationship_type);row('E-mail',x.email);values(x.phones).forEach(p=>fields(p||{},phoneFields));});
 add('Resumo de processos',true);row('Informações encontradas',item.has_lawsuit_indicators);row('Quantidade informada',item.lawsuits_total);
 list('Processos judiciais resumidos',values(item.processes).slice(0,30),x=>{fields(x,[['number','Processo'],['court','Tribunal'],['state','UF'],['type','Tipo'],['status','Situação'],['person_role','Envolvimento da pessoa'],['specific_type','Participação'],['distribution_date','Data'],['subject','Assunto'],['value','Valor informado'],['latest_update','Última atualização']]);values(x.parties).forEach(p=>{row('Pessoa envolvida',p?.name);row('Participação',p?.role);});});
 const details=usefulConsultationDetails(item);if(details.length){add('Informações cadastrais complementares',true);details.forEach(f=>row(f.label,f.value));}
 add('Documento de uso restrito do solicitante. Verifique as informações e utilize somente para finalidade legítima.');
 const pdf=Buffer.from(createReportPdf(entries));
 if(pdf.length>1500000||pdf.length<100)throw Error('PDF fora do limite');
 return pdf;
}
