import { formatGBP, formatUKDate } from "./defaults";
import type { BusinessSettingsData, PdfTheme, QuoteRecord } from "./types";

interface PdfPalette {
  topBar: [number, number, number];
  headerBg: [number, number, number] | null;
  headerText: [number, number, number];
  headerSubtext: [number, number, number];
  titleAccent: [number, number, number];
  sectionLabel: [number, number, number];
  tableHeadBg: [number, number, number];
  tableHeadText: [number, number, number];
  categoryText: [number, number, number];
  zebraBg: [number, number, number];
  totalBoxBg: [number, number, number];
  totalBoxLabel: [number, number, number];
  totalBoxAmount: [number, number, number];
}

const PDF_PALETTES: Record<PdfTheme, PdfPalette> = {
  executive: {
    topBar: [245, 158, 11], // #F59E0B champagne gold
    headerBg: [15, 23, 42], // #0F172A deep slate
    headerText: [255, 255, 255],
    headerSubtext: [203, 213, 225],
    titleAccent: [251, 191, 36], // #FBBF24
    sectionLabel: [180, 83, 9],
    tableHeadBg: [15, 23, 42],
    tableHeadText: [255, 255, 255],
    categoryText: [180, 83, 9],
    zebraBg: [248, 250, 252],
    totalBoxBg: [15, 23, 42],
    totalBoxLabel: [255, 255, 255],
    totalBoxAmount: [251, 191, 36],
  },
  minimal: {
    topBar: [15, 23, 42], // razor-sharp dark charcoal top line
    headerBg: null, // gallery white header
    headerText: [15, 23, 42],
    headerSubtext: [71, 85, 105],
    titleAccent: [15, 23, 42],
    sectionLabel: [100, 116, 139],
    tableHeadBg: [241, 245, 249],
    tableHeadText: [15, 23, 42],
    categoryText: [51, 65, 85],
    zebraBg: [250, 251, 252],
    totalBoxBg: [241, 245, 249],
    totalBoxLabel: [15, 23, 42],
    totalBoxAmount: [15, 23, 42],
  },
  heritage: {
    topBar: [217, 119, 6], // #D97706 warm British brass
    headerBg: [10, 25, 47], // #0A192F Heritage British Navy
    headerText: [255, 255, 255],
    headerSubtext: [191, 209, 231],
    titleAccent: [245, 158, 11],
    sectionLabel: [10, 25, 47],
    tableHeadBg: [10, 25, 47],
    tableHeadText: [255, 255, 255],
    categoryText: [146, 64, 14],
    zebraBg: [241, 245, 249],
    totalBoxBg: [10, 25, 47],
    totalBoxLabel: [255, 255, 255],
    totalBoxAmount: [251, 191, 36],
  },
};

export function buildPdfFilename(
  quoteNumber: string,
  customerName: string
): string {
  const safeRef = (quoteNumber || "DRAFT")
    .trim()
    .replace(/[^a-zA-Z0-9-_]/g, "");
  const safeCustomer = (customerName || "Customer")
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `Quote-${safeRef}-${safeCustomer || "Customer"}.pdf`;
}

export function buildWhatsAppSummary(
  quote: QuoteRecord,
  settings: BusinessSettingsData
): string {
  const greetingName = quote.customerName?.trim() || "there";
  const highlights = quote.lineItems
    .slice(0, 6)
    .map(
      (item) =>
        `• [${item.category}] ${item.description} — ${formatGBP(item.total)}`
    )
    .join("\n");

  const extraCount =
    quote.lineItems.length > 6
      ? `\n• ...and ${quote.lineItems.length - 6} more item(s)`
      : "";

  const vatLine = settings.vatRegistered
    ? `Subtotal: ${formatGBP(quote.subtotal)}\nVAT (20%): ${formatGBP(quote.vatAmount)}\n*Total: ${formatGBP(quote.total)}*`
    : `*Total: ${formatGBP(quote.total)}* (No VAT)`;

  const lines = [
    `Hi ${greetingName},`,
    ``,
    `Thanks for your enquiry. Here is your quote from *${settings.companyName}* (${quote.quoteNumber}):`,
    ``,
    `*${quote.jobTitle}*`,
    quote.scopeSummary ? quote.scopeSummary : "",
    ``,
    highlights ? `*Breakdown:*\n${highlights}${extraCount}` : "",
    ``,
    vatLine,
    ``,
    `Valid for 30 days. ${settings.defaultTerms ? settings.defaultTerms.split(".")[0] + "." : ""}`.trim(),
    ``,
    `Let me know if you'd like to go ahead or have any questions.`,
    `Kind regards,`,
    `${settings.companyName}${settings.phone ? ` • ${settings.phone}` : ""}`,
  ];

  return lines
    .filter((line, idx, arr) => {
      if (line === "" && arr[idx - 1] === "") return false;
      return true;
    })
    .join("\n")
    .trim();
}

