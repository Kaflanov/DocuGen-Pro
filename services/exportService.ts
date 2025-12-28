
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, AlignmentType, WidthType, BorderStyle, VerticalAlign, ImageRun } from "docx";
import { DocumentData, TranslationStrings } from "../types";

const THEME_BLUE_HEX = "4B91F1";
const THEME_BLUE_RGB: [number, number, number] = [75, 145, 241];

/**
 * Helper to convert Image URL to Base64 for PDF/Word
 */
const getBase64FromUrl = async (url: string): Promise<string> => {
  if (!url) return "";
  try {
    const data = await fetch(url, { mode: 'cors' });
    const blob = await data.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
    });
  } catch (e) {
    console.error("Failed to fetch image for base64 (CORS or link issue)", e);
    return "";
  }
};

const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
};

const loadUnicodeFonts = async (pdf: jsPDF) => {
  try {
    const fonts = [
      { name: "Roboto-Regular.ttf", style: "normal", url: "https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.1.66/fonts/Roboto/Roboto-Regular.ttf" },
      { name: "Roboto-Bold.ttf", style: "bold", url: "https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.1.66/fonts/Roboto/Roboto-Medium.ttf" },
      { name: "Roboto-Italic.ttf", style: "italic", url: "https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.1.66/fonts/Roboto/Roboto-Italic.ttf" },
      { name: "Roboto-BoldItalic.ttf", style: "bolditalic", url: "https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.1.66/fonts/Roboto/Roboto-MediumItalic.ttf" }
    ];
    
    await Promise.all(fonts.map(async (font) => {
      const buffer = await fetch(font.url).then(res => res.arrayBuffer());
      const b64 = arrayBufferToBase64(buffer);
      pdf.addFileToVFS(font.name, b64);
      pdf.addFont(font.name, "Roboto", font.style);
    }));

    pdf.setFont("Roboto", "normal");
    return true;
  } catch (e) {
    return false;
  }
};

const stripTags = (text: string) => text ? text.replace(/<[^>]*>?/gm, '') : '';

const drawRichText = (pdf: jsPDF, text: string, x: number, y: number, maxWidth: number, fontSize: number) => {
  if (!text) return y;
  const parts = text.split(/(<[^>]+>[^<]+<\/[^>]+>)/g);
  let currentX = x;
  let currentY = y;
  const lineHeight = fontSize * 0.45;
  pdf.setFontSize(fontSize);
  
  parts.forEach(part => {
    if (!part) return;
    let style = "normal";
    let isHighlight = false;
    let cleanText = part;
    if (part.startsWith("<b>")) { style = "bold"; cleanText = part.replace(/<\/?b>/g, ""); }
    else if (part.startsWith("<i>")) { style = "italic"; cleanText = part.replace(/<\/?i>/g, ""); }
    else if (part.startsWith("<mark>")) { isHighlight = true; cleanText = part.replace(/<\/?mark>/g, ""); }
    pdf.setFont("Roboto", style);
    if (isHighlight) {
      const textWidth = pdf.getTextWidth(cleanText);
      pdf.setFillColor(255, 255, 0);
      pdf.rect(currentX, currentY - (fontSize * 0.35), textWidth, fontSize * 0.45, "F");
    }
    const words = cleanText.split(' ');
    words.forEach((word, wordIndex) => {
      const wordPlusSpace = word + (wordIndex < words.length - 1 ? ' ' : '');
      const wordWidth = pdf.getTextWidth(wordPlusSpace);
      if (currentX + wordWidth > x + maxWidth) { currentX = x; currentY += lineHeight; }
      pdf.text(wordPlusSpace, currentX, currentY);
      currentX += wordWidth;
    });
  });
  return currentY + lineHeight;
};

