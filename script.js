const body = document.querySelector("body");
const darkLight = document.querySelector("#darkLight");
const sidebar = document.querySelector(".sidebar");
const submenuItems = document.querySelectorAll(".submenu_item");
const sidebarOpen = document.querySelector("#sidebarOpen");
const sidebarClose = document.querySelector(".collapse_sidebar");
const sidebarExpand = document.querySelector(".expand_sidebar");
sidebarOpen.addEventListener("click", () => sidebar.classList.toggle("close"));

sidebarClose.addEventListener("click", () => {
  sidebar.classList.add("close", "hoverable");
});
sidebarExpand.addEventListener("click", () => {
  sidebar.classList.remove("close", "hoverable");
});

sidebar.addEventListener("mouseenter", () => {
  if (sidebar.classList.contains("hoverable")) {
    sidebar.classList.remove("close");
  }
});
sidebar.addEventListener("mouseleave", () => {
  if (sidebar.classList.contains("hoverable")) {
    sidebar.classList.add("close");
  }
});

darkLight.addEventListener("click", () => {
  body.classList.toggle("dark");
  if (body.classList.contains("dark")) {
    document.setI;
    darkLight.classList.replace("bx-sun", "bx-moon");
  } else {
    darkLight.classList.replace("bx-moon", "bx-sun");
  }
});

submenuItems.forEach((item, index) => {
  item.addEventListener("click", () => {
    item.classList.toggle("show_submenu");
    submenuItems.forEach((item2, index2) => {
      if (index !== index2) {
        item2.classList.remove("show_submenu");
      }
    });
  });
});

if (window.innerWidth < 768) {
  sidebar.classList.add("close");
} else {
  sidebar.classList.remove("close");
}


// SELECT ELEMENTS
const BtnImportPoten_HHs = document.getElementById('BtnImportPoten_HHs');
const csvImportPoten_HHs = document.getElementById('csvImportPoten_HHs');
const progressWrapper = document.getElementById('uploadProgress').parentElement;
const progressBar = document.getElementById('uploadProgress');
const consoleBox = document.getElementById('uploadConsole');
const processingMsg = document.createElement('div');

processingMsg.textContent = "Processing rows on server...";
processingMsg.style.display = "none";
processingMsg.style.color = "#f1c40f";
processingMsg.style.marginTop = "10px";
consoleBox.parentElement.insertBefore(processingMsg, consoleBox.nextSibling);

// TRIGGER FILE INPUT
BtnImportPoten_HHs.onclick = () => csvImportPoten_HHs.click();

// LOG TO CONSOLE FUNCTION
function logToConsole(message, color = "#000") {
    consoleBox.style.display = 'block';
    consoleBox.innerHTML += `<span style="color:${color}">${message}</span><br>`;
    consoleBox.scrollTop = consoleBox.scrollHeight;
}

// HANDLE FILE CHANGE
csvImportPoten_HHs.onchange = () => {
    const file = csvImportPoten_HHs.files[0];
    if (!file) return;

    // Show progress
    progressWrapper.style.display = 'block';
    progressBar.style.width = '0%';
    progressBar.style.background = "#2c3e50";
    consoleBox.innerHTML = '';
    logToConsole(`Selected file: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`);

    const formData = new FormData();
    formData.append("csv", file);
    formData.append("type", "households");

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "upload.php", true);

    xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
            const percent = Math.round((e.loaded / e.total) * 100);
            progressBar.style.width = percent + "%";
            if (percent === 100) {
                processingMsg.style.display = "block";
                progressBar.style.background = "#f1c40f";
            }
        }
    };

    xhr.onload = () => {
        processingMsg.style.display = "none";
        progressBar.style.background = "#2ecc71"; 
        try {
            const data = JSON.parse(xhr.responseText);
            if (data.success) {
                logToConsole(`<b>SUCCESS!</b>`, "#28a745");
                logToConsole(`Total Rows: ${data.total_processed}`);
                logToConsole(`Skipped (empty HHID): ${data.skipped}`);
            } else {
                logToConsole(`Error: ${data.message}`, "#ff4d4d");
            }
        } catch (e) {
            logToConsole(`Fatal Error Parsing Response: ${xhr.responseText}`, "#ff4d4d");
        }
        csvImportPoten_HHs.value = ""; 
        progressBar.style.width = '0%';
    };

    xhr.onerror = () => {
        processingMsg.style.display = "none";
        logToConsole("Network error occurred during upload.", "#ff4d4d");
        progressBar.style.background = "#ff4d4d";
    };

    xhr.send(formData);
};