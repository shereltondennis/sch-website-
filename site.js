const estimateForm = document.querySelector("#estimate-form");

if (estimateForm) {
  const serviceSelect = estimateForm.elements.namedItem("projectType");
  const requestedService = new URLSearchParams(window.location.search).get("service");

  if (requestedService && [...serviceSelect.options].some(option => option.value === requestedService || option.text === requestedService)) {
    serviceSelect.value = requestedService;
  }

  estimateForm.addEventListener("submit", event => {
    event.preventDefault();

    const formData = new FormData(estimateForm);
    const selectedFile = formData.get("attachment");
    const lines = [
      `Customer name: ${formData.get("name")}`,
      `Phone number: ${formData.get("phone")}`,
      `Email address: ${formData.get("email") || "Not provided"}`,
      `Project location: ${formData.get("location")}`,
      `Project type: ${formData.get("projectType")}`,
      `Estimated project size: ${formData.get("size") || "Not provided"}`,
      "",
      "Requested work:",
      formData.get("description"),
      "",
      selectedFile && selectedFile.name
        ? `Please attach this selected file manually: ${selectedFile.name}`
        : "No photo or drawing selected."
    ];
    const subject = `Project request - ${formData.get("name")}`;
    const mailto = `mailto:smartconstructionhub@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;

    const status = document.querySelector("#form-status");
    status.textContent = "Opening an email draft. Review and send it in your email app; attach any selected file manually.";
    window.location.href = mailto;
  });
}

const contractAccessForm = document.querySelector("#contract-access-form");
const contractForm = document.querySelector("#contract-form");

if (contractAccessForm && contractForm) {
  const contractAccessCode = "sch-c";
  const accessCodeInput = contractAccessForm.elements.namedItem("accessCode");
  const accessStatus = document.querySelector("#contract-access-status");

  contractAccessForm.addEventListener("submit", event => {
    event.preventDefault();

    if (accessCodeInput.value.trim().toLowerCase() !== contractAccessCode) {
      accessStatus.textContent = "That code is not correct. Contact Smart Construction Hub for the correct code.";
      accessStatus.dataset.error = "true";
      return;
    }

    accessStatus.textContent = "";
    accessStatus.dataset.error = "false";
    contractAccessForm.hidden = true;
    contractForm.hidden = false;
    contractForm.elements.namedItem("contractNo").focus();
  });
}

if (contractForm) {
  const contractStatus = document.querySelector("#contract-status");
  const contractPrice = contractForm.elements.namedItem("contractPrice");
  const deposit = contractForm.elements.namedItem("deposit");
  const balance = document.querySelector("#contract-balance");
  const startDate = contractForm.elements.namedItem("startDate");
  const completionDate = contractForm.elements.namedItem("completionDate");
  const contractSubmitButton = contractForm.querySelector('button[type="submit"]');
  const whatsappNumber = "231888827060";
  const formatMoney = amount => new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(amount);

  function setContractStatus(message, isError = false) {
    contractStatus.textContent = message;
    contractStatus.dataset.error = String(isError);
  }

  function updateContractAmounts() {
    const total = Number(contractPrice.value);
    const initialPayment = Number(deposit.value);
    const hasAmounts = contractPrice.value !== "" && deposit.value !== "";

    deposit.setCustomValidity(
      hasAmounts && initialPayment > total
        ? "The deposit cannot be greater than the agreed contract price."
        : ""
    );
    balance.textContent = hasAmounts && initialPayment <= total
      ? formatMoney(total - initialPayment)
      : "Enter a valid price and deposit";
  }

  function validateContractDates() {
    completionDate.setCustomValidity(
      startDate.value && completionDate.value && completionDate.value < startDate.value
        ? "The estimated completion date must be on or after the start date."
        : ""
    );
  }

  function getContractData() {
    const formData = new FormData(contractForm);
    return {
      contractNo: formData.get("contractNo"),
      contractDate: formData.get("contractDate"),
      clientName: formData.get("clientName"),
      clientPhone: formData.get("clientPhone"),
      clientEmail: formData.get("clientEmail"),
      clientId: formData.get("clientId"),
      siteAddress: formData.get("siteAddress"),
      projectName: formData.get("projectName"),
      projectType: formData.get("projectType"),
      workSummary: formData.get("workSummary"),
      scope: formData.get("scope"),
      startDate: formData.get("startDate"),
      completionDate: formData.get("completionDate"),
      contractPrice: Number(formData.get("contractPrice")),
      deposit: Number(formData.get("deposit")),
      balance: Number(formData.get("contractPrice")) - Number(formData.get("deposit")),
      amountInWords: formData.get("amountInWords"),
      paymentMethod: formData.get("paymentMethod"),
      paymentOther: formData.get("paymentOther"),
      paymentGraceDays: formData.get("paymentGraceDays"),
      installmentAmount: Number(formData.get("installmentAmount")),
      installmentIntervalDays: Number(formData.get("installmentIntervalDays")),
      attachments: formData.getAll("attachments"),
      otherAttachment: formData.get("otherAttachment"),
      companyRepresentative: formData.get("companyRepresentative")
    };
  }

  function formatDate(value) {
    return new Intl.DateTimeFormat("en", {
      year: "numeric",
      month: "long",
      day: "numeric"
    }).format(new Date(`${value}T00:00:00`));
  }

  function getContractFilename(clientName) {
    const clientSlug = clientName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    return `smart-construction-hub-contract-${clientSlug || "client"}.pdf`;
  }

  function downloadFile(file) {
    const fileUrl = URL.createObjectURL(file);
    const downloadLink = document.createElement("a");
    downloadLink.href = fileUrl;
    downloadLink.download = file.name;
    document.body.append(downloadLink);
    downloadLink.click();
    downloadLink.remove();
    window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
  }

  function wrapPdfText(text, font, size, width, label) {
    const words = String(text).trim().split(/\s+/).filter(Boolean);
    const lines = [];
    let line = "";

    for (const word of words) {
      if (font.widthOfTextAtSize(word, size) > width) {
        throw new Error(`${label} contains a word that is too long for the contract PDF.`);
      }
      const candidate = line ? `${line} ${word}` : word;
      if (line && font.widthOfTextAtSize(candidate, size) > width) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function drawTextBlock(page, text, x, y, width, height, font, color, label, startingSize = 8.5) {
    let size = startingSize;
    let lines = [];
    let lineHeight = size * 1.25;

    while (size >= 5.5) {
      lines = wrapPdfText(text, font, size, width, label);
      lineHeight = size * 1.25;
      if (lines.length * lineHeight <= height + 1) break;
      size -= 0.25;
    }
    if (lines.length * lineHeight > height + 1) {
      throw new Error(`${label} is too long to fit in the contract PDF. Shorten it and try again.`);
    }

    lines.forEach((line, index) => {
      page.drawText(line, {
        x,
        y: y + height - size - index * lineHeight,
        size,
        font,
        color
      });
    });
  }

  function drawContractBadge(page, number, centerX, centerY, boldFont, colors) {
    const size = 14;
    const textSize = 6.5;
    const text = String(number);
    page.drawCircle({ x: centerX, y: centerY, size: size / 2, color: colors.navy });
    page.drawText(text, {
      x: centerX - boldFont.widthOfTextAtSize(text, textSize) / 2,
      y: centerY - textSize / 2 + 1,
      size: textSize,
      font: boldFont,
      color: colors.white
    });
  }

  function drawContractHeader(page, pageNumber, logo, regularFont, boldFont, colors) {
    page.drawRectangle({ x: 0, y: 0, width: 612, height: 792, color: colors.white });
    page.drawRectangle({ x: 0, y: 730, width: 612, height: 62, color: colors.navy });
    page.drawRectangle({ x: 0, y: 724, width: 612, height: 6, color: colors.orange });
    page.drawImage(logo, { x: 46, y: 738, width: 46, height: 46 });
    page.drawText("SMART CONSTRUCTION HUB", {
      x: 103,
      y: 769,
      size: 14,
      font: boldFont,
      color: colors.white
    });
    page.drawText("BUILDING YOUR HOME UP TO STANDARD", {
      x: 104,
      y: 756,
      size: 7,
      font: boldFont,
      color: colors.pale
    });
    page.drawText("Tissue Factory, Bernard Farm, Paynesville City, Monrovia, Liberia", {
      x: 104,
      y: 744,
      size: 7,
      font: regularFont,
      color: colors.white
    });
    page.drawText("WhatsApp: +231 888 827 060  |  smartconstructionhub@gmail.com", {
      x: 104,
      y: 733,
      size: 7,
      font: regularFont,
      color: colors.white
    });
    page.drawLine({
      start: { x: 48, y: 47 },
      end: { x: 564, y: 47 },
      thickness: 0.7,
      color: colors.line
    });
    page.drawText("Review all terms and sign the printed contract before work begins.", {
      x: 48,
      y: 30,
      size: 7,
      font: regularFont,
      color: colors.muted
    });
    page.drawText(`Page ${pageNumber} of 3`, {
      x: 514,
      y: 30,
      size: 7,
      font: regularFont,
      color: colors.muted
    });
  }

  function drawContractTitle(page, title, subtitle, regularFont, boldFont, colors) {
    page.drawText(title, {
      x: 48,
      y: 697,
      size: 16,
      font: boldFont,
      color: colors.navy
    });
    if (subtitle) {
      page.drawText(subtitle, {
        x: 48,
        y: 680,
        size: 8,
        font: regularFont,
        color: colors.muted
      });
    }
  }

  function drawContractSection(page, title, y, boldFont, colors) {
    page.drawRectangle({ x: 48, y, width: 516, height: 18, color: colors.lightBlue });
    page.drawText(title, {
      x: 57,
      y: y + 5,
      size: 8,
      font: boldFont,
      color: colors.navy
    });
  }

  function drawContractField(page, field, regularFont, boldFont, colors) {
    const { number, label, value, x, y, width, height } = field;
    page.drawRectangle({
      x,
      y,
      width,
      height,
      color: colors.white,
      borderColor: colors.line,
      borderWidth: 0.8
    });
    drawContractBadge(page, number, x + 15, y + height - 14, boldFont, colors);
    page.drawText(label, {
      x: x + 27,
      y: y + height - 16,
      size: 7.2,
      font: boldFont,
      color: colors.navy
    });
    drawTextBlock(
      page,
      value || "Not provided",
      x + 10,
      y + 4,
      width - 20,
      height - 24,
      regularFont,
      colors.ink,
      label
    );
  }

  function drawContractAmount(page, number, label, value, x, y, width, boldFont, colors) {
    page.drawRectangle({
      x,
      y,
      width,
      height: 45,
      color: colors.lightBlue,
      borderColor: colors.line,
      borderWidth: 0.8
    });
    drawContractBadge(page, number, x + 15, y + 32, boldFont, colors);
    page.drawText(label, {
      x: x + 27,
      y: y + 29,
      size: 7.2,
      font: boldFont,
      color: colors.navy
    });
    page.drawText(value, {
      x: x + 12,
      y: y + 10,
      size: 10.5,
      font: boldFont,
      color: colors.ink
    });
  }

  function drawContractAttachment(page, number, label, checked, x, y, regularFont, boldFont, colors) {
    page.drawRectangle({
      x,
      y,
      width: 250,
      height: 34,
      color: colors.white,
      borderColor: colors.line,
      borderWidth: 0.8
    });
    drawContractBadge(page, number, x + 15, y + 17, boldFont, colors);
    page.drawRectangle({
      x: x + 31,
      y: y + 11,
      width: 12,
      height: 12,
      borderColor: colors.navy,
      borderWidth: 0.8
    });
    if (checked) {
      page.drawText("X", {
        x: x + 33,
        y: y + 13,
        size: 8,
        font: boldFont,
        color: colors.navy
      });
    }
    drawTextBlock(page, label, x + 50, y + 7, 190, 20, regularFont, colors.ink, "Attachment", 8);
  }

  function drawPrintedSignatureField(page, number, label, value, x, y, width, regularFont, boldFont, colors) {
    drawContractBadge(page, number, x + 8, y + 6, boldFont, colors);
    page.drawText(label, {
      x: x + 21,
      y: y + 3,
      size: 7,
      font: boldFont,
      color: colors.navy
    });
    drawTextBlock(page, value || "Not provided", x + 95, y, width - 102, 14, regularFont, colors.ink, label, 7.5);
  }

  function drawSignatureArea(page, number, label, x, y, width, boldFont, colors) {
    drawContractBadge(page, number, x + 10, y + 27, boldFont, colors);
    page.drawText(label, {
      x: x + 23,
      y: y + 24,
      size: 7,
      font: boldFont,
      color: colors.navy
    });
    page.drawLine({
      start: { x: x + 10, y: y + 8 },
      end: { x: x + width - 10, y: y + 8 },
      thickness: 0.7,
      color: colors.muted
    });
  }

  async function createContractPdf(data) {
    if (!window.PDFLib) {
      throw new Error("The PDF generation library did not load. Refresh the page and try again.");
    }
    const logoImage = document.querySelector(".brand-logo");
    if (!logoImage || !logoImage.complete || !logoImage.naturalWidth) {
      throw new Error("The company logo has not loaded. Refresh the page and try again.");
    }
    const logoCanvas = document.createElement("canvas");
    logoCanvas.width = logoImage.naturalWidth;
    logoCanvas.height = logoImage.naturalHeight;
    const logoContext = logoCanvas.getContext("2d");
    if (!logoContext) {
      throw new Error("The company logo could not be prepared for the contract PDF.");
    }
    logoContext.drawImage(logoImage, 0, 0);
    const logoBase64 = logoCanvas.toDataURL("image/png").split(",")[1];
    const logoBytes = Uint8Array.from(atob(logoBase64), character => character.charCodeAt(0));

    const pdf = await PDFLib.PDFDocument.create();
    pdf.setTitle(`Construction Contract - ${data.clientName}`);
    pdf.setAuthor("Smart Construction Hub");
    pdf.setSubject("Construction contract");
    const logo = await pdf.embedPng(logoBytes);
    const regularFont = await pdf.embedFont(PDFLib.StandardFonts.Helvetica);
    const boldFont = await pdf.embedFont(PDFLib.StandardFonts.HelveticaBold);
    const colors = {
      navy: PDFLib.rgb(0.06, 0.23, 0.36),
      orange: PDFLib.rgb(0.78, 0.35, 0.09),
      pale: PDFLib.rgb(0.78, 0.88, 0.94),
      lightBlue: PDFLib.rgb(0.93, 0.96, 0.98),
      ink: PDFLib.rgb(0.1, 0.13, 0.16),
      muted: PDFLib.rgb(0.38, 0.44, 0.48),
      line: PDFLib.rgb(0.78, 0.83, 0.87),
      white: PDFLib.rgb(1, 1, 1)
    };
    const pages = [1, 2, 3].map(pageNumber => {
      const page = pdf.addPage([612, 792]);
      drawContractHeader(page, pageNumber, logo, regularFont, boldFont, colors);
      return page;
    });
    const [page1, page2, page3] = pages;
    const amount = value => new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2
    }).format(value);
    const depositPercent = (data.deposit / data.contractPrice * 100).toFixed(2);
    const balancePercent = (data.balance / data.contractPrice * 100).toFixed(2);

    drawContractTitle(
      page1,
      "CONSTRUCTION CONTRACT AGREEMENT",
      "This agreement is between Smart Construction Hub (the Contractor) and the client identified below.",
      regularFont,
      boldFont,
      colors
    );
    drawContractField(page1, {
      number: 1,
      label: "Contract number",
      value: data.contractNo || "To be assigned by the company",
      x: 48,
      y: 638,
      width: 250,
      height: 34
    }, regularFont, boldFont, colors);
    drawContractField(page1, {
      number: 2,
      label: "Contract date",
      value: formatDate(data.contractDate),
      x: 314,
      y: 638,
      width: 250,
      height: 34
    }, regularFont, boldFont, colors);

    drawContractSection(page1, "1. CLIENT INFORMATION", 609, boldFont, colors);
    [
      [3, "Client full name", data.clientName, 48, 563, 250],
      [4, "Phone / WhatsApp", data.clientPhone, 314, 563, 250],
      [5, "Email address", data.clientEmail || "Not provided", 48, 523, 250],
      [6, "Identification", data.clientId || "Not provided", 314, 523, 250],
      [7, "Project / site address", data.siteAddress, 48, 471, 516]
    ].forEach(([number, label, value, x, y, width]) => {
      const height = number === 7 ? 44 : 36;
      drawContractField(page1, { number, label, value, x, y, width, height }, regularFont, boldFont, colors);
    });

    drawContractSection(page1, "2. PROJECT INFORMATION", 443, boldFont, colors);
    [
      [8, "Project name", data.projectName, 48, 397, 250],
      [9, "Type of project", data.projectType, 314, 397, 250],
      [10, "Scope summary", data.workSummary, 48, 357, 516],
      [12, "Start date", formatDate(data.startDate), 48, 317, 250],
      [13, "Estimated completion date", formatDate(data.completionDate), 314, 317, 250],
      [11, "Detailed scope of work", data.scope, 48, 183, 516]
    ].forEach(([number, label, value, x, y, width]) => {
      const height = number === 11 ? 118 : 36;
      drawContractField(page1, { number, label, value, x, y, width, height }, regularFont, boldFont, colors);
    });

    drawContractTitle(
      page2,
      "PRICE, PAYMENT & CONTRACT TERMS",
      "Amounts are shown in United States dollars (US$).",
      regularFont,
      boldFont,
      colors
    );
    drawContractSection(page2, "3. CONTRACT PRICE AND PAYMENT", 653, boldFont, colors);
    drawContractAmount(page2, 14, "Agreed contract price", amount(data.contractPrice), 48, 594, 160, boldFont, colors);
    drawContractAmount(page2, 15, "Deposit / initial payment", `${amount(data.deposit)} / ${depositPercent}%`, 226, 594, 160, boldFont, colors);
    drawContractAmount(page2, 16, "Balance due", `${amount(data.balance)} / ${balancePercent}%`, 404, 594, 160, boldFont, colors);
    [
      [17, "Total amount in words", data.amountInWords, 48, 543, 516, 42],
      [18, "Payment method", data.paymentMethod, 48, 495, 250, 40],
      [19, "Other payment method", data.paymentOther || "Not applicable", 314, 495, 250, 40],
      [20, "Late-payment grace period", `${data.paymentGraceDays} days`, 48, 447, 250, 40],
      [
        21,
        "Agreed installment / milestone schedule",
        data.paymentSchedule || "US$500 every 14 days after the deposit until the remaining balance is paid (company default schedule).",
        48,
        346,
        516,
        86
      ]
    ].forEach(([number, label, value, x, y, width, height = 40]) => {
      drawContractField(page2, { number, label, value, x, y, width, height }, regularFont, boldFont, colors);
    });

    drawContractSection(page2, "4. SCOPE, SCHEDULE AND PAYMENT CONDITIONS", 318, boldFont, colors);
    const terms = [
      "The agreed work is limited to the scope above and any attachments selected on page 3. Additional work must be approved as a change order and its price agreed separately before it begins.",
      "The estimated completion date may be adjusted for weather, material-supply delays, or approved change orders.",
      `The client will pay the deposit and remaining balance using the method and schedule above. A grace period of ${data.paymentGraceDays} days applies to late payments. Both parties should review all amounts and terms before signing.`
    ];
    let termY = 250;
    for (const [index, term] of terms.entries()) {
      drawTextBlock(page2, `${index + 1}. ${term}`, 58, termY, 494, 52, regularFont, colors.ink, "Contract condition", 8.5);
      termY -= 57;
    }

    drawContractTitle(
      page3,
      "ATTACHMENTS & SIGNATURES",
      "Check the documents included with this agreement. Signatures are completed after review.",
      regularFont,
      boldFont,
      colors
    );
    drawContractSection(page3, "5. ATTACHMENTS / PROJECT DOCUMENTS", 652, boldFont, colors);
    const attachmentRows = [
      [22, "Quotation / Estimate", data.attachments.includes("Quotation / Estimate")],
      [23, "Drawings / Plans", data.attachments.includes("Drawings / Plans")],
      [24, "Bill of Quantities / Material Schedule", data.attachments.includes("Bill of Quantities / Material Schedule")],
      [25, "Payment Schedule", data.attachments.includes("Payment Schedule")],
      [26, "Change Order(s)", data.attachments.includes("Change Order(s)")],
      [27, `Other: ${data.otherAttachment || "None listed"}`, Boolean(data.otherAttachment)]
    ];
    attachmentRows.forEach(([number, label, checked], index) => {
      const columnX = index % 2 === 0 ? 48 : 314;
      const rowY = 605 - Math.floor(index / 2) * 42;
      drawContractAttachment(page3, number, label, checked, columnX, rowY, regularFont, boldFont, colors);
    });
    drawContractSection(page3, "6. SIGNATURES (COMPLETE AFTER REVIEW)", 430, boldFont, colors);
    page3.drawText("The company representative’s signature is included. The client should review and sign the contract.", {
      x: 48,
      y: 414,
      size: 7.5,
      font: regularFont,
      color: colors.muted
    });
    page3.drawRectangle({
      x: 48,
      y: 112,
      width: 250,
      height: 286,
      color: colors.white,
      borderColor: colors.line,
      borderWidth: 0.8
    });
    page3.drawRectangle({
      x: 314,
      y: 112,
      width: 250,
      height: 286,
      color: colors.white,
      borderColor: colors.line,
      borderWidth: 0.8
    });
    page3.drawText("CLIENT", {
      x: 60,
      y: 380,
      size: 8,
      font: boldFont,
      color: colors.navy
    });
    drawPrintedSignatureField(page3, 3, "Client name", data.clientName, 60, 350, 226, regularFont, boldFont, colors);
    drawPrintedSignatureField(page3, 4, "Phone / WhatsApp", data.clientPhone, 60, 326, 226, regularFont, boldFont, colors);
    drawSignatureArea(page3, 29, "Client signature", 60, 257, 226, boldFont, colors);
    drawSignatureArea(page3, 30, "Client signing date", 60, 213, 226, boldFont, colors);
    page3.drawText("SMART CONSTRUCTION HUB", {
      x: 326,
      y: 380,
      size: 8,
      font: boldFont,
      color: colors.navy
    });
    page3.drawText("Authorized company representative", {
      x: 326,
      y: 353,
      size: 7,
      font: regularFont,
      color: colors.ink
    });
    drawSignatureArea(page3, 31, "Company representative signature", 326, 300, 226, boldFont, colors);
    drawSignatureArea(page3, 32, "Company signing date", 326, 244, 226, boldFont, colors);

    const pdfBytes = await pdf.save();
    return new File([pdfBytes], getContractFilename(data.clientName), {
      type: "application/pdf"
    });
  }

  function contractMessage(data) {
    const contractReference = data.contractNo
      ? `Contract No. ${data.contractNo}`
      : "Contract number to be assigned";
    return `Hello Smart Construction Hub, I am sharing my completed construction contract for review. Client: ${data.clientName}. Project: ${data.projectName}. ${contractReference}. Please review the attached PDF and advise on next steps.`;
  }

  contractPrice.addEventListener("input", updateContractAmounts);
  deposit.addEventListener("input", updateContractAmounts);
  startDate.addEventListener("change", validateContractDates);
  completionDate.addEventListener("change", validateContractDates);

  contractForm.elements.namedItem("contractDate").value = new Date().toISOString().slice(0, 10);
  updateContractAmounts();
  window.drawContractTermPreview(getContractData());

  const updateContractPreview = () => window.drawContractTermPreview(getContractData());
  contractForm.addEventListener("input", updateContractPreview);
  contractForm.addEventListener("change", updateContractPreview);

  contractForm.addEventListener("submit", async event => {
    event.preventDefault();
    validateContractDates();
    if (!contractForm.reportValidity()) return;

    let whatsappTab = null;
    contractSubmitButton.disabled = true;

    try {
      const data = getContractData();
      const message = contractMessage(data);
      const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
      const sampleFile = new File([""], "contract-copy.pdf", { type: "application/pdf" });
      const canShareFile = typeof navigator.share === "function"
        && typeof navigator.canShare === "function"
        && navigator.canShare({ files: [sampleFile] });

      if (!canShareFile) {
        whatsappTab = window.open(whatsappUrl, "_blank");
        if (whatsappTab) whatsappTab.opener = null;
      }

      setContractStatus(canShareFile
        ? "Preparing your contract PDF. A copy will download before the share sheet opens."
        : whatsappTab
          ? "Preparing your contract PDF and opening WhatsApp..."
          : "Preparing your contract PDF. Your browser blocked WhatsApp; you can attach the downloaded copy manually.");

      const file = await window.createSourceContractPdf(data);
      downloadFile(file);

      if (canShareFile) {
        setContractStatus("A copy was downloaded. In the share sheet, choose WhatsApp and send it to Smart Construction Hub (+231 888 827 060).");
        try {
          await navigator.share({
            files: [file],
            title: "Smart Construction Hub contract",
            text: message
          });
          setContractStatus("The share sheet closed. Check WhatsApp to confirm it was sent. The client still needs to sign the contract.");
        } catch (error) {
          if (error.name === "AbortError") {
            setContractStatus("Sharing was cancelled. A copy was downloaded, but it has not been sent.");
          } else {
            setContractStatus(`Your contract copy was downloaded, but sharing failed: ${error.message}. Send it to the company on WhatsApp manually.`, true);
          }
        }
        return;
      }

      setContractStatus(whatsappTab
        ? "Your contract copy was downloaded. WhatsApp is open with a message draft; attach the PDF and press Send."
        : "Your contract copy was downloaded, but the browser blocked WhatsApp. Open the company chat, attach the PDF, and press Send.");
    } catch (error) {
      setContractStatus(
        whatsappTab
          ? `WhatsApp is open, but the contract PDF could not be created: ${error.message}`
          : `Unable to create the contract PDF: ${error.message}`,
        true
      );
    } finally {
      contractSubmitButton.disabled = false;
    }
  });
}
