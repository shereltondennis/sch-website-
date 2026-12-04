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

const contractForm = document.querySelector("#contract-form");

if (contractForm) {
  const contractStatus = document.querySelector("#contract-status");
  const contractPrice = contractForm.elements.namedItem("contractPrice");
  const deposit = contractForm.elements.namedItem("deposit");
  const balance = document.querySelector("#contract-balance");
  const startDate = contractForm.elements.namedItem("startDate");
  const completionDate = contractForm.elements.namedItem("completionDate");
  const shareButton = document.querySelector("#contract-whatsapp");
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
      paymentSchedule: formData.get("paymentSchedule"),
      attachments: formData.getAll("attachments"),
      otherAttachment: formData.get("otherAttachment"),
      witnessName: formData.get("witnessName")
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

  function drawField(page, text, x, y, width, height, font, color, label) {
    if (!text) return;

    const white = PDFLib.rgb(1, 1, 1);
    page.drawRectangle({ x, y, width, height, color: white });

    let size = 8;
    while (size >= 5 && font.widthOfTextAtSize(text, size) > width - 5) {
      size -= 0.25;
    }
    if (font.widthOfTextAtSize(text, size) > width - 5) {
      throw new Error(`${label} is too long to fit in the contract PDF. Shorten it and try again.`);
    }

    page.drawText(text, {
      x: x + 2,
      y: y + (height - size) / 2 + 1,
      size,
      font,
      color
    });
  }

  function wrapPdfText(text, font, size, width) {
    const words = text.trim().split(/\s+/);
    const lines = [];
    let line = "";

    for (const word of words) {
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

  function drawParagraph(page, text, x, y, width, height, font, color, label, cover = true) {
    if (!text) return;

    let size = 8;
    let lines = [];
    while (size >= 5) {
      lines = wrapPdfText(text, font, size, width - 5);
      if (lines.length * size * 1.2 <= height - 4) break;
      size -= 0.25;
    }
    if (lines.length * size * 1.2 > height - 4) {
      throw new Error(`${label} is too long for the contract PDF. Shorten it and try again.`);
    }

    if (cover) {
      page.drawRectangle({
        x,
        y,
        width,
        height,
        color: PDFLib.rgb(1, 1, 1)
      });
    }
    page.drawText(lines.join("\n"), {
      x: x + 2,
      y: y + height - size - 2,
      size,
      lineHeight: size * 1.2,
      font,
      color
    });
  }

  function drawContractOnPdf(pdf, data, regularFont, boldFont) {
    const ink = PDFLib.rgb(0.08, 0.1, 0.12);
    const navy = PDFLib.rgb(0.08, 0.28, 0.43);
    const pages = pdf.getPages();
    const page1 = pages[0];
    const page2 = pages[1];
    const page5 = pages[4];
    const amount = value => new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
    const depositPercent = (data.deposit / data.contractPrice * 100).toFixed(2);
    const balancePercent = (data.balance / data.contractPrice * 100).toFixed(2);

    drawField(page1, data.contractNo, 228, 566, 98, 13, regularFont, ink, "Contract number");
    drawField(page1, formatDate(data.contractDate), 359, 566, 99, 13, regularFont, ink, "Contract date");

    [
      [data.clientName, 393, "Client name"],
      [data.clientPhone, 375, "Client phone"],
      [data.clientEmail, 357, "Client email"],
      [data.siteAddress, 338, "Project address"],
      [data.clientId, 320, "Client identification"]
    ].forEach(([text, y, label]) => {
      drawField(page1, text, 311, y, 229, 15, regularFont, ink, label);
    });

    [
      [data.projectName, 282, "Project name"],
      [data.projectType, 264, "Project type"],
      [data.workSummary, 246, "Scope summary"],
      [formatDate(data.startDate), 227, "Start date"],
      [formatDate(data.completionDate), 209, "Estimated completion date"]
    ].forEach(([text, y, label]) => {
      drawField(page1, text, 311, y, 229, 15, regularFont, ink, label);
    });

    drawParagraph(page1, data.scope, 50, 82, 512, 42, regularFont, navy, "Detailed scope of work");

    drawField(page2, `US$ ${amount(data.contractPrice)}`, 305, 703, 228, 14, regularFont, ink, "Agreed contract price");
    drawField(page2, `US$ ${amount(data.deposit)}`, 305, 685, 228, 14, regularFont, ink, "Deposit");
    drawField(page2, `US$ ${amount(data.balance)}`, 305, 667, 228, 14, regularFont, ink, "Balance due");

    const paymentCheckboxes = {
      Cash: 312,
      Bank: 353,
      "Mobile Money": 389,
      Other: 462
    };
    const paymentX = paymentCheckboxes[data.paymentMethod];
    if (paymentX !== undefined) {
      page2.drawText("X", { x: paymentX, y: 651, size: 6, font: boldFont, color: ink });
    }
    if (data.paymentMethod === "Other") {
      drawField(page2, data.paymentOther, 484, 649, 48, 12, regularFont, ink, "Other payment method");
    }

    drawField(page2, `$ ${amount(data.contractPrice)}`, 164, 616, 70, 11, regularFont, ink, "Contract price amount");
    drawField(page2, data.amountInWords, 262, 616, 226, 11, regularFont, ink, "Contract price in words");
    drawField(page2, data.paymentGraceDays, 326, 606, 43, 10, regularFont, ink, "Late-payment grace period");

    drawField(
      page2,
      `After the first deposit, the remaining balance (${balancePercent}%) of US$ ${amount(data.balance)} shall be paid as agreed below.`,
      50,
      562,
      512,
      14,
      regularFont,
      ink,
      "Balance payment term"
    );
    if (data.paymentSchedule) {
      drawParagraph(page2, `Installment schedule: ${data.paymentSchedule}`, 50, 531, 512, 31, regularFont, ink, "Installment schedule");
    }

    drawField(page2, `${depositPercent}%`, 218, 483, 120, 15, regularFont, ink, "Deposit percentage");
    drawField(page2, `$ ${amount(data.deposit)}`, 340, 483, 172, 15, regularFont, ink, "Deposit amount");
    drawField(page2, `${balancePercent}%`, 218, 464, 120, 15, regularFont, ink, "Balance percentage");
    drawField(page2, `$ ${amount(data.balance)}`, 340, 464, 172, 15, regularFont, ink, "Balance amount");

    const attachmentRows = [
      ["Quotation / Estimate", 550],
      ["Drawings / Plans", 529],
      ["Bill of Quantities / Material Schedule", 508],
      ["Payment Schedule", 487],
      ["Change Order(s)", 466]
    ];
    for (const [label, y] of attachmentRows) {
      if (data.attachments.includes(label)) {
        page5.drawText("X", { x: 52, y, size: 7, font: boldFont, color: ink });
      }
    }
    if (data.otherAttachment) {
      page5.drawText("X", { x: 52, y: 445, size: 7, font: boldFont, color: ink });
      drawField(page5, data.otherAttachment, 82, 443, 426, 11, regularFont, ink, "Other attachment");
    }

    drawField(page5, data.clientName, 310, 338, 228, 13, regularFont, ink, "Client signature name");
    drawField(page5, formatDate(data.contractDate), 310, 300, 228, 13, regularFont, ink, "Client signature date");
    drawField(page5, data.clientPhone, 310, 281, 228, 13, regularFont, ink, "Client signature phone");
    drawField(page5, data.witnessName, 310, 263, 228, 13, regularFont, ink, "Witness name");
  }

  async function createContractCopy(data) {
    if (!window.PDFLib) {
      throw new Error("The PDF editing library did not load. Check your internet connection and try again.");
    }
    const response = await fetch("documents/construction-contract-sheet.pdf");
    if (!response.ok) {
      throw new Error("The original company contract PDF could not be loaded.");
    }

    const pdf = await PDFLib.PDFDocument.load(await response.arrayBuffer());
    if (pdf.getPageCount() !== 5) {
      throw new Error("The company contract PDF has changed; the fillable field layout needs to be updated.");
    }
    const regularFont = await pdf.embedFont(PDFLib.StandardFonts.Helvetica);
    const boldFont = await pdf.embedFont(PDFLib.StandardFonts.HelveticaBold);
    drawContractOnPdf(pdf, data, regularFont, boldFont);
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

  contractForm.addEventListener("submit", async event => {
    event.preventDefault();
    validateContractDates();
    if (!contractForm.reportValidity()) return;

    setContractStatus("Filling in your contract PDF...");
    try {
      const file = await createContractCopy(getContractData());
      downloadFile(file);
      setContractStatus("Your filled contract PDF has been downloaded. It is unsigned; review and sign it with the company.");
    } catch (error) {
      setContractStatus(`Unable to create the filled contract PDF: ${error.message}`, true);
    }
  });

  shareButton.addEventListener("click", async () => {
    validateContractDates();
    if (!contractForm.reportValidity()) return;

    const data = getContractData();
    const message = contractMessage(data);
    const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
    const sampleFile = new File([""], "contract-copy.pdf", { type: "application/pdf" });
    const canShareFile = navigator.share
      && navigator.canShare
      && navigator.canShare({ files: [sampleFile] });

    if (canShareFile) {
      setContractStatus("Preparing the filled PDF for sharing...");
      try {
        const file = await createContractCopy(data);
        await navigator.share({
          files: [file],
          title: "Smart Construction Hub contract",
          text: message
        });
        setContractStatus("Choose WhatsApp in the share sheet, review the recipient, and press Send. The PDF remains unsigned.");
      } catch (error) {
        if (error.name === "AbortError") {
          setContractStatus("Sharing was cancelled. Your contract has not been sent.");
        } else {
          setContractStatus(`Unable to share the filled PDF: ${error.message}`, true);
        }
      }
      return;
    }

    const whatsappTab = window.open(whatsappUrl, "_blank");
    if (whatsappTab) whatsappTab.opener = null;
    setContractStatus(whatsappTab
      ? "WhatsApp opened with a message draft. Preparing the PDF; attach it and press Send."
      : "Your browser blocked the WhatsApp tab. Preparing the PDF; allow pop-ups, then open the company WhatsApp chat to send it.");
    try {
      const file = await createContractCopy(data);
      downloadFile(file);
      setContractStatus(whatsappTab
        ? "Your filled PDF has been downloaded and WhatsApp is open with a message draft. Attach it and press Send."
        : "Your filled PDF has been downloaded, but the browser blocked WhatsApp. Open the company WhatsApp chat, attach the PDF, and press Send.");
    } catch (error) {
      setContractStatus(
        whatsappTab
          ? `WhatsApp is open, but the PDF could not be created: ${error.message}`
          : `The browser blocked WhatsApp and the PDF could not be created: ${error.message}`,
        true
      );
    }
  });
}