export function buildMailtoHref(
  quote: QuoteRecord,
  settings: BusinessSettingsData
): string {
  const to = encodeURIComponent(quote.customerEmail || "");
  const subject = encodeURIComponent(
    `Quote ${quote.quoteNumber} — ${quote.jobTitle} (${settings.companyName})`
  );

  const itemLines = quote.lineItems
    .map(
      (item) =>
        `- [${item.category}] ${item.description} (${item.quantity} ${item.unit} @ ${formatGBP(item.unitPrice)}): ${formatGBP(item.total)}`
    )
    .join("\n");

  const bodyText = [
    `Dear ${quote.customerName || "Customer"},`,
    ``,
    `Please find below the summary for quote ${quote.quoteNumber} (${quote.jobTitle}), valid for 30 days from ${formatUKDate(quote.createdAt)}.`,
    ``,
    quote.scopeSummary ? `Scope of Work:\n${quote.scopeSummary}\n` : "",
    itemLines ? `Itemised Summary:\n${itemLines}\n` : "",
    `Subtotal (Net): ${formatGBP(quote.subtotal)}`,
    settings.vatRegistered
      ? `VAT (20%): ${formatGBP(quote.vatAmount)}`
      : `VAT: Not Applicable`,
    `Grand Total: ${formatGBP(quote.total)}`,
    ``,
    settings.defaultTerms ? `Terms & Conditions:\n${settings.defaultTerms}\n` : "",
    `Please reply to this email or call ${settings.phone || "us"} if you would like to proceed.`,
    ``,
    `Kind regards,`,
    settings.companyName,
    settings.phone ? `Tel: ${settings.phone}` : "",
    settings.email ? `Email: ${settings.email}` : "",
    settings.vatRegistered && settings.vatNumber
      ? `VAT No: ${settings.vatNumber}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  return `mailto:${to}?subject=${subject}&body=${encodeURIComponent(bodyText)}`;
}

async function fetchImageAsDataUrl(
  url: string
): Promise<{ dataUrl: string; format: "PNG" | "JPEG" } | null> {
  if (!url) return null;
  if (url.startsWith("data:image/")) {
    const format: "PNG" | "JPEG" = url.startsWith("data:image/png")
      ? "PNG"
      : "JPEG";
    return { dataUrl: url, format };
  }
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return null;
    const blob = await res.blob();
    const format: "PNG" | "JPEG" = blob.type.includes("png") ? "PNG" : "JPEG";
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        typeof reader.result === "string"
          ? resolve(reader.result)
          : reject(new Error("Failed to read logo"));
      reader.onerror = () => reject(new Error("Logo read error"));
      reader.readAsDataURL(blob);
    });
    return { dataUrl, format };
  } catch {
    return null;
  }
}

export async function downloadQuotePdf(
  quote: QuoteRecord,
  settings: BusinessSettingsData,
  themeOverride?: PdfTheme
): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const activeTheme: PdfTheme = themeOverride || settings.pdfTheme || "executive";
  const palette = PDF_PALETTES[activeTheme] || PDF_PALETTES.executive;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;

  // Top Accent Bar
  doc.setFillColor(...palette.topBar);
  doc.rect(0, 0, pageWidth, activeTheme === "minimal" ? 1.8 : 3.5, "F");

  // Header Band (dark slate/navy for executive/heritage, hairline white for minimal)
  if (palette.headerBg) {
    doc.setFillColor(...palette.headerBg);
    doc.rect(0, 3.5, pageWidth, 38, "F");
  } else {
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, 41.5, pageWidth - margin, 41.5);
  }

  let leftTextX = margin;
  if (settings.logoUrl) {
    const logo = await fetchImageAsDataUrl(settings.logoUrl);
    if (logo) {
      try {
        doc.addImage(logo.dataUrl, logo.format, margin, 9, 22, 22);
        leftTextX = margin + 26;
      } catch {
        // Ignore invalid image format
      }
    }
  }

  // Company details (left)
  doc.setTextColor(...palette.headerText);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(settings.companyName || "UK Trade Services", leftTextX, 15.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...palette.headerSubtext);
  const companyMeta: string[] = [];
  if (settings.phone) companyMeta.push(`Tel: ${settings.phone}`);
  if (settings.email) companyMeta.push(settings.email);
  if (companyMeta.length > 0) {
    doc.text(companyMeta.join("  |  "), leftTextX, 22.5);
  }
  if (settings.vatRegistered && settings.vatNumber) {
    doc.text(`VAT Registration No: ${settings.vatNumber}`, leftTextX, 28.5);
  } else if (!settings.vatRegistered) {
    doc.text("Non-VAT Registered Business", leftTextX, 28.5);
  }

  // Quotation badge & metadata (right)
  doc.setTextColor(...palette.titleAccent);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("QUOTATION", pageWidth - margin, 15.5, { align: "right" });

  doc.setTextColor(...palette.headerText);
  doc.setFontSize(9);
  doc.text(`Ref: ${quote.quoteNumber}`, pageWidth - margin, 22.5, {
    align: "right",
  });
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...palette.headerSubtext);
  doc.text(
    `Issued: ${formatUKDate(quote.createdAt)}  |  Valid for 30 Days`,
    pageWidth - margin,
    28.5,
    { align: "right" }
  );

  // Customer & Job Details section
  let cursorY = 50;

  // Prepared For Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, cursorY, pageWidth - margin * 2, 28, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("PREPARED FOR", margin + 4, cursorY + 6);

  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(quote.customerName || "Valued Customer", margin + 4, cursorY + 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  if (quote.customerAddress) {
    doc.text(quote.customerAddress, margin + 4, cursorY + 17.5);
  }
  const contactLine = [quote.customerPhone, quote.customerEmail]
    .filter(Boolean)
    .join("  •  ");
  if (contactLine) {
    doc.text(contactLine, margin + 4, cursorY + 23);
  }

  cursorY += 35;

  // Job Title & Scope of Work
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...palette.sectionLabel);
  doc.text("JOB TITLE & SCOPE OF WORK", margin, cursorY);

  cursorY += 5.5;
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(quote.jobTitle || "Trade Quotation", margin, cursorY);

  if (quote.scopeSummary) {
    cursorY += 5.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    const wrappedScope = doc.splitTextToSize(
      quote.scopeSummary,
      pageWidth - margin * 2
    );
    doc.text(wrappedScope, margin, cursorY);
    cursorY += wrappedScope.length * 4.4 + 4;
  } else {
    cursorY += 6;
  }

  // Itemised Breakdown Table
  const tableRows = quote.lineItems.map((item) => [
    item.category,
    item.description,
    `${item.quantity} ${item.unit}`,
    formatGBP(item.unitPrice),
    formatGBP(item.total),
  ]);

  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin },
    head: [["Category", "Description", "Qty", "Unit Price", "Total"]],
    body:
      tableRows.length > 0
        ? tableRows
        : [["—", "No line items added", "—", "£0.00", "£0.00"]],
    theme: activeTheme === "minimal" ? "plain" : "grid",
    headStyles: {
      fillColor: palette.tableHeadBg,
      textColor: palette.tableHeadText,
      fontStyle: "bold",
      fontSize: 8.5,
      cellPadding: 3.2,
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [30, 41, 59],
      cellPadding: 3.2,
      lineColor: [226, 232, 240],
      lineWidth: 0.15,
    },
    alternateRowStyles: {
      fillColor: palette.zebraBg,
    },
    columnStyles: {
      0: { cellWidth: 22, fontStyle: "bold", textColor: palette.categoryText },
      1: { cellWidth: "auto" },
      2: { cellWidth: 22, halign: "right" },
      3: { cellWidth: 26, halign: "right" },
      4: { cellWidth: 28, halign: "right", fontStyle: "bold" },
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? cursorY + 30;

  let totalsY = finalY + 8;
  if (totalsY > pageHeight - 55) {
    doc.addPage();
    totalsY = 20;
  }

  // Totals Summary Box
  const boxWidth = 76;
  const boxX = pageWidth - margin - boxWidth;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text("Subtotal (Net)", boxX, totalsY);
  doc.setTextColor(15, 23, 42);
  doc.text(formatGBP(quote.subtotal), pageWidth - margin, totalsY, {
    align: "right",
  });

  totalsY += 6;
  doc.setTextColor(71, 85, 105);
  doc.text(
    settings.vatRegistered ? "UK VAT (20%)" : "VAT (Not Registered)",
    boxX,
    totalsY
  );
  doc.setTextColor(15, 23, 42);
  doc.text(formatGBP(quote.vatAmount), pageWidth - margin, totalsY, {
    align: "right",
  });

  totalsY += 4;
  doc.setFillColor(...palette.totalBoxBg);
  if (activeTheme === "minimal") {
    doc.setDrawColor(15, 23, 42);
    doc.roundedRect(boxX - 3, totalsY, boxWidth + 3, 11, 1.5, 1.5, "FD");
  } else {
    doc.roundedRect(boxX - 3, totalsY, boxWidth + 3, 11, 1.5, 1.5, "F");
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...palette.totalBoxLabel);
  doc.text("GRAND TOTAL", boxX, totalsY + 7.2);
  doc.setTextColor(...palette.totalBoxAmount);
  doc.text(formatGBP(quote.total), pageWidth - margin - 1, totalsY + 7.2, {
    align: "right",
  });

  // Terms & Conditions Footer
  let termsY = totalsY + 20;
  if (settings.defaultTerms) {
    if (termsY > pageHeight - 32) {
      doc.addPage();
      termsY = 20;
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, termsY - 3, pageWidth - margin, termsY - 3);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("TERMS & CONDITIONS", margin, termsY + 2);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const wrappedTerms = doc.splitTextToSize(
      settings.defaultTerms,
      pageWidth - margin * 2
    );
    doc.text(wrappedTerms, margin, termsY + 7);
  }

  // Page footer
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Generated with TradeQuote AI  •  ${settings.companyName}  •  ${quote.quoteNumber}`,
    pageWidth / 2,
    pageHeight - 8,
    { align: "center" }
  );

  doc.save(buildPdfFilename(quote.quoteNumber, quote.customerName));
}
