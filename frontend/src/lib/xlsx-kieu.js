// Ghi tệp .xlsx CÓ ĐỊNH DẠNG, không cần thư viện (v3.41 — tệp tổng hợp theo loại văn bản, lib/kl/tong-hop-vb/): phông Times New Roman, màu chữ, nền,
// khung, căn lề, định dạng số / ngày, gộp ô, chiều cao hàng, cố định hàng tiêu đề, bộ lọc, màu thẻ, thiết lập in (A4, hướng giấy, hàng lặp, vùng in,
// ngắt trang, số trang), liên kết tới ô trong tệp, thanh dữ liệu và biểu đồ vành (lib/xlsx-bieu-do.js). Dùng lại gói ZIP và hàm escape của lib/xlsx.js.
// Mọi giá trị là số liệu tĩnh (không công thức) nên trình xem trước trên điện thoại cũng hiện đủ số. Thuần — unit test frontend/tests/xlsx-kieu.test.mjs.
import { zip, xmlChu, tenSheet } from './xlsx.js';
import { bieuDoVanhXml, banVeXml } from './xlsx-bieu-do.js';

const enc = new TextEncoder();
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const NS_GOI = 'http://schemas.openxmlformats.org/package/2006/relationships';
const DAU = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NGAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const soNgayExcel = (d) => { const m = NGAY.exec(d); return (Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 86_400_000; };
export const chuCot = (i) => { let s = ''; for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
export const toaDo = (c, h) => `${chuCot(c)}${h}`;
export const tenTrongCongThuc = (ten) => `'${String(ten).replace(/'/g, "''")}'`;   // tên trang tính trong tham chiếu: 'Kết luận'!D5

// ── Trang tính đang dựng: ô theo (cột từ 0, hàng từ 1). tuyChon: { mauThe, thuPhong, dongBang, loc, in: { ngang, lapHang, tyLe, vuaTrang, vung, ngat } }.
export function taoTrang(ten, rong, tuyChon = {}) {
  return { ten, rong, hang: new Map(), gop: [], lienKet: [], thanh: [], bieuDo: null, ...tuyChon };
}
function hangCua(t, h) {
  if (!t.hang.has(h)) t.hang.set(h, { cao: null, o: new Map() });
  return t.hang.get(h);
}
// Kiểu ô k: { co, dam, nghieng, gach, mau, nen, khung, ngang, doc, xuong, thut, dang } — khung: true (bốn cạnh) | chuỗi cạnh 'tblr' | { canh, mau }.
export function datO(t, c, h, v, k) { hangCua(t, h).o.set(c, { v, k }); }
export function datCao(t, h, cao) { hangCua(t, h).cao = cao; }
// Gộp ô: giá trị ở ô đầu, kiểu áp cho mọi ô trong vùng (khung, nền hiện đủ).
export function gopO(t, c1, h1, c2, h2, v, k) {
  for (let h = h1; h <= h2; h++) for (let c = c1; c <= c2; c++) datO(t, c, h, h === h1 && c === c1 ? v : null, k);
  t.gop.push(`${toaDo(c1, h1)}:${toaDo(c2, h2)}`);
}
export const themLienKet = (t, c, h, den) => t.lienKet.push({ o: toaDo(c, h), den });   // den: "'Kết luận'!D45"

// ── Bảng kiểu: gom phông, nền, khung, định dạng số dùng chung; trả chỉ số kiểu của từng ô.
const DANG_SAN = { 0: 1, '0%': 9 };   // mã định dạng có sẵn của Excel
function boKieu() {
  const phong = ['<font><sz val="11"/><name val="Calibri"/></font>']; const nen = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
  const khung = ['<border><left/><right/><top/><bottom/><diagonal/></border>']; const dang = []; const xf = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
  const nho = { phong: new Map(), nen: new Map(), khung: new Map(), dang: new Map(), xf: new Map() };
  const lay = (ten, ds, khoa, tao) => { if (!nho[ten].has(khoa)) { nho[ten].set(khoa, ds.length); ds.push(tao()); } return nho[ten].get(khoa); };
  const canhXml = (ten, co, mau) => (co ? `<${ten} style="thin"><color rgb="FF${mau}"/></${ten}>` : `<${ten}/>`);
  function so(k) {
    if (!k) return 0;
    const p = lay('phong', phong, [k.co || 11, k.dam ? 1 : 0, k.nghieng ? 1 : 0, k.gach ? 1 : 0, k.mau || ''].join('|'),
      () => `<font>${k.dam ? '<b/>' : ''}${k.nghieng ? '<i/>' : ''}${k.gach ? '<u/>' : ''}<sz val="${k.co || 11}"/>${k.mau ? `<color rgb="FF${k.mau}"/>` : ''}<name val="Times New Roman"/><family val="1"/></font>`);
    const n = k.nen ? lay('nen', nen, k.nen, () => `<fill><patternFill patternType="solid"><fgColor rgb="FF${k.nen}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    const kh = k.khung === true ? { canh: 'tblr', mau: 'A6A6A6' } : typeof k.khung === 'string' ? { canh: k.khung, mau: 'A6A6A6' } : k.khung;
    const b = kh ? lay('khung', khung, `${kh.canh}|${kh.mau}`, () => `<border>${canhXml('left', kh.canh.includes('l'), kh.mau)}${canhXml('right', kh.canh.includes('r'), kh.mau)}`
      + `${canhXml('top', kh.canh.includes('t'), kh.mau)}${canhXml('bottom', kh.canh.includes('b'), kh.mau)}<diagonal/></border>`) : 0;
    const d = !k.dang ? 0 : DANG_SAN[k.dang] ?? 164 + lay('dang', dang, k.dang, () => k.dang);
    const can = `${k.ngang ? ` horizontal="${k.ngang}"` : ''} vertical="${k.doc || 'center'}"${k.xuong === false ? '' : ' wrapText="1"'}${k.thut ? ` indent="${k.thut}"` : ''}`;
    return lay('xf', xf, [p, n, b, d, can].join('|'), () => `<xf numFmtId="${d}" fontId="${p}" fillId="${n}" borderId="${b}" xfId="0" applyFont="1"${n ? ' applyFill="1"' : ''}${b ? ' applyBorder="1"' : ''}`
      + `${d ? ' applyNumberFormat="1"' : ''} applyAlignment="1"><alignment${can}/></xf>`);
  }
  const xml = () => `${DAU}<styleSheet xmlns="${NS}">${dang.length ? `<numFmts count="${dang.length}">${dang.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${xmlChu(f)}"/>`).join('')}</numFmts>` : ''}`
    + `<fonts count="${phong.length}">${phong.join('')}</fonts><fills count="${nen.length}">${nen.join('')}</fills><borders count="${khung.length}">${khung.join('')}</borders>`
    + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    + `<cellXfs count="${xf.length}">${xf.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return { so, xml };
}

// Một ô: số → số; 'YYYY-MM-DD' ở ô định dạng ngày → số ngày Excel; còn lại → chuỗi ghi thẳng trong ô. Ô rỗng có kiểu vẫn ghi (khung, nền).
function oXml(ref, { v, k }, s) {
  if (v === null || v === undefined || v === '') return s ? `<c r="${ref}" s="${s}"/>` : '';
  if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}" s="${s}"><v>${v}</v></c>`;
  if (k?.dang === 'dd/mm/yyyy' && NGAY.test(String(v))) return `<c r="${ref}" s="${s}"><v>${soNgayExcel(String(v))}</v></c>`;
  return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xmlChu(v)}</t></is></c>`;
}

function trangXml(t, kieu, coBanVe) {
  const tin = t.in || {};
  const vua = !tin.tyLe;   // không đặt tỷ lệ → co vừa bề rộng trang (vuaTrang: vừa cả một trang)
  const hang = [...t.hang.entries()].sort((a, b) => a[0] - b[0]).map(([h, d]) => {
    const o = [...d.o.entries()].sort((a, b) => a[0] - b[0]).map(([c, x]) => oXml(toaDo(c, h), x, kieu.so(x.k))).join('');
    return `<row r="${h}"${d.cao ? ` ht="${d.cao}" customHeight="1"` : ''}>${o}</row>`;
  }).join('');
  const dong = t.dongBang ? `<pane ySplit="${t.dongBang}" topLeftCell="A${t.dongBang + 1}" activePane="bottomLeft" state="frozen"/>` : '';
  return `${DAU}<worksheet xmlns="${NS}" xmlns:r="${NS_R}"><sheetPr>${t.mauThe ? `<tabColor rgb="FF${t.mauThe}"/>` : ''}${vua ? '<pageSetUpPr fitToPage="1"/>' : ''}</sheetPr>`
    + `<sheetViews><sheetView showGridLines="0"${t.thuPhong ? ` zoomScale="${t.thuPhong}"` : ''} workbookViewId="0">${dong}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>`
    + `<cols>${t.rong.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${hang}</sheetData>`
    + (t.loc ? `<autoFilter ref="${t.loc}"/>` : '')
    + (t.gop.length ? `<mergeCells count="${t.gop.length}">${t.gop.map((g) => `<mergeCell ref="${g}"/>`).join('')}</mergeCells>` : '')
    + t.thanh.map((b, i) => `<conditionalFormatting sqref="${b.vung}"><cfRule type="dataBar" priority="${i + 1}"><dataBar><cfvo type="num" val="0"/><cfvo type="num" val="1"/>`
      + `<color rgb="FF${b.mau}"/></dataBar></cfRule></conditionalFormatting>`).join('')
    + (t.lienKet.length ? `<hyperlinks>${t.lienKet.map((l) => `<hyperlink ref="${l.o}" location="${xmlChu(l.den)}"/>`).join('')}</hyperlinks>` : '')
    + '<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.55" header="0.25" footer="0.25"/>'
    + `<pageSetup paperSize="9" orientation="${tin.ngang ? 'landscape' : 'portrait'}"${vua ? ` fitToWidth="1" fitToHeight="${tin.vuaTrang ? 1 : 0}"` : ` scale="${tin.tyLe}"`}/>`
    + (tin.vuaTrang ? '' : '<headerFooter><oddFooter>&amp;C&amp;"Times New Roman,Regular"&amp;10Trang &amp;P/&amp;N</oddFooter></headerFooter>')
    + (tin.ngat?.length ? `<rowBreaks count="${tin.ngat.length}" manualBreakCount="${tin.ngat.length}">${tin.ngat.map((h) => `<brk id="${h}" max="16383" man="1"/>`).join('')}</rowBreaks>` : '')
    + (coBanVe ? '<drawing r:id="rId1"/>' : '') + '</worksheet>';
}

// dsTrang: các trang do taoTrang dựng (tên hợp lệ, không trùng — liên kết và tên vùng in dùng đúng tên này) → Uint8Array (.xlsx).
export function taoXlsxKieu(dsTrang) {
  const daCo = new Set();
  dsTrang.forEach((t) => { if (tenSheet(t.ten, daCo) !== t.ten) throw new Error(`Tên trang tính không hợp lệ hoặc trùng: ${t.ten}`); });
  const kieu = boKieu();
  let demVe = 0; const veSo = dsTrang.map((t) => (t.bieuDo ? ++demVe : 0));   // số thứ tự bản vẽ của từng trang (0 = không có biểu đồ)
  const trang = dsTrang.map((t, i) => trangXml(t, kieu, veSo[i] > 0));
  const ten = dsTrang.map((t, i) => [
    t.in?.vung ? `<definedName name="_xlnm.Print_Area" localSheetId="${i}">${xmlChu(tenTrongCongThuc(t.ten))}!${t.in.vung}</definedName>` : '',
    t.in?.lapHang ? `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">${xmlChu(tenTrongCongThuc(t.ten))}!$${t.in.lapHang[0]}:$${t.in.lapHang[1]}</definedName>` : '',
  ].join('')).join('');
  const kieuNoiDung = (duong, loai) => `<Override PartName="${duong}" ContentType="application/vnd.openxmlformats-officedocument.${loai}+xml"/>`;
  const tep = [
    ['[Content_Types].xml', `${DAU}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>`
      + '<Default Extension="xml" ContentType="application/xml"/>' + kieuNoiDung('/xl/workbook.xml', 'spreadsheetml.sheet.main') + kieuNoiDung('/xl/styles.xml', 'spreadsheetml.styles')
      + dsTrang.map((_, i) => kieuNoiDung(`/xl/worksheets/sheet${i + 1}.xml`, 'spreadsheetml.worksheet')).join('')
      + veSo.filter(Boolean).map((n) => kieuNoiDung(`/xl/drawings/drawing${n}.xml`, 'drawing') + kieuNoiDung(`/xl/charts/chart${n}.xml`, 'drawingml.chart')).join('') + '</Types>'],
    ['_rels/.rels', `${DAU}<Relationships xmlns="${NS_GOI}"><Relationship Id="rId1" Type="${NS_R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${DAU}<workbook xmlns="${NS}" xmlns:r="${NS_R}"><sheets>${dsTrang.map((t, i) => `<sheet name="${xmlChu(t.ten)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>`
      + `${ten ? `<definedNames>${ten}</definedNames>` : ''}</workbook>`],
    ['xl/_rels/workbook.xml.rels', `${DAU}<Relationships xmlns="${NS_GOI}">${dsTrang.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${NS_R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}`
      + `<Relationship Id="rId${dsTrang.length + 1}" Type="${NS_R}/styles" Target="styles.xml"/></Relationships>`],
    ...trang.map((xml, i) => [`xl/worksheets/sheet${i + 1}.xml`, xml]),
    ['xl/styles.xml', kieu.xml()],   // sau các trang: bảng kiểu đủ mọi kiểu đã dùng
  ];
  dsTrang.forEach((t, i) => {
    const n = veSo[i]; if (!n) return;
    tep.push([`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, `${DAU}<Relationships xmlns="${NS_GOI}"><Relationship Id="rId1" Type="${NS_R}/drawing" Target="../drawings/drawing${n}.xml"/></Relationships>`],
      [`xl/drawings/drawing${n}.xml`, DAU + banVeXml(t.bieuDo)],
      [`xl/drawings/_rels/drawing${n}.xml.rels`, `${DAU}<Relationships xmlns="${NS_GOI}"><Relationship Id="rId1" Type="${NS_R}/chart" Target="../charts/chart${n}.xml"/></Relationships>`],
      [`xl/charts/chart${n}.xml`, DAU + bieuDoVanhXml(t.bieuDo)]);
  });
  return zip(tep.map(([duong, xml]) => ({ ten: duong, du: enc.encode(xml) })));
}
