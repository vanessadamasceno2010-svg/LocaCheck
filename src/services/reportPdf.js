// Small, dependency-free PDF writer. All report data stays in the browser.
const special = {'€':128,'‚':130,'ƒ':131,'„':132,'…':133,'†':134,'‡':135,'ˆ':136,'‰':137,'Š':138,'‹':139,'Œ':140,'Ž':142,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'˜':152,'™':153,'š':154,'›':155,'œ':156,'ž':158,'Ÿ':159};
function latin(text) {
  return Array.from(String(text).normalize('NFC')).map(c=>special[c] ?? (c.charCodeAt(0)>=32 && c.charCodeAt(0)<=255 ? c.charCodeAt(0) : 63));
}
function pdfString(text) { return '<'+latin(text).map(n=>n.toString(16).padStart(2,'0')).join('')+'>'; }
function wrap(text, max) {
  const words=String(text).trim().split(/\s+/); const lines=[]; let line='';
  for (const word of words) {
    if (line && line.length+word.length+1>max) {lines.push(line);line='';}
    if (word.length>max) {for(let i=0;i<word.length;i+=max) {const chunk=word.slice(i,i+max);if(chunk.length===max) lines.push(chunk);else line=chunk;}}
    else line+=(line?' ':'')+word;
  }
  if(line) lines.push(line);return lines;
}
export function createReportPdf(entries) {
  const pages=[]; let commands=[], y=746;
  function newPage() {commands=['0.07 0.18 0.35 rg','0 786 595 56 re f','BT /F2 21 Tf 1 1 1 rg 42 808 Td '+pdfString('LocaCheck')+' Tj ET'];y=759;}
  function finish() {const page=pages.length+1;commands.push('BT /F1 9 Tf 0.35 0.42 0.52 rg 42 30 Td '+pdfString('LocaCheck | Página '+page)+' Tj ET');pages.push(commands.join('\n')+'\n');}
  newPage();
  for(const entry of entries) {
    const heading=entry.heading===true;const size=heading?13:10;const step=heading?20:15;
    // Conservative width bound for Helvetica; wrap long tokens too.
    const lines=wrap(entry.text,heading?40:50);
    if(heading && y<85+lines.length*step){finish();newPage();}
    if(heading)y-=7;
    for(const line of lines) {if(y<55){finish();newPage();} commands.push(`BT /${heading?'F2':'F1'} ${size} Tf ${heading?'0.06 0.16 0.34':'0.10 0.15 0.23'} rg 42 ${y} Td ${pdfString(line)} Tj ET`);y-=step;}
    y-=3;
  }
  finish();
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  const kids=[]; for(const stream of pages){const p=objects.length+1; kids.push(`${p} 0 R`);objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${p+1} 0 R >>`,`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);}
  objects[1]=`<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
  let pdf='%PDF-1.4\n';const offsets=[0];objects.forEach((obj,i)=>{offsets.push(pdf.length);pdf+=`${i+1} 0 obj\n${obj}\nendobj\n`;}); const start=pdf.length;pdf+=`xref\n0 ${offsets.length}\n0000000000 65535 f \n`+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}
export function reportEntries(html) {
  const doc=new DOMParser().parseFromString(html,'text/html');
  return Array.from(doc.querySelectorAll('.subtitle,.meta > div,.card h2,.card .muted,.card .row,.card .mini > b,.card .mini > p,.card .process > b,.card .process > p,.card .partyList > strong,.card .partyList > p,.card .empty,.notice,.footer')).map(node=>({heading:node.matches('.subtitle,h2,.mini > b,.process > b,.partyList > strong'),text:Array.from(node.childNodes).map(n=>n.textContent.trim()).filter(Boolean).join(' ')})).filter(entry=>entry.text);
}
