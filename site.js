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
