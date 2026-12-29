// Sajian Nusantara - a small Excel (.xlsx) writer of our own: one sheet, a few cell styles, real formulas.
// An .xlsx file is a zip of XML parts; the parts are stored uncompressed, so all it needs is a checksum per part.

window.App = window.App || {};

(function (App) {
  "use strict";

  const crcTable = (function () {
    const table = [];
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      table.push(c >>> 0);
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) {
      crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  // files: [{ name, text }] -> the bytes of a zip
  function zip(files) {
    const encoder = new TextEncoder();
    const chunks = [];
    const directory = [];
    let offset = 0;
    function little(view, position, value, size) {
      for (let i = 0; i < size; i += 1) {
        view[position + i] = (value >>> (8 * i)) & 0xff;
      }
    }
    files.forEach(function (file) {
      const name = encoder.encode(file.name);
      const data = encoder.encode(file.text);
      const crc = crc32(data);
      const header = new Uint8Array(30 + name.length);
      little(header, 0, 0x04034b50, 4);
      little(header, 4, 20, 2);
      little(header, 6, 0x0800, 2);
      little(header, 12, 0x5a21, 2);
      little(header, 14, crc, 4);
      little(header, 18, data.length, 4);
      little(header, 22, data.length, 4);
      little(header, 26, name.length, 2);
      header.set(name, 30);
      const entry = new Uint8Array(46 + name.length);
      little(entry, 0, 0x02014b50, 4);
      little(entry, 4, 20, 2);
      little(entry, 6, 20, 2);
      little(entry, 8, 0x0800, 2);
      little(entry, 14, 0x5a21, 2);
      little(entry, 16, crc, 4);
      little(entry, 20, data.length, 4);
      little(entry, 24, data.length, 4);
      little(entry, 28, name.length, 2);
      little(entry, 42, offset, 4);
      entry.set(name, 46);
      chunks.push(header, data);
      directory.push(entry);
      offset += header.length + data.length;
    });
    const size = directory.reduce(function (sum, entry) { return sum + entry.length; }, 0);
    const end = new Uint8Array(22);
    little(end, 0, 0x06054b50, 4);
    little(end, 8, files.length, 2);
    little(end, 10, files.length, 2);
    little(end, 12, size, 4);
    little(end, 16, offset, 4);
    return new Blob(chunks.concat(directory, [end]), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }

  function escapeXml(text) {
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // 1 -> A, 27 -> AA
  function columnName(number) {
    let name = "";
    let left = number;
    while (left > 0) {
      name = String.fromCharCode(65 + ((left - 1) % 26)) + name;
      left = Math.floor((left - 1) / 26);
    }
    return name;
  }

  // Style numbers a cell may use. The order matches cellXfs below.
  const styles = { plain: 0, title: 1, head: 2, bold: 3, money: 4, moneyBold: 5, percent: 6, whole: 7, percentBold: 8, note: 9 };

  const stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00;[Red]\\-#,##0.00"/></numFmts>' +
    '<fonts count="5"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="14"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font><font><i/><sz val="9"/><color rgb="FF4A5568"/><name val="Arial"/></font></fonts>' +
    '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F5E5A"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFCEFD8"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="10">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center"/></xf>' +
    '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="164" fontId="3" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>' +
    '<xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="10" fontId="3" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

  // cell: null | { value, style, formula }. A formula is written with its value, so the file reads right before Excel recalculates.
  function cellXml(cell, reference) {
    if (!cell || (cell.value === null && !cell.formula)) {
      return cell ? '<c r="' + reference + '" s="' + styles[cell.style || "plain"] + '"/>' : "";
    }
    const style = ' s="' + styles[cell.style || "plain"] + '"';
    if (typeof cell.value === "string" && !cell.formula) {
      return '<c r="' + reference + '"' + style + ' t="inlineStr"><is><t xml:space="preserve">' + escapeXml(cell.value) + "</t></is></c>";
    }
    return '<c r="' + reference + '"' + style + ">" + (cell.formula ? "<f>" + escapeXml(cell.formula) + "</f>" : "") + (cell.value === null ? "" : "<v>" + cell.value + "</v>") + "</c>";
  }

  // sheet: { name, rows: [[cell, ...]], widths: [n, ...], freeze: { column, row }, landscape }
  function build(sheet) {
    const rows = sheet.rows.map(function (row, rowIndex) {
      return '<row r="' + (rowIndex + 1) + '">' + row.map(function (cell, columnIndex) {
        return cellXml(cell, columnName(columnIndex + 1) + (rowIndex + 1));
      }).join("") + "</row>";
    }).join("");
    const columns = sheet.widths.map(function (width, index) {
      return '<col min="' + (index + 1) + '" max="' + (index + 1) + '" width="' + width + '" customWidth="1"/>';
    }).join("");
    const freeze = sheet.freeze;
    const pane = freeze ? '<pane xSplit="' + freeze.column + '" ySplit="' + freeze.row + '" topLeftCell="' + columnName(freeze.column + 1) + (freeze.row + 1) + '" activePane="bottomRight" state="frozen"/>' : "";
    const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    const office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    const packageRels = "http://schemas.openxmlformats.org/package/2006/relationships";
    const partType = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
    return zip([
      { name: "[Content_Types].xml", text: xml + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + partType + 'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + partType + 'worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="' + partType + 'styles+xml"/></Types>' },
      { name: "_rels/.rels", text: xml + '<Relationships xmlns="' + packageRels + '"><Relationship Id="rId1" Type="' + office + '/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: "xl/workbook.xml", text: xml + '<workbook xmlns="' + main + '" xmlns:r="' + office + '"><sheets><sheet name="' + escapeXml(sheet.name) + '" sheetId="1" r:id="rId1"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>' },
      { name: "xl/_rels/workbook.xml.rels", text: xml + '<Relationships xmlns="' + packageRels + '"><Relationship Id="rId1" Type="' + office + '/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="' + office + '/styles" Target="styles.xml"/></Relationships>' },
      { name: "xl/styles.xml", text: stylesXml },
      { name: "xl/worksheets/sheet1.xml", text: xml + '<worksheet xmlns="' + main + '"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0">' + pane + "</sheetView></sheetViews><cols>" + columns + "</cols><sheetData>" + rows + '</sheetData><pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="' + (sheet.landscape ? "landscape" : "portrait") + '" fitToWidth="1" fitToHeight="1"/></worksheet>' },
    ]);
  }

  App.xlsx = { build: build, columnName: columnName };
})(window.App);
