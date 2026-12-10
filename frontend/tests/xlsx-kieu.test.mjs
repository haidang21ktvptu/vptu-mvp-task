// v3.41 — bộ ghi .xlsx có định dạng (lib/xlsx-kieu.js, lib/xlsx-bieu-do.js): gói ZIP đọc lại được (CRC đúng), đủ phần (trang tính, bảng kiểu, bản vẽ, biểu đồ),
// XML đóng mở thẻ cân đối, kiểu dùng chung không lặp, ô ngày là số Excel, ô gộp giữ khung, hàng cố định, bộ lọc, liên kết trong tệp, vùng in, hàng lặp.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { taoTrang, datO, gopO, datCao, themLienKet, taoXlsxKieu, chuCot, toaDo, tenTrongCongThuc } from '../src/lib/xlsx-kieu.js';
import { docZip, crc32, chu, canDoi } from './doc-xlsx.mjs';

function tepMau() {
  const t1 = taoTrang('Tổng hợp', [5, 20, 12], { mauThe: '1F3864', in: { tyLe: 86, vung: '$A$1:$C$9', ngat: [5] } });
  gopO(t1, 0, 1, 2, 1, 'TIÊU ĐỀ & <thử>', { co: 15, dam: true, mau: '1F3864', ngang: 'center', xuong: false });
  datO(t1, 0, 3, 'Đã hoàn thành', { khung: true }); datO(t1, 1, 3, 7, { khung: true, dam: true, dang: '0' });
  datO(t1, 0, 4, 'Chưa hoàn thành', { khung: true }); datO(t1, 1, 4, 3, { khung: true, dam: true, dang: '0' });
  datO(t1, 2, 4, 0.3, { dang: '0.0%' }); datO(t1, 2, 3, 0, { dang: '0;-0;"-"' });
  t1.thanh.push({ vung: 'C3:C4', mau: '8FD19E' });
  t1.bieuDo = { cot: 1, hang: 5, rong: 3060000, cao: 1706400, vungNhan: `${tenTrongCongThuc('Tổng hợp')}!$A$3:$A$4`, vungSo: `${tenTrongCongThuc('Tổng hợp')}!$B$3:$B$4`,
    nhan: ['Đã hoàn thành', 'Chưa hoàn thành'], so: [7, 3], mau: ['2E8B57', 'F2A900'] };
  const t2 = taoTrang('Danh sách', [8, 40, 12], { dongBang: 1, thuPhong: 90, loc: 'A1:C3', in: { ngang: true, lapHang: [1, 1] } });
  ['Mã', 'Nội dung', 'Hạn'].forEach((n, c) => datO(t2, c, 1, n, { dam: true, nen: 'DCE6F2', khung: true, ngang: 'center' }));
  datO(t2, 0, 2, 'NV-1', { khung: true }); datO(t2, 1, 2, 'Dòng 1\nDòng 2', { khung: true, doc: 'top' }); datO(t2, 2, 2, '2026-10-01', { khung: true, dang: 'dd/mm/yyyy' });
  datO(t2, 0, 3, 'NV-2', { khung: true }); datO(t2, 1, 3, null, { khung: true, doc: 'top' }); datO(t2, 2, 3, null, { khung: true, dang: 'dd/mm/yyyy' });
  datCao(t2, 2, 30.5);
  themLienKet(t1, 0, 3, `${tenTrongCongThuc('Danh sách')}!B2`);
  return [t1, t2];
}

test('chuCot, toaDo, tên trang trong tham chiếu', () => {
  assert.deepEqual([chuCot(0), chuCot(25), chuCot(26), chuCot(701), chuCot(702)], ['A', 'Z', 'AA', 'ZZ', 'AAA']);
  assert.equal(toaDo(3, 12), 'D12');
  assert.equal(tenTrongCongThuc("Văn bản 'khác'"), "'Văn bản ''khác'''");
});

