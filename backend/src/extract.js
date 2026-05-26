const path = require('path');
const mammoth = require('mammoth');
const ExcelJS = require('exceljs');
const pdfParse = require('pdf-parse');

const SUPPORTED = ['.pdf', '.docx', '.xlsx', '.txt', '.md'];

// Turn an ExcelJS cell value (which can be a string, number, Date, formula
// object, hyperlink object or rich text) into plain text.
function cellToString(value) {
  if (value == null) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'object') {
    if (Array.isArray(value.richText)) {
      return value.richText.map((t) => t.text).join('');
    }
    if (value.text != null) return String(value.text); // hyperlink
    if (value.result != null) return String(value.result); // formula
    return JSON.stringify(value);
  }
  return String(value);
}

// Extract raw text from an uploaded file buffer. Returns a single string.
async function extractText(buffer, filename) {
  const ext = path.extname(filename).toLowerCase();

  switch (ext) {
    case '.pdf': {
      const data = await pdfParse(buffer);
      return data.text;
    }

    case '.docx': {
      const { value } = await mammoth.extractRawText({ buffer });
      return value;
    }

    case '.xlsx': {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);
      const lines = [];
      workbook.eachSheet((sheet) => {
        lines.push(`# Sheet: ${sheet.name}`);
        sheet.eachRow((row) => {
          // row.values is 1-indexed (index 0 is unused).
          const cells = row.values.slice(1).map(cellToString);
          const line = cells.join(' | ').trim();
          if (line) lines.push(line);
        });
        lines.push(''); // blank line between sheets
      });
      return lines.join('\n');
    }

    case '.txt':
    case '.md':
      return buffer.toString('utf-8');

    case '.doc':
      throw new Error('Legacy .doc is not supported — please save as .docx');
    case '.xls':
      throw new Error('Legacy .xls is not supported — please save as .xlsx');

    default:
      throw new Error(
        `Unsupported file type: ${ext}. Supported: ${SUPPORTED.join(', ')}`
      );
  }
}

module.exports = { extractText, SUPPORTED };
