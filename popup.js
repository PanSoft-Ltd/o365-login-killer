document.getElementById("nuke").addEventListener("click", () => {
  const btn = document.getElementById("nuke");
  const status = document.getElementById("status");

  btn.disabled = true;
  btn.textContent = "Clearing\u2026";
  status.textContent = "";
  status.className = "";

  chrome.runtime.sendMessage({ action: "nuke" }, (res) => {
    if (chrome.runtime.lastError) {
      status.textContent = "Error: " + chrome.runtime.lastError.message;
      status.className = "error";
      btn.disabled = false;
      btn.textContent = "Nuke O365 Login & Reload";
      return;
    }

    if (res.errors && res.errors.length) {
      status.textContent = "Done with warnings: " + res.errors.join("; ");
      status.className = "error";
    } else {
      status.textContent =
        "Cleared " + res.cookies + " cookies + all storage. Redirecting\u2026";
    }

    btn.disabled = false;
    btn.textContent = "Nuke O365 Login & Reload";
  });
});