test('tệp có đủ phần, CRC đúng, XML cân đối; có bản vẽ và biểu đồ vành kèm số liệu nhớ sẵn', () => {
  const z = docZip(taoXlsxKieu(tepMau()));
  assert.deepEqual(Object.keys(z).sort(), ['[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels', 'xl/charts/chart1.xml', 'xl/drawings/_rels/drawing1.xml.rels',
    'xl/drawings/drawing1.xml', 'xl/styles.xml', 'xl/workbook.xml', 'xl/worksheets/_rels/sheet1.xml.rels', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml']);
  for (const [ten, p] of Object.entries(z)) { assert.equal(crc32(p.du), p.crc, ten); assert.ok(canDoi(chu(z, ten)), `XML cân đối: ${ten}`); }
  const loai = chu(z, '[Content_Types].xml');
  assert.match(loai, /PartName="\/xl\/drawings\/drawing1\.xml" ContentType="application\/vnd\.openxmlformats-officedocument\.drawing\+xml"/);
  assert.match(loai, /PartName="\/xl\/charts\/chart1\.xml" ContentType="application\/vnd\.openxmlformats-officedocument\.drawingml\.chart\+xml"/);
  const bd = chu(z, 'xl/charts/chart1.xml');
  assert.match(bd, /<doughnutChart>.*<f>&apos;Tổng hợp&apos;!\$A\$3:\$A\$4<\/f><strCache><ptCount val="2"\/><pt idx="0"><v>Đã hoàn thành<\/v><\/pt>/);
  assert.match(bd, /<numCache><formatCode>General<\/formatCode><ptCount val="2"\/><pt idx="0"><v>7<\/v><\/pt><pt idx="1"><v>3<\/v><\/pt><\/numCache>/);
  assert.match(bd, /<a:srgbClr val="2E8B57"\/>.*<a:srgbClr val="F2A900"\/>/);
  assert.match(chu(z, 'xl/worksheets/sheet1.xml'), /<drawing r:id="rId1"\/><\/worksheet>$/);
  assert.ok(!chu(z, 'xl/worksheets/sheet2.xml').includes('<drawing'), 'trang không có biểu đồ thì không có bản vẽ');
});

test('trang tính: ô gộp giữ khung, ô ngày là số Excel, ô rỗng có kiểu vẫn ghi, chiều cao hàng, cố định hàng, bộ lọc, liên kết, thanh dữ liệu, in', () => {
  const z = docZip(taoXlsxKieu(tepMau())); const s1 = chu(z, 'xl/worksheets/sheet1.xml'); const s2 = chu(z, 'xl/worksheets/sheet2.xml'); const wb = chu(z, 'xl/workbook.xml');
  assert.match(s1, /<mergeCells count="1"><mergeCell ref="A1:C1"\/><\/mergeCells>/);
  assert.match(s1, /<c r="A1" s="(\d+)" t="inlineStr"><is><t xml:space="preserve">TIÊU ĐỀ &amp; &lt;thử&gt;<\/t><\/is><\/c><c r="B1" s="\1"\/><c r="C1" s="\1"\/>/, 'ô trong vùng gộp cùng kiểu với ô đầu');
  assert.match(s1, /<hyperlinks><hyperlink ref="A3" location="&apos;Danh sách&apos;!B2"\/><\/hyperlinks>/);
  assert.match(s1, /<conditionalFormatting sqref="C3:C4"><cfRule type="dataBar" priority="1">/);
  assert.match(s1, /<pageSetup paperSize="9" orientation="portrait" scale="86"\/>/);
  assert.match(s1, /<rowBreaks count="1" manualBreakCount="1"><brk id="5" max="16383" man="1"\/><\/rowBreaks>/);
  assert.match(s1, /<sheetPr><tabColor rgb="FF1F3864"\/><\/sheetPr>/);
  assert.match(s2, /<sheetPr><pageSetUpPr fitToPage="1"\/><\/sheetPr>/);
  assert.match(s2, /<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"\/>/);
  assert.match(s2, /<autoFilter ref="A1:C3"\/>/);
  assert.match(s2, /<row r="2" ht="30\.5" customHeight="1">/);
  assert.match(s2, /<c r="C2" s="\d+"><v>46296<\/v><\/c>/, '1/10/2026 = 46296');
  assert.match(s2, /<c r="B3" s="\d+"\/><c r="C3" s="\d+"\/>/, 'ô rỗng có khung vẫn ghi');
  assert.match(s2, /Dòng 1\nDòng 2/);
  assert.match(s2, /<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"\/>/);
  assert.match(wb, /<definedName name="_xlnm\.Print_Area" localSheetId="0">&apos;Tổng hợp&apos;!\$A\$1:\$C\$9<\/definedName>/);
  assert.match(wb, /<definedName name="_xlnm\.Print_Titles" localSheetId="1">&apos;Danh sách&apos;!\$1:\$1<\/definedName>/);
  assert.match(wb, /<sheet name="Tổng hợp" sheetId="1" r:id="rId1"\/><sheet name="Danh sách" sheetId="2" r:id="rId2"\/>/);
});

test('bảng kiểu: phông Times New Roman, kiểu giống nhau dùng chung một chỉ số, định dạng số riêng có mã từ 164', () => {
  const z = docZip(taoXlsxKieu(tepMau())); const st = chu(z, 'xl/styles.xml'); const s2 = chu(z, 'xl/worksheets/sheet2.xml');
  const soXf = Number(/<cellXfs count="(\d+)">/.exec(st)[1]);
  assert.equal((st.match(/<xf numFmtId="\d+" fontId="\d+" fillId="\d+" borderId="\d+" xfId="0"/g) || []).length, soXf);
  assert.ok(soXf <= 12, `không lặp kiểu (${soXf})`);
  const [, a2, a3] = /<c r="A2" s="(\d+)"[\s\S]*<c r="A3" s="(\d+)"/.exec(s2);
  assert.equal(a2, a3, 'hai ô cùng kiểu → cùng chỉ số');
  assert.equal((st.match(/<name val="Times New Roman"\/>/g) || []).length, Number(/<fonts count="(\d+)">/.exec(st)[1]) - 1, 'mọi phông dùng trong ô là Times New Roman');
  assert.match(st, /<numFmt numFmtId="164" formatCode="[^"]+"\/>/);
  assert.match(st, /formatCode="0;-0;&quot;-&quot;"/);
  assert.match(st, /<border><left style="thin"><color rgb="FFA6A6A6"\/><\/left><right style="thin">/);
});

test('tên trang tính không hợp lệ hoặc trùng thì báo lỗi (liên kết và vùng in dùng đúng tên)', () => {
  assert.throws(() => taoXlsxKieu([taoTrang('A/B', [10])]), /Tên trang tính/);
  assert.throws(() => taoXlsxKieu([taoTrang('Trùng', [10]), taoTrang('trùng', [10])]), /Tên trang tính/);
});
