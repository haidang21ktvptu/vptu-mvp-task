// Biểu đồ vành (doughnut) cho tệp .xlsx của lib/xlsx-kieu.js (v3.41). b = { cot, hang: ô neo góc trên trái (từ 0); rong, cao: kích thước (EMU, 360000 = 1 cm);
// vungNhan, vungSo: vùng ô nguồn ("'Tổng hợp'!$A$10:$A$12"); nhan: [chữ], so: [số], mau: [mã màu từng phần] }. Kèm số liệu nhớ sẵn (cache) để trình xem
// không tính lại vẫn vẽ đúng; mở bằng Excel thì biểu đồ đọc lại từ vùng ô nguồn. Chữ trong biểu đồ cùng phông Times New Roman với bảng.
import { xmlChu } from './xlsx.js';

const NS_C = 'http://schemas.openxmlformats.org/drawingml/2006/chart';
const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const chu = (dam) => { const p = `sz="1000" b="${dam ? 1 : 0}"><a:latin typeface="Times New Roman"/><a:cs typeface="Times New Roman"/>`;
  return `<txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr ${p}</a:defRPr></a:pPr><a:endParaRPr lang="vi-VN" ${p}</a:endParaRPr></a:p></txPr>`; };
const NHAN_SO = `<dLbls>${chu(true)}<showLegendKey val="0"/><showVal val="1"/><showCatName val="0"/><showSerName val="0"/><showPercent val="0"/><showBubbleSize val="0"/><showLeaderLines val="0"/></dLbls>`;

export function bieuDoVanhXml(b) {
  const diem = b.mau.map((m, i) => `<dPt><idx val="${i}"/><bubble3D val="0"/><spPr><a:solidFill><a:srgbClr val="${m}"/></a:solidFill><a:ln><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln></spPr></dPt>`).join('');
  const nho = (ds) => `<ptCount val="${ds.length}"/>${ds.map((v, i) => `<pt idx="${i}"><v>${xmlChu(v)}</v></pt>`).join('')}`;
  return `<chartSpace xmlns="${NS_C}" xmlns:a="${NS_A}"><roundedCorners val="0"/><chart><autoTitleDeleted val="1"/><plotArea><layout/><doughnutChart><varyColors val="1"/>`
    + `<ser><idx val="0"/><order val="0"/>${diem}${NHAN_SO}<cat><strRef><f>${xmlChu(b.vungNhan)}</f><strCache>${nho(b.nhan)}</strCache></strRef></cat>`
    + `<val><numRef><f>${xmlChu(b.vungSo)}</f><numCache><formatCode>General</formatCode>${nho(b.so)}</numCache></numRef></val></ser>`
    + `${NHAN_SO}<firstSliceAng val="0"/><holeSize val="55"/></doughnutChart></plotArea><legend><legendPos val="r"/><overlay val="0"/>${chu(false)}</legend>`
    + '<plotVisOnly val="1"/><dispBlanksAs val="gap"/></chart></chartSpace>';
}

export const banVeXml = (b) => `<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="${NS_A}"><xdr:oneCellAnchor>`
  + `<xdr:from><xdr:col>${b.cot}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${b.hang}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="${b.rong}" cy="${b.cao}"/>`
  + '<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="2" name="Bieu do 1"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>'
  + `<a:graphic><a:graphicData uri="${NS_C}"><c:chart xmlns:c="${NS_C}" xmlns:r="${NS_R}" r:id="rId1"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`;