export const exportToDocx = async (docData: DocumentData, t: TranslationStrings) => {
  const lineSum = docData.items.reduce((acc, item) => acc + (item.quantity * item.price), 0);
  const taxRate = docData.taxRate / 100;
  const logoBase64 = await getBase64FromUrl(docData.logoUrl);
  
  let netPrice: number = 0;
  let taxAmount: number = 0;
  let totalPrice: number = 0;

  if (docData.showPrices) {
    if (docData.vatIncluded) {
      totalPrice = lineSum;
      netPrice = totalPrice / (1 + taxRate);
      taxAmount = totalPrice - netPrice;
    } else {
      netPrice = lineSum;
      taxAmount = netPrice * taxRate;
      totalPrice = netPrice + taxAmount;
    }
  }

  const title = docData.type === 'OFFER' ? t.typeOffer : docData.type === 'WARRANTY' ? t.typeWarranty : t.typeAct;
  const children: any[] = [];

  if (logoBase64 && logoBase64.includes('image')) {
    const base64Data = logoBase64.split(',')[1];
    children.push(
      new Paragraph({
        children: [
          new ImageRun({
            data: Uint8Array.from(atob(base64Data), c => c.charCodeAt(0)),
            transformation: { width: 120, height: 50 },
          } as any),
        ],
      })
    );
  } else {
    children.push(
      new Paragraph({
        children: [
          new TextRun({ text: "i", bold: true, size: 56, color: "000000" }),
          new TextRun({ text: "Comp", bold: true, color: THEME_BLUE_HEX, size: 56 }),
        ],
      })
    );
  }

  // Header Table
  children.push(
    new Paragraph({ spacing: { before: 200 } }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE },
        left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
        insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              children: [
                new Paragraph({ children: [new TextRun({ text: "ICOMP LTD MMC", bold: true, size: 22 })] }),
                new Paragraph({ children: [new TextRun({ text: "58D Bülbül Prospekti, Bakı", size: 18, color: "666666" })] }),
                new Paragraph({ children: [new TextRun({ text: "Telefon: +99450 6707600", size: 18, color: "666666" })] }),
              ],
            }),
            new TableCell({
              verticalAlign: VerticalAlign.TOP,
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [new TextRun({ text: title.toUpperCase(), bold: true, size: 48, color: THEME_BLUE_HEX, italics: docData.titleItalic })],
                }),
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [new TextRun({ text: `${t.docNumber} ${docData.number}`, bold: true, size: 20 })],
                }),
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [new TextRun({ text: `${t.date}: ${docData.date}`, size: 18, color: "666666" })],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
    new Paragraph({ spacing: { before: 400 } })
  );

  // Items Table Header
  const headerCells = [
    new TableCell({ shading: { fill: THEME_BLUE_HEX }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "№", color: "FFFFFF", bold: true, size: 18 })] })] }),
    new TableCell({ shading: { fill: THEME_BLUE_HEX }, children: [new Paragraph({ children: [new TextRun({ text: t.itemName, color: "FFFFFF", bold: true, size: 18 })] })] }),
    new TableCell({ shading: { fill: THEME_BLUE_HEX }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "pcs", color: "FFFFFF", bold: true, size: 18 })] })] }),
  ];

  if (docData.showPrices) {
    headerCells.push(
      new TableCell({ shading: { fill: THEME_BLUE_HEX }, children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `${t.price} ${docData.currency}`, color: "FFFFFF", bold: true, size: 18 })] })] }),
      new TableCell({ shading: { fill: THEME_BLUE_HEX }, children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `${t.total} ${docData.currency}`, color: "FFFFFF", bold: true, size: 18 })] })] })
    );
  }

  headerCells.push(
    new TableCell({ shading: { fill: THEME_BLUE_HEX }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: t.itemWarranty, color: "FFFFFF", bold: true, size: 18 })] })] })
  );

  // Items Table
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: headerCells,
        }),
        ...docData.items.map((item, i) => {
          const itemCells = [
            new TableCell({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: (i + 1).toString(), size: 18 })] })] }),
            new TableCell({ children: [
                new Paragraph({ children: [new TextRun({ text: stripTags(item.name), bold: true, size: 18 })] }),
                new Paragraph({ children: [new TextRun({ text: stripTags(item.description), size: 16, color: "666666" })] }),
                ...(item.serialNumber ? [new Paragraph({ children: [new TextRun({ text: stripTags(item.serialNumber), size: 14, color: THEME_BLUE_HEX })] })] : [])
            ]}),
            new TableCell({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: item.quantity.toString(), size: 18 })] })] }),
          ];

          if (docData.showPrices) {
            itemCells.push(
              new TableCell({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: item.price.toFixed(2), size: 18 })] })] }),
              new TableCell({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: (item.quantity * item.price).toFixed(2), bold: true, size: 18 })] })] })
            );
          }

          itemCells.push(
            new TableCell({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: item.warranty, size: 18 })] })] })
          );

          return new TableRow({ children: itemCells });
        }),
      ],
    })
  );

  // Totals - only if Prices are shown
  if (docData.showPrices) {
    children.push(
      new Paragraph({ spacing: { before: 600 } }),
      new Table({
        alignment: AlignmentType.RIGHT,
        width: { size: 40, type: WidthType.PERCENTAGE },
        borders: {
          top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE },
          left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
          insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE },
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: t.subtotal + ":", size: 18, color: "666666" })] })] }),
              new TableCell({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `${netPrice.toFixed(2)} ${docData.currency}`, size: 18 })] })] }),
            ]
          }),
          new TableRow({
            children: [
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: t.tax + ":", size: 18, color: "666666" })] })] }),
              new TableCell({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `${taxAmount.toFixed(2)} ${docData.currency}`, size: 18 })] })] }),
            ]
          }),
          new TableRow({
            children: [
              new TableCell({ borders: { top: { style: BorderStyle.SINGLE, size: 2, color: "000000" } }, children: [new Paragraph({ children: [new TextRun({ text: t.total.toUpperCase() + ":", bold: true, size: 22, color: THEME_BLUE_HEX })] })] }),
              new TableCell({ borders: { top: { style: BorderStyle.SINGLE, size: 2, color: "000000" } }, children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `${totalPrice.toFixed(2)} ${docData.currency}`, bold: true, size: 24 })] })] }),
            ]
          }),
        ]
      })
    );
  }

  // Footer / Notes
  children.push(
    new Paragraph({ spacing: { before: 600 } }),
    new Paragraph({ children: [new TextRun({ text: t.notes.toUpperCase() + ":", bold: true, size: 18, color: "999999" })] }),
    new Paragraph({
      spacing: { before: 100 },
      children: [new TextRun({ text: stripTags(docData.notes || ""), size: 20, italics: docData.notesItalic })],
    })
  );

  const doc = new Document({
    sections: [{
      properties: { page: { margin: { top: 1134, right: 1134, bottom: 1134, left: 1134 } } },
      children: children,
    }],
  });

  const blob = await Packer.toBlob(doc);
  const url = window.URL.createObjectURL(blob);
  const a = window.document.createElement("a");
  a.href = url;
  a.download = `${docData.type}_${docData.number}.docx`;
  a.click();
  window.URL.revokeObjectURL(url);
};

export const exportToPdf = async (doc: DocumentData, t: TranslationStrings) => {
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  await loadUnicodeFonts(pdf);

  const [tr, tg, tb] = THEME_BLUE_RGB;
  const baseFontSize = doc.baseFontSize || 10;
  const tableFontSize = doc.tableFontSize || 9;

  const logoBase64 = await getBase64FromUrl(doc.logoUrl); 
  if (logoBase64 && logoBase64.includes('image')) {
    pdf.addImage(logoBase64, 'PNG', 15, 12, 35, 15);
  } else {
    pdf.setTextColor(0, 0, 0); 
    pdf.setFontSize(32);
    pdf.setFont("Roboto", "bold");
    pdf.text("i", 15, 25);
    pdf.setTextColor(tr, tg, tb); 
    pdf.text("Comp", 17.5, 25);
  }

  pdf.setTextColor(0, 0, 0);
  pdf.setFontSize(baseFontSize + 1);
  pdf.text("ICOMP LTD MMC", 15, 45);
  pdf.setFontSize(baseFontSize - 1);
  pdf.setFont("Roboto", "normal");
  pdf.text("58D Bülbül Prospekti, Bakı", 15, 50);
  pdf.text("Telefon: +99450 6707600", 15, 55);

  pdf.setFontSize(26);
  pdf.setFont("Roboto", doc.titleItalic ? "bolditalic" : "bold");
  const title = doc.type === 'OFFER' ? t.typeOffer : doc.type === 'WARRANTY' ? t.typeWarranty : t.typeAct;
  pdf.text(title, 105, 30, { align: 'center' });

  pdf.setFontSize(baseFontSize);
  pdf.setFont("Roboto", "normal");
  pdf.text(`${t.docNumber} ${doc.number}`, 195, 22, { align: 'right' });
  pdf.text(`${t.date}: ${doc.date}`, 195, 27, { align: 'right' });

  const clientX = 125;
  pdf.setFont("Roboto", "bold");
  pdf.text(`${t.clientName}:`, clientX, 45);
  pdf.setFont("Roboto", "normal");
  pdf.text(doc.clientName || "_________________", clientX + 30, 45);
  
  const tableHeaders = ["№", t.itemName, "pcs"];
  if (doc.showPrices) {
    tableHeaders.push(`Qiymət ${doc.currency}`, `Məbləğ ${doc.currency}`);
  }
  tableHeaders.push(t.itemWarranty);

  const tableData = doc.items.map((item, index) => {
    const nameStr = stripTags(item.name) + (item.serialNumber ? "\n" + stripTags(item.serialNumber) : "") + "\n" + stripTags(item.description);
    const row = [index + 1, nameStr, item.quantity];
    if (doc.showPrices) {
      row.push(item.price.toFixed(2), (item.quantity * item.price).toFixed(2));
    }
    row.push(item.warranty);
    return row;
  });

  const columnStyles: any = { 
    0: { cellWidth: 10, halign: 'center' }, 
    1: { cellWidth: doc.showPrices ? 65 : 120 }, 
    2: { cellWidth: 15, halign: 'center' }
  };

  if (doc.showPrices) {
    columnStyles[3] = { cellWidth: 25, halign: 'right' };
    columnStyles[4] = { cellWidth: 25, halign: 'right' };
    columnStyles[5] = { cellWidth: 25, halign: 'center' };
  } else {
    columnStyles[3] = { cellWidth: 25, halign: 'center' };
  }

  autoTable(pdf, {
    startY: 75,
    head: [tableHeaders],
    body: tableData,
    theme: 'grid',
    styles: { font: "Roboto", fontSize: tableFontSize, cellPadding: 4, valign: 'middle' },
    headStyles: { fillColor: [tr, tg, tb], textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center' },
    columnStyles: columnStyles,
    margin: { left: 15, right: 15 }
  });

  const finalY = (pdf as any).lastAutoTable.finalY + 5;
  
  if (doc.showPrices) {
    const lineSum = doc.items.reduce((acc, item) => acc + (item.quantity * item.price), 0);
    const taxRate = doc.taxRate / 100;
    
    let netPrice: number;
    let taxAmt: number;
    let total: number;

    if (doc.vatIncluded) {
      total = lineSum;
      netPrice = total / (1 + taxRate);
      taxAmt = total - netPrice;
    } else {
      netPrice = lineSum;
      taxAmt = netPrice * taxRate;
      total = netPrice + taxAmt;
    }

    pdf.setFontSize(baseFontSize - 1);
    pdf.setTextColor(120, 120, 120);
    pdf.text(`${t.subtotal}: ${netPrice.toFixed(2)} ${doc.currency}`, 195, finalY + 5, { align: 'right' });
    pdf.text(`${t.tax}: ${taxAmt.toFixed(2)} ${doc.currency}`, 195, finalY + 10, { align: 'right' });

    pdf.setFontSize(baseFontSize + 1);
    pdf.setFont("Roboto", "bold");
    pdf.setTextColor(tr, tg, tb);
    pdf.text(`${t.total}: ${total.toFixed(2)} ${doc.currency}`, 195, finalY + 18, { align: 'right' });
    pdf.setTextColor(0, 0, 0);
  }
  
  if (doc.notes) {
    const notesY = doc.showPrices ? finalY + 30 : finalY + 10;
    pdf.setFontSize(baseFontSize);
    pdf.text(`${t.notes}:`, 15, notesY);
    drawRichText(pdf, doc.notes, 15, notesY + 7, 180, baseFontSize);
  }

  pdf.save(`${doc.type}_${doc.number}.pdf`);
};
