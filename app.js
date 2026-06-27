(() => {

    /* =========================
       ELEMENTS
    ========================= */
    const loginPg = document.getElementById('loginOverlay');
    const mainApp = document.getElementById('mainApp');
    const toast   = document.getElementById('toast');
    const loginForm = document.getElementById('loginForm');
    const logoutBtn = document.getElementById('logoutBtn');
    const logoutBtn_alt = document.getElementById('logoutBtn_alt');
    const profileForm = document.getElementById('profileForm');

    /* =========================
       TOAST
    ========================= */
    function showToast(msg, type = 'info') {
        console.log(`Toast [${type}]: ${msg}`);
        if (!toast) return;

        toast.textContent = msg;
        toast.className = `show ${type}`;
        toast.style.display = 'block';

        clearTimeout(window.__toastT);
        window.__toastT = setTimeout(() => {
            toast.className = '';
            toast.style.display = 'none';
        }, 3000);
    }

 /* =========================
   SESSION CHECK
========================= */
let sessionInterval = null;

checkAndRestoreSession();

async function checkAndRestoreSession() {
    try {
        const r = await fetch('api/check_session.php', {
            credentials: 'include',
            mode: 'same-origin'
        });
        
        if (!r.ok) return forceLoginPage();

        const d = await r.json().catch(() => null);

        if (d && d.success && d.user) {
            localStorage.setItem('user', JSON.stringify(d.user));
            restoreSession();
        } else {
            if (d?.message) showToast(d.message, 'error');
            forceLoginPage();
        }
    } catch {
        forceLoginPage();
    }
}


/* =========================
   SESSION CHECKER (FIXED)
========================= */
function startSessionChecker() {
    if (sessionInterval) clearInterval(sessionInterval);

    sessionInterval = setInterval(() => {
        loadUserEntries();
        checkSessionStatus();
        loadDashboardLast7Days();
    }, 8000);
}
async function checkSessionStatus() {
    try {
        const res = await fetch('api/check_session.php', {
            credentials: 'include',
            mode: 'same-origin'
        });

        if (!res.ok) return;

        const result = await res.json();

        if (!result.success) {
            if (localStorage.getItem('user') && result.message) {
                showToast(result.message, 'error');
            }
            logoutCleanup();
        } else {
            localStorage.setItem('user', JSON.stringify(result.user));
        }
    } catch (e) {
        console.error(e);
    }
}


/* =========================
   FORCE LOGIN PAGE
========================= */
function forceLoginPage() {
    if (mainApp) mainApp.classList.add('hidden');
    if (loginPg) loginPg.style.display = 'flex';

    localStorage.clear();
    sessionStorage.clear();

    if (sessionInterval) {
        clearInterval(sessionInterval);
        sessionInterval = null;
    }
}


/* =========================
   RESTORE SESSION
========================= */
function restoreSession() {
    if (loginPg) loginPg.style.display = 'none';
    if (mainApp) mainApp.classList.remove('hidden');

    const user = JSON.parse(localStorage.getItem('user') || '{}');

    const roleMap = {
        "1": "Admin Aide - IV",
        "2": "MRB",
        "3": "Municipal Link",
        "4": "Social Welfare Assistant",
        "5": "Provincial Link",
        "6": "Social Welfare Officer - III",
        "7": "Grievance Officer",
        "8": "Compliance Verification Officer",
        "9": "Beneficiary Data Officer",
        "10": "Division Chief",
        "11": "Monitoring and Evaluation Officer",
        "admin": "Admin"
    };

    document.getElementById('userName').textContent = user.fullname || '';
    document.getElementById('display-role').textContent = roleMap[user.role] || '';

    const manageDrop = document.getElementById('manage_drop');
    const manage = document.getElementById('manage');

    if (manageDrop) manageDrop.style.display = user.role === 'admin' ? '' : 'none';
    if (manage) manage.style.display = user.role === 'admin' ? '' : 'none';

    loadUserToModal();

    setTimeout(() => {
        applyRoleDropdown(user);
    }, 0);
    
    
    startSessionChecker();
}


/* =========================
   ROLE DROPDOWN (FIXED)
========================= */
function applyRoleDropdown(user) {
    const roleSelect = document.getElementById('emp-role');
    if (!roleSelect) return;

    const restrictedValues = ['admin', '10'];

    [...roleSelect.options].forEach(option => {
        option.hidden = false;
        option.disabled = false;
    });

    if (user.role !== 'admin') {
        [...roleSelect.options].forEach(option => {
            if (restrictedValues.includes(option.value)) {
                option.hidden = true;  
                option.disabled = true;
            }
        });
    }

    const firstVisibleIndex = [...roleSelect.options].findIndex(opt => !opt.hidden);
    roleSelect.selectedIndex = firstVisibleIndex >= 0 ? firstVisibleIndex : 0;
}
/* =========================
   LOGIN
========================= */
if (loginForm) {
    loginForm.onsubmit = async e => {
        e.preventDefault();

        const username = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value.trim();

        if (!username || !password) {
            showToast('Fields cannot be empty', 'error');
            return;
        }

        try {
            const r = await fetch('api/login.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password }),
                credentials: 'include'
            });

            const d = await r.json().catch(() => null);

            if (r.ok && d && d.success) {
                localStorage.setItem('user', JSON.stringify(d.user));

                cleanupModals();
                resetUI();
                restoreSession();

                showToast('Welcome back!', 'success');
                document.getElementById('password').value = '';
            } else {
                showToast(d?.message || 'Invalid credentials', 'error');
            }
        } catch {
            showToast('Cannot connect to server', 'error');
        }
    };
}
/* =========================
   LOGOUT
========================= */
document.getElementById('logoutBtn')?.addEventListener('click', doLogout);
document.getElementById('logoutBtn_alt')?.addEventListener('click', doLogout);

async function doLogout(e) {
    e.preventDefault();

    cleanupModals();

    try {
        await fetch('api/logout.php', {
            method: 'GET',
            credentials: 'include'
        });
    } catch (e) {
        console.error(e);
    }

    logoutCleanup();

    showToast('Logged out successfully', 'info');
}

function logoutCleanup() {
    const roleSelect = document.getElementById('emp-role');
    if (roleSelect) {
        [...roleSelect.options].forEach(option => {
            option.hidden = false;
            option.disabled = false;
        });
        roleSelect.selectedIndex = 0;
    }
    document.querySelectorAll('.modal').forEach(modal => {
        try {
            const instance = bootstrap.Modal.getInstance(modal);
            if (instance) instance.hide();

            modal.classList.remove('show', 'active');
            modal.setAttribute('aria-hidden', 'true');
        } catch (e) {
            console.warn('Modal cleanup failed:', e);
            modal.classList.remove('show', 'active');
            modal.setAttribute('aria-hidden', 'true');
        }
    });

    setTimeout(() => {
        document.querySelectorAll('.modal-backdrop').forEach(el => el.remove());
        document.body.classList.remove('modal-open');
        document.body.style.overflow = '';
        document.body.style.paddingRight = '';
    }, 300);

    localStorage.clear();
    sessionStorage.clear();
    resetUI();

    if (window.sessionInterval) {
        clearInterval(window.sessionInterval);
        window.sessionInterval = null;
    }

    forceLoginPage();
}
    

/* =========================
   SAFE MODAL CLEANUP 
========================= */
function cleanupModals() {
    document.querySelectorAll('.modal').forEach(modal => {
        try {
            let instance = bootstrap.Modal.getInstance(modal) || new bootstrap.Modal(modal);

            instance.hide();
        } catch (e) {
            console.warn('Modal cleanup failed:', e);
        }
    });
    setTimeout(() => {
        document.querySelectorAll('.modal-backdrop').forEach(el => el.remove());
        document.body.classList.remove('modal-open');
        document.body.style.overflow = '';
        document.body.style.paddingRight = '';
    }, 300);
}


/* =========================
   RESET UI
========================= */
function resetUI() {
    document.querySelectorAll('input, select').forEach(el => {
        if (!['button', 'submit'].includes(el.type)) {
            el.value = '';
        }
    });
}

    
    window.addEventListener('pageshow', function (event) {
    // fires when navigating back/forward
    if (event.persisted || performance.getEntriesByType("navigation")[0]?.type === "back_forward") {
        checkAndRestoreSession();
    }
});
    /* =========================
       LOAD USER TO MODAL
    ========================= */
window.loadUserToModal = function () {
    const user = JSON.parse(localStorage.getItem('user') || '{}');

    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val || '';
    };

    setVal('emp-id', user.emp_id);
    setVal('emp-name', user.username);
    setVal('emp-full-name', user.fullname);
    setVal('empBdate', user.birth_date);
    setVal('empGender', user.sex);
    setVal('emp-role', user.role);

    if (typeof provinceSelect !== 'undefined') {
        provinceSelect.value = user.office || '';
        provinceSelect.dispatchEvent(new Event('change'));
    }

    setTimeout(() => {
        if (typeof municipalitySelect !== 'undefined') {
            municipalitySelect.value = user.municipality || '';
        }
    }, 50);
};
    
         /* =========================
       imPORT JSON
    ========================= */
document.addEventListener("DOMContentLoaded", () => {

    const btn = document.getElementById("BtnImportJSON");
    const fileInput = document.getElementById("jsonFile");
    const consoleBox = document.getElementById("uploadConsole");
    const progressBar = document.getElementById("uploadProgress");

    function logToConsole(msg) {
        const line = document.createElement("div");
        line.textContent = msg;
        consoleBox.appendChild(line);
        consoleBox.scrollTop = consoleBox.scrollHeight;

        console.log(msg);
    }

    function setProgress(percent) {
        progressBar.style.width = percent + "%";
    }

    btn.addEventListener("click", () => {
        fileInput.click();
    });

    fileInput.addEventListener("change", async (e) => {

        const file = e.target.files[0];
        if (!file) return;

        try {
            consoleBox.innerHTML = "";
            setProgress(0);

            showToast("Reading file...", "info");
            logToConsole("Reading file...");

            const text = await file.text();
            const json = JSON.parse(text);

            showToast("Uploading data...", "info");
            logToConsole("Uploading data...");

            const response = await fetch("api/import_json.php", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(json)
            });

            const result = await response.json();

            if (result.status !== "success") {
                showToast(result.message || "Import failed", "error");
                logToConsole("ERROR: " + result.message);
                console.log(result);
                return;
            }

            if (result.logs && result.logs.length > 0) {

                result.logs.forEach((msg, index) => {
                    setTimeout(() => {
                        logToConsole(msg);
                        setProgress(Math.round(((index + 1) / result.logs.length) * 100));
                    }, index * 40);
                });

            }

            showToast("Import completed successfully", "success");
            logToConsole("DONE ✅ Import completed");

            setProgress(100);

            console.log("SYNC RESULT:", result);

        } catch (err) {
            console.error(err);
            showToast("Invalid file or upload error", "error");
            logToConsole("Upload failed");
        }
    });

});
     /* =========================
       EXPORT JSON
    ========================= */
    const startDate = document.getElementById("startDate");
    const endDate = document.getElementById("endDate");

    startDate.addEventListener("change", function () {
        endDate.min = this.value;

        if (endDate.value && endDate.value < this.value) {
            endDate.value = "";
            showToast("End date reset: cannot be earlier than start date");
        }
    });
    
    document.addEventListener("DOMContentLoaded", () => {
        document.getElementById("exportBtn2").addEventListener("click", exportJSON);
    });

    async function exportJSON() {
        try {
            showToast("Preparing export...", "info");

            const start = document.getElementById("startDate").value;
            const end = document.getElementById("endDate").value;

            const params = new URLSearchParams({
                exp_start_date: start,
                exp_end_date: end
            });

            const response = await fetch('api/export_json.php?' + params.toString());

            if (!response.ok) {
                throw new Error('Export failed');
            }

            const blob = await response.blob();

            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");

            a.href = url;
            a.download = "export.json";
            document.body.appendChild(a);
            a.click();

            a.remove();
            URL.revokeObjectURL(url);

            showToast("Download completed", "success");

        } catch (err) {
            console.error(err);
            showToast("Something went wrong", "error");
        }
    }
    /* =========================
       SAVE PROFILE
    ========================= */
    if (profileForm) {
    profileForm.addEventListener('submit', async function (e) {
        e.preventDefault();

        const newPass = document.getElementById('newPassword')?.value;
        const confirmPass = document.getElementById('confirmPassword')?.value;

        if (newPass || confirmPass) {
            if (newPass !== confirmPass) {
                showToast('Passwords do not match', 'error');
                return;
            }
        }

        const updatedUser = {
            id: document.getElementById('emp-id').value,
            username: document.getElementById('emp-name').value,
            fullname: document.getElementById('emp-full-name').value,
            birthdate: document.getElementById('empBdate').value,
            gender: document.getElementById('empGender').value,
            role: document.getElementById('emp-role').value,
            office: document.getElementById('area_province').value,
            municipality: document.getElementById('area_muni').value,
            password: newPass // optional
        };

        try {
            const response = await fetch('api/update_profile.php', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(updatedUser)
            });

            const result = await response.json();

            if (result.success) {
                localStorage.setItem('user', JSON.stringify(updatedUser));
                restoreSession();
                showToast('Profile updated!', 'success');
                closeProfile();
                document.getElementById('currentPassword').value = '';
                document.getElementById('newPassword').value = '';
                document.getElementById('confirmPassword').value = '';

            } else {
                showToast(result.message || 'Update failed', 'error');
                document.getElementById('currentPassword').value = '';
                document.getElementById('newPassword').value = '';
                document.getElementById('confirmPassword').value = '';

            }

        } catch (error) {
            console.error(error);
            showToast('Server error', 'error');
        }
    });
}

})();



/* =========================
       SAVE AND CHECK SIGNUP
    ========================= */
document.addEventListener("DOMContentLoaded", () => {
    // ===============================
    // TOAST FUNCTION
    // ===============================
    const toast = document.getElementById('toast');

    function showToast(msg, type = 'info') {
        if (!toast) return;
        toast.textContent = msg;
        toast.className = `show ${type}`;
        toast.style.display = 'block';
        clearTimeout(window.__toastT);
        window.__toastT = setTimeout(() => {
            toast.className = '';
            toast.style.display = 'none';
        }, 3000);
    }

    // ===============================
    // DEBOUNCE FUNCTION
    // ===============================
    function debounce(func, delay = 500) {
        let timeout;
        return (...args) => {
            clearTimeout(timeout);
            timeout = setTimeout(() => func(...args), delay);
        };
    }

    // ===============================
    // ELEMENTS
    // ===============================
    const empInput = document.getElementById("sign-emp-id");
    const userInput = document.getElementById("sign-emp-name");
    const empFeedback = document.getElementById("emp-feedback");
    const userFeedback = document.getElementById("user-feedback");
    const signUpBtn = document.getElementById("signUpBtn");
    const signinForm = document.getElementById('signinForm');

    let empExists = false;
    let userExists = false;

    // ===============================
    // REAL-TIME DUPLICATE CHECK
    // ===============================
    async function checkUser() {
        const emp_id = empInput.value.trim();
        const username = userInput.value.trim();

        if (!emp_id && !username) return;

        try {
            const res = await fetch('api/check_user.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ emp_id, username })
            });
            const result = await res.json();

            empExists = result.emp_exists;
            userExists = result.username_exists;

            // Employee ID feedback
            if (empExists) {
                empFeedback.textContent = "Employee ID already exists";
                empFeedback.style.color = "red";
            } else if (emp_id) {
                empFeedback.textContent = "Employee ID available";
                empFeedback.style.color = "green";
            } else {
                empFeedback.textContent = "";
            }

            // Username feedback
            if (userExists) {
                userFeedback.textContent = "Username already taken";
                userFeedback.style.color = "red";
            } else if (username) {
                userFeedback.textContent = "Username available";
                userFeedback.style.color = "green";
            } else {
                userFeedback.textContent = "";
            }

            // Disable sign up button if duplicate
            signUpBtn.disabled = empExists || userExists;
        } catch (err) {
            console.error(err);
            showToast("Error checking duplicates", "error");
        }
    }

    const debouncedCheck = debounce(checkUser, 500);
    empInput.addEventListener("input", debouncedCheck);
    userInput.addEventListener("input", debouncedCheck);

    // ===============================
    // FORM SUBMIT
    // ===============================
    signinForm.addEventListener('submit', async function (e) {
        e.preventDefault();

        try {
            // Check duplicates first
            if (empExists || userExists) {
                showToast("Fix duplicate fields first", "error");
                return;
            }

            const password = document.getElementById('sign-currentPassword').value;
            const confirmPassword = document.getElementById('sign-confirmPassword').value;

            if (password !== confirmPassword) {
                showToast("Passwords do not match!", "error");
                return;
            }

            const data = {
                emp_id: empInput.value.trim(),
                username: userInput.value.trim(),
                fullname: document.getElementById('sign-full-name').value.trim(),
                birthdate: document.getElementById('sign-empBdate').value,
                gender: document.getElementById('sign-empGender').value,
                role: document.getElementById('sign-emp-role').value,
                office: document.getElementById('sign-area_province').value,
                municipality: document.getElementById('sign-area_muni').value,
                password: password
            };

            // Disable button to prevent multiple submits
            signUpBtn.disabled = true;

            const res = await fetch('api/signup.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });

            const result = await res.json();

            if (result.success) {
                showToast("Account created!", "success");

                // Reload user entries
                if (typeof loadUserEntries === 'function') loadUserEntries();

                // Reset form
                this.reset();
                const inputs = this.querySelectorAll('input, select');
                inputs.forEach(input => input.style.borderColor = '');
                const feedbacks = this.querySelectorAll('.feedback');
                feedbacks.forEach(fb => fb.textContent = '');

                // Reset state
                empExists = false;
                userExists = false;
                signUpBtn.disabled = true;
            } else {
                showToast(result.message || "Error creating account", "error");
                signUpBtn.disabled = false;
            }

        } catch (err) {
            console.error(err);
            showToast("Something went wrong", "error");
            signUpBtn.disabled = false;
        }
    });
});
//*VIEW THE USERS TABLE FOR UPDATING*//
const userTableBodyEl = document.getElementById('userTableBody');
const userPaginationEl = document.getElementById('userPagination'); // Use existing div
const userSearchInput = document.getElementById('userSearchInput');

let userCurrentPage = 1;
const userRowsPerPage = 10;
let userCurrentSearch = '';

async function loadUserEntries(page = 1, search = '') {
    userCurrentPage = page;
    userCurrentSearch = search;

    userTableBodyEl.classList.add('loading');

    try {
        const url = new URL('api/get_user_entries.php', window.location.origin);
        url.searchParams.set('page', page);
        url.searchParams.set('limit', userRowsPerPage);
        url.searchParams.set('search', search || '');

        const res = await fetch(url, { cache: "no-store" });
        let data = await res.json();

        if (!data.rows) data.rows = [];

        const fragment = document.createDocumentFragment();

        if (data.rows.length === 0) {
            userTableBodyEl.innerHTML = `<tr><td colspan="6">No results found</td></tr>`;
        } else {
            data.rows.forEach(row => {
                const roleMap = {
                  "1": "Admin Aide - IV",
                  "2": "MRB",
                  "3": "Municipal Link",
                  "4": "Social Welfare Assistant",
                  "5": "Provincial Link",
                  "6": "Social Welfare Officer - III",
                  "7": "Grievance Officer",
                  "8": "Compliance Verification Officer",
                  "9": "Beneficiary Data Officer",
                  "10": "Division Chief",
                  "11": "Monitoring and Evaluation Officer",
                  "admin": "Admin"
                };
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td style="text-align:center;">
                        <button class="user-view-btn" data-row='${encodeURIComponent(JSON.stringify(row))}'>
                            <i class='bx bx-show-alt'></i>
                        </button>
                    </td>
                    <td>${row.emp_id || ''}</td>
                    <td>${row.username || ''}</td>
                    <td>${roleMap[row.role] || ''}</td>
                    <td>${row.municipality || ''}</td>
                    <td>
                        <label class="switch">
                            <input type="checkbox" class="status-toggle" data-empid="${row.emp_id}" ${row.status == 1 ? 'checked' : ''}>
                            <span class="slider round"></span>
                        </label>
                    </td>
                `;

                fragment.appendChild(tr);
            });

            userTableBodyEl.replaceChildren(fragment);

            // Printer button click
        }

        renderuserPagination(data.page, data.pages);

    } catch (err) {
        console.error(err);
    } finally {
        userTableBodyEl.classList.remove('loading');
    }
}

document.getElementById('userTableBody').addEventListener('click', (e) => {
    const btn = e.target.closest('.user-view-btn');
    if (!btn) return;
    const rowData = JSON.parse(decodeURIComponent(btn.dataset.row));
    openProfileModal(rowData, {
        showSecurity: false,
        showActionButton: true,
        actionLabel: "Reset",
        actionCallback: (data) => {
        }
        });
    });

// Open User Profiles
function openProfileModal(data, options = {}) {
    const {
        showSecurity = true,
        showActionButton = false,
        actionLabel = "Save",
        actionCallback = null
    } = options;

    document.getElementById('emp-id').value = data.emp_id || '';
    document.getElementById('emp-name').value = data.username || '';
    document.getElementById('emp-full-name').value = data.fullname || '';
    document.getElementById('empBdate').value = data.birth_date || '';
    document.getElementById('empGender').value = data.sex || '';
    document.getElementById('emp-role').value = data.role || '';
    document.getElementById('area_province').value = data.office || '';
    document.getElementById('area_muni').value = data.municipality || '';

    const securitySection = document.getElementById('securitySection'); 
    if (securitySection) {
        securitySection.style.display = showSecurity ? 'block' : 'none';
    }
    let actionBtn = document.getElementById('modalActionBtn');

    if (!actionBtn) {
        actionBtn = document.createElement('button');
        actionBtn.id = 'modalActionBtn';
        actionIcon = 'bx-reset';
        actionBtn.type = 'button';
        actionBtn.className = 'white-btn';
        document.querySelector('.modal-buttons').prepend(actionBtn);
    }

    if (showActionButton) {
        actionBtn.style.display = 'inline-block';
        actionBtn.innerHTML = `<i class='bx ${actionIcon}' style="margin-right:5px"></i> ${actionLabel}`;
        actionBtn.onclick = () => {
                resetPassword(data);
        };
    } else {
        actionBtn.style.display = 'none';
    }

    const profileModal = document.getElementById("profileModal");
    profileModal.classList.add("show");
}

//Reset Password thru Admin

function resetPassword(userData) {
    const identifier = userData.emp_id || userData.username;
    if (!identifier) {
        showToast("No user identified.", "error");
        return;
    }

    if (!confirm(`Are you sure you want to reset password for ${userData.username || identifier}?`)) {
        return;
    }

    fetch('api/reset_password.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier })
    })
    .then(res => res.json())
    .then(result => {
        if (result.success) {
            showToast(`Password for ${userData.username || identifier} has been reset.`, "success");
        } else {
            showToast(`Failed to reset password: ${result.message}`, "error");
        }
    })
    .catch(err => {
        console.error('Error resetting password', err);
        showToast("An error occurred", "error");
    });
}

//Update Status
document.addEventListener('change', async function(e){
    if(e.target && e.target.classList.contains('status-toggle')){
        const toggle = e.target;
        const empId = toggle.dataset.empid;
        const status = toggle.checked ? 1 : 0;

        try {
            const response = await fetch('api/update_status.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ emp_id: empId, status }),
                credentials: 'include'
            });

            const result = await response.json();

            if(result?.success){
                showToast(`Status updated to ${status ? 'Active' : 'Inactive'}`, 'success');

                loadUserEntries();

                if(result.currentUserDeactivated){
                    forceLoginPage(); // redirect once
                }

            } else {
                toggle.checked = !toggle.checked; 
                showToast(result?.message || 'Failed to update status', 'error');
            }
        } catch(err){
            console.error('Update status error:', err);
            toggle.checked = !toggle.checked; 
            showToast('Error updating status', 'error');
        }
    }
});

//User Table Pagination

function renderuserPagination(page, totalPages) {
    userPaginationEl.innerHTML = '';

    const prev = document.createElement('button');
    prev.innerHTML = `<i class='bx bx-chevron-left'></i>`;
    prev.disabled = page <= 1;
    prev.onclick = () => loadUserEntries(page - 1, userCurrentSearch);
    userPaginationEl.appendChild(prev);

    for (let i = 1; i <= totalPages; i++) {
        if (i > page + 2 || i < page - 2) continue;
        const btn = document.createElement('button');
        btn.textContent = i;
        btn.className = i === page ? 'active' : '';
        btn.onclick = () => loadUserEntries(i, userCurrentSearch);
        userPaginationEl.appendChild(btn);
    }

    const next = document.createElement('button');
    next.innerHTML = `<i class='bx bx-chevron-right'></i>`;
    next.disabled = page >= totalPages;
    next.onclick = () => loadUserEntries(page + 1, userCurrentSearch);
    userPaginationEl.appendChild(next);
}

// Debounce search
let userSearchTimeout;
userSearchInput.addEventListener('input', () => {
    clearTimeout(userSearchTimeout);
    userSearchTimeout = setTimeout(() => {
        loadUserEntries(1, userSearchInput.value.trim());
    }, 300);
});

// Initial load
loadUserEntries();

function toggleUploadOptions() {
    const options = document.getElementById('uploadOptions');
    options.style.display = options.style.display === 'block' ? 'none' : 'block';
}

// Upload CSV HHs
document.getElementById('BtnImportPoten_HHs').addEventListener('click', () => {
    document.getElementById('csvImportPoten_HHs').click();
});

document.getElementById('csvImportPoten_HHs').addEventListener('change', function () {

    const file = this.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    const progress = document.getElementById('uploadProgress');
    const consoleEl = document.getElementById('uploadConsole');

    progress.style.width = "20%";
    consoleEl.innerHTML = "Uploading...";

    fetch('api/upload_potentials.php', {
        method: 'POST',
        body: formData
    })
    .then(async response => {

        const text = await response.text();

        console.log(text);

        try {
            return JSON.parse(text);
        } catch (e) {
            throw new Error(text);
        }

    })
    .then(data => {

        progress.style.width = "100%";

        consoleEl.innerHTML = `
            <b>${data.message}</b><br><br>
            Inserted : ${data.inserted ?? 0}<br>
            Duplicates : ${data.duplicates ?? 0}<br>
            Invalid Rows : ${data.invalid ?? 0}
        `;

        setTimeout(() => {
            progress.style.width = "0%";
        }, 1500);

    })
    .catch(err => {

        console.error(err);

        progress.style.width = "0%";

        consoleEl.innerHTML = `<pre>${err.message}</pre>`;
    });

});


// Upload Users
document.getElementById('BtnImportUsers').addEventListener('click', () => {
    document.getElementById('csvImportUsers').click();
});

document.getElementById('importCSVUsers').addEventListener('click', () => {
    document.getElementById('csvImportUsers').click();
});

document.getElementById('csvImportUsers').addEventListener('change', function () {
    const file = this.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    const progress = document.getElementById('uploadProgress');
    const consoleEl = document.getElementById('uploadConsole');
    consoleEl.innerHTML = 'Uploading...';

    fetch('api/upload_users.php', {
        method: 'POST',
        body: formData
    })
    .then(res => res.json())
    .then(data => {
        progress.style.width = '100%';
        consoleEl.innerHTML = data.message;
        setTimeout(() => progress.style.width = '0%', 1000);
        loadUserEntries();
    })
    .catch(err => {
        consoleEl.innerHTML = 'Error: ' + err;
        progress.style.width = '0%';
    });
});
/*VIEW THE GRANTEE'S TABLE FOR PRINT*/
const manageTableBodyEl = document.getElementById('manageTableBody');
const managePaginationEl = document.getElementById('managePagination'); // Use existing div
const manageSearchInput = document.getElementById('manageSearchInput');
const manageSearchBtn = document.getElementById('regBtn2');

let manageCurrentPage = 1;
const manageRowsPerPage = 10;
let manageCurrentSearch = '';

async function loadManageEntries(page = 1, search = '') {
    manageCurrentPage = page;
    manageCurrentSearch = search;

    manageTableBodyEl.classList.add('loading');
    setManageSearchLoading(true);

    try {
        const url = new URL('api/get_entries.php', window.location.origin);
        url.searchParams.set('page', page);
        url.searchParams.set('limit', manageRowsPerPage);
        url.searchParams.set('search', search || '');

        const res = await fetch(url, { cache: "no-store" });
        let data = await res.json();

        if (!data.rows) data.rows = [];

        // Filter out PENDING rows
        data.rows = data.rows.filter(row => {
            const status = (row.val_status || '').toUpperCase().trim();
            return status && status !== 'PENDING' && status !== 'REFERRED TO OTHER AREA';
        });

        const fragment = document.createDocumentFragment();

        if (data.rows.length === 0) {
            manageTableBodyEl.innerHTML = `<tr><td colspan="6">No results found</td></tr>`;
        } else {
            data.rows.forEach(row => {
                const tr = document.createElement('tr');

                const fullName = `${row.new_lname || ''}, ${row.new_fname || ''} ${row.new_ename || ''} ${row.new_mname || ''}`.trim();
                const fullAddress = `${row.new_brgy || ''}, ${row.new_municipality || ''}, ${row.new_province || ''}, ${row.new_region || ''}`.trim();

                tr.innerHTML = `
                    <td style="text-align:center;">
                        <button class="manage-view-btn" data-row='${encodeURIComponent(JSON.stringify(row))}'>
                            <i class='bx bx-printer'></i>
                        </button>
                    </td>
                    <td>${row.HHID || ''}</td>
                    <td>${fullName}</td>
                    <td>${fullAddress}</td>
                    <td>
                        <span style="
                            background: ${
                                row.val_status.toUpperCase() === 'REFERRED TO GRS' ? '#ffe6e6' :
                                row.val_status.toUpperCase() === 'REFERRED TO OTHER AREA' ? '#fff3cc' :
                                (row.val_status.toUpperCase() === 'VALIDATED - COMPLETE DOCUMENTS' || row.val_status.toUpperCase() === 'VALIDATED - INCOMPLETE DOCUMENTS') ? '#e6f5ff' :
                                '#f0f0f0'
                            };
                            color: ${
                                row.val_status.toUpperCase() === 'REFERRED TO GRS' ? '#ff3333' :
                                row.val_status.toUpperCase() === 'REFERRED TO OTHER AREA' ? '#e1b12c' :
                                (row.val_status.toUpperCase() === 'VALIDATED - COMPLETE DOCUMENTS' || row.val_status.toUpperCase() === 'VALIDATED - INCOMPLETE DOCUMENTS') ? '#4070f4' :
                                '#333333'
                            };
                            padding: 4px 8px; border-radius: 4px; font-size: 12px;
                        ">
                            ${
                                row.val_status.toUpperCase() === 'REFERRED TO GRS' ? 'Special Case - GRS' :
                                row.val_status.toUpperCase() === 'REFERRED TO OTHER AREA' ? 'Referred' :
                                (row.val_status.toUpperCase() === 'VALIDATED - COMPLETE DOCUMENTS' || row.val_status.toUpperCase() === 'VALIDATED - INCOMPLETE DOCUMENTS') ? 'Validated' :
                                row.val_status
                            }
                        </span>
                    </td>
                `;

                fragment.appendChild(tr);
            });

            manageTableBodyEl.replaceChildren(fragment);

            // Printer button click
            document.querySelectorAll('.manage-view-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const rowData = JSON.parse(decodeURIComponent(btn.dataset.row));
                    openPrintModal(rowData);
                });
            });
            
        }

        renderManagePagination(data.page, data.pages);

    } catch (err) {
        console.error(err);
    } finally {
        setManageSearchLoading(false);
        manageTableBodyEl.classList.remove('loading');
    }
}

function renderManagePagination(page, totalPages) {
    managePaginationEl.innerHTML = '';

    const prev = document.createElement('button');
    prev.innerHTML = `<i class='bx bx-chevron-left'></i>`;
    prev.disabled = page <= 1;
    prev.onclick = () => loadManageEntries(page - 1, manageCurrentSearch);
    managePaginationEl.appendChild(prev);

    for (let i = 1; i <= totalPages; i++) {
        if (i > page + 2 || i < page - 2) continue;
        const btn = document.createElement('button');
        btn.textContent = i;
        btn.className = i === page ? 'active' : '';
        btn.onclick = () => loadManageEntries(i, manageCurrentSearch);
        managePaginationEl.appendChild(btn);
    }

    const next = document.createElement('button');
    next.innerHTML = `<i class='bx bx-chevron-right'></i>`;
    next.disabled = page >= totalPages;
    next.onclick = () => loadManageEntries(page + 1, manageCurrentSearch);
    managePaginationEl.appendChild(next);
}

// Debounce search
let manageSearchTimeout;
manageSearchInput.addEventListener('input', () => {
    clearTimeout(manageSearchTimeout);
    manageSearchTimeout = setTimeout(() => {
        loadManageEntries(1, manageSearchInput.value.trim());
    }, 500);
});

manageSearchBtn.addEventListener("click", () => {
    clearTimeout(manageSearchTimeout);
    loadManageEntries(1, manageSearchInput.value.trim());
});

manageSearchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
        e.preventDefault();
        clearTimeout(manageSearchTimeout);
        loadManageEntries(1, manageSearchInput.value.trim());
    }
});

const searchIcon2 = document.getElementById("searchIcon2");
const searchText2 = document.getElementById("searchText2");

function setManageSearchLoading(loading) {
    if (loading) {
        manageSearchBtn.disabled = true;
        searchIcon2.className = "bx bx-loader-alt spin";
        searchText2.textContent = " Loading...";
    } else {
        manageSearchBtn.disabled = false;
        searchIcon2.className = "bx bx-search";
        searchText2.textContent = " Search";
    }
}

// Initial load
loadManageEntries();

/* VIEW THE GRANTEE'S TABLE*/
const regTableBodyEl = document.getElementById('regTableBody');
const paginationEl = document.getElementById('pagination');
const searchInput = document.getElementById('regSearch');
const searchBtn = document.getElementById("regBtn");
const searchText = document.getElementById("searchText");

function setSearchLoading(loading) {
    if (loading) {
        searchBtn.disabled = true;
        searchIcon.className = "bx bx-loader-alt spin";
        searchText.textContent = " Loading...";
    } else {
        searchBtn.disabled = false;
        searchIcon.className = "bx bx-search";
        searchText.textContent = " Search";
    }
}

const modal = document.getElementById('detailsModal');
const modalBody = document.getElementById('modalBody');

let currentPage = 1;
const rowsPerPage = 10;
let currentSearch = '';

// ==============================
// LOAD TABLE DATA
// ==============================
async function loadEntries(page = 1, search = '') {
    currentPage = page;
    currentSearch = search;
    setSearchLoading(true);
    regTableBodyEl.classList.add('loading');

    try {
        const url = new URL('api/get_entries.php', window.location.origin);
        url.searchParams.set('page', page);
        url.searchParams.set('limit', rowsPerPage);
        url.searchParams.set('search', search || '');

        const res = await fetch(url, { cache: "no-store" });
        const data = await res.json();

        const fragment = document.createDocumentFragment();

        if (data.rows.length === 0) {
            regTableBodyEl.innerHTML = `<tr><td colspan="6">No results found</td></tr>`;
        } else {
            data.rows.forEach(row => {
                const tr = document.createElement('tr');

                const fullName = `${row.new_lname || ''}, ${row.new_fname || ''} ${row.new_ename || ''} ${row.new_mname || ''}`.trim();
                const fullAddress = `${row.new_brgy || ''}, ${row.new_municipality || ''}, ${row.new_province || ''}, ${row.new_region || ''}`.trim();

                tr.innerHTML = `
                    <td>
                        <button class="view-btn" data-row='${encodeURIComponent(JSON.stringify(row))}'>
                            <i class='bx bx-show-alt'></i>
                        </button>
                    </td>
                    <td>${row.HHID || ''}</td>
                    <td>${fullName}</td>
                    <td>${fullAddress}</td>
                    <td>
                        <span style="
                            background: ${
                                !row.val_status || row.val_status.toUpperCase() === 'PENDING' ? '#f0f0f0' :
                                row.val_status.toUpperCase() === 'REFERRED TO GRS' ? '#ffe6e6' :
                                row.val_status.toUpperCase() === 'REFERRED TO OTHER AREA' ? '#fff3cc' :
                                (row.val_status.toUpperCase() === 'VALIDATED - COMPLETE DOCUMENTS' || row.val_status.toUpperCase() === 'VALIDATED - INCOMPLETE DOCUMENTS') ? '#e6f5ff' :
                                '#f0f0f0'
                            };
                            color: ${
                                !row.val_status || row.val_status.toUpperCase() === 'PENDING' ? '#888888' :
                                row.val_status.toUpperCase() === 'REFERRED TO GRS' ? '#ff3333' :
                                row.val_status.toUpperCase() === 'REFERRED TO OTHER AREA' ? '#e1b12c' :
                                (row.val_status.toUpperCase() === 'VALIDATED - COMPLETE DOCUMENTS' || row.val_status.toUpperCase() === 'VALIDATED - INCOMPLETE DOCUMENTS') ? '#4070f4' :
                                '#333333'
                            };
                            padding: 4px 8px; border-radius: 4px; font-size: 12px;
                        ">
                            ${
                                !row.val_status || row.val_status.toUpperCase() === 'PENDING' ? 'PENDING' :
                                row.val_status.toUpperCase() === 'REFERRED TO GRS' ? 'Special Case - GRS' :
                                row.val_status.toUpperCase() === 'REFERRED TO OTHER AREA' ? 'Referred' :
                                (row.val_status.toUpperCase() === 'VALIDATED - COMPLETE DOCUMENTS' || row.val_status.toUpperCase() === 'VALIDATED - INCOMPLETE DOCUMENTS') ? 'Validated' :
                                row.val_status
                            }
                        </span>
                    </td>
                `;

                fragment.appendChild(tr);
            });

            regTableBodyEl.replaceChildren(fragment);

            // ✅ Attach click events AFTER rendering
            document.querySelectorAll('.view-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const rowData = JSON.parse(decodeURIComponent(btn.dataset.row));
                    viewDetails(rowData);
                });
            });
        }

        renderPagination(data.page, data.pages);

    } catch (err) {
        console.error(err);
    } finally {
        setSearchLoading(false);
        regTableBodyEl.classList.remove('loading');
    }
}

// ==============================
// PAGINATION
// ==============================
function renderPagination(page, totalPages) {
    paginationEl.innerHTML = '';

    const prev = document.createElement('button');
    prev.innerHTML = `<i class='bx bx-chevron-left'></i>`;
    prev.disabled = page <= 1;
    prev.onclick = () => loadEntries(page - 1, currentSearch);
    paginationEl.appendChild(prev);

    for (let i = 1; i <= totalPages; i++) {
        if (i > page + 2 || i < page - 2) continue;

        const btn = document.createElement('button');
        btn.textContent = i;
        btn.className = i === page ? 'active' : '';
        btn.onclick = () => loadEntries(i, currentSearch);
        paginationEl.appendChild(btn);
    }

    const next = document.createElement('button');
    next.innerHTML = `<i class='bx bx-chevron-right'></i>`;
    next.disabled = page >= totalPages;
    next.onclick = () => loadEntries(page + 1, currentSearch);
    paginationEl.appendChild(next);
}

// ==============================
// SEARCH (DEBOUNCE)
// ==============================
let searchTimeout;

searchInput.addEventListener("input", () => {
    clearTimeout(searchTimeout);

    searchTimeout = setTimeout(() => {
        loadEntries(1, searchInput.value.trim());
    }, 500); // increase delay to reduce requests
});

// Manual Search Button
searchBtn.addEventListener("click", () => {
    clearTimeout(searchTimeout);
    loadEntries(1, searchInput.value.trim());
});

// Press Enter to search
searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
        e.preventDefault();
        clearTimeout(searchTimeout);
        loadEntries(1, searchInput.value.trim());
    }
});

// ==============================
// MODAL (NO FETCH, INSTANT)
// ==============================
function viewDetails(data) {
    const modal = document.getElementById('detailsModal');
    modal.classList.add('active');

    // --- Default Grantee ---
    const fullNameParts = [data.old_lname, data.old_fname, data.old_ename, data.old_mname]
        .filter(Boolean);
    document.getElementById('oldFullName').textContent = `Default Grantee: ${fullNameParts.join(' ')}`;

    const addressParts = [data.old_brgy, data.old_municipality, data.old_province, data.old_region]
        .filter(Boolean);
    document.getElementById('oldAddress').textContent = `Old Address: ${addressParts.join(', ')}`;

    // --- Household fields ---
    document.getElementById('modalHHID').value = data.HHID || '';
    document.getElementById('hh_set').value = data.hh_set || '';
    document.getElementById('modalLname').value = data.new_lname || '';
    document.getElementById('modalFname').value = data.new_fname || '';
    document.getElementById('modalMname').value = data.new_mname || '';
    document.getElementById('modalEname').value = data.new_ename || '';
    document.getElementById('modalBrgy').value = data.new_brgy || '';
    document.getElementById('modalMunicipality').value = data.new_municipality || '';
    document.getElementById('modalProvince').value = data.new_province || '';
    document.getElementById('modalRegion').value = data.new_region || '';
    document.getElementById('modalStatus').value = data.val_status || 'Pending';
    document.getElementById('modalNotes').value = data.remarks || '';

    // --- ADD THESE (Missing fields) ---
    document.getElementById('modalMaidenname').value = data.mmn || '';
    document.getElementById('modalcontact').value = data.contact_number || '';
    document.getElementById('modalemail').value = data.email || '';
    document.getElementById('modalGender').value = data.new_gender || '';
    document.getElementById('modalBdate').value = data.new_bday || '';
    document.getElementById('hh_recom').value = data.recom || '';
    document.getElementById('dup_ref').value = data.dup_ref || '';
    
        console.log("HOUSEHOLD DATA:", data);
console.log("CHILDREN:", data.children);

    // Show dup ref if recom = duplicate
    if (data.recom == '6') {
        document.getElementById('dupRefContainer').style.display = 'block';
    } else {
        document.getElementById('dupRefContainer').style.display = 'none';
    }

    document.getElementById('modalForm').dataset.entryId = data.entry_id || '';

    // --- Load Children ---
    const container = document.getElementById('childrenContainer');
    container.innerHTML = '';
    childCount = 0;

    if (data.children && data.children.length > 0) {
        data.children.forEach(child => createChildRow(child));
    } else {
        createChildRow();
    }


    // Trigger rules
    setTimeout(() => {
    hhRecom.dispatchEvent(new Event('change'));
}, 0);
}

function closeModal() {
    document.getElementById('detailsModal').classList.remove('active');
}

// Close when clicking outside
window.addEventListener('click', e => {
    const modal = document.getElementById('detailsModal');
    if(e.target === modal) closeModal();
});
// ==============================
// INITIAL LOAD
// ==============================
loadUserEntries();
loadEntries();
loadManageEntries();

const hhRecom = document.getElementById('hh_recom');
const valStatus = document.getElementById('modalStatus');
const dupRef = document.getElementById('dup_ref');
const dupContainer = document.getElementById('dupRefContainer');
const form = document.getElementById('modalForm');

// ===== RULES =====
const rules = {
    "-": ["Referred to other Area"],
    "1": ["Validated - Complete Documents","Validated - Incomplete Documents"],
    "14": ["Validated - Complete Documents","Validated - Incomplete Documents"],
    "22": ["Validated - Complete Documents","Validated - Incomplete Documents"],
    "6": ["Validated - Complete Documents","Validated - Incomplete Documents","Referred to Grievance Officer"],
    "8": ["Validated - Complete Documents","Validated - Incomplete Documents","Referred to Grievance Officer"],
    "10": ["Validated - Complete Documents","Validated - Incomplete Documents","Referred to Grievance Officer"]
};

// ===== Recommendation → Validation =====
hhRecom.addEventListener('change', () => {
    const recom = hhRecom.value;
    const allowedStatuses = rules[recom] || [];

    [...valStatus.options].forEach(opt => {
        // Loosen: enable if allowed OR current value OR blank
        opt.disabled = !(allowedStatuses.includes(opt.value) || opt.value === valStatus.value || opt.value === '');
    });

    handleDupRef(recom);
});

// ===== Duplicate Reference Logic =====
function handleDupRef(recom) {
    if (recom === '6') {
        dupContainer.style.display = 'block';
        dupRef.required = true;
    } else {
        dupContainer.style.display = 'none';
        dupRef.required = false;
        dupRef.value = '';
    }
}

// ===== Submit Validation =====
form.addEventListener('submit', function(e) {
    const recom = hhRecom.value;
    const status = valStatus.value;

    // Only enforce Recommendation → Validation
    if (!rules[recom].includes(status)) {
        alert('Invalid Recommendation and Validation Status combination.');
        e.preventDefault();
        return;
    }

    if (recom === '6' && dupRef.value.trim() === '') {
        alert('Duplicate Reference is required.');
        e.preventDefault();
    }
});

// =====Add Monitor Child ==========

const container = document.getElementById('childrenContainer');
const addBtn = document.getElementById('addChildBtn');

let childCount = 0;
const maxChildren = 3;

function createChildRow(childData = {}) {
    if (childCount >= maxChildren) {
        showToast('Maximum of 3 children only.','error');
        return;
    }

    childCount++;

    const div = document.createElement('div');
    div.className = 'child-row';

    div.innerHTML = `
        <div class="row-2">
            <label>First Name
                <input type="text" class="child-first" value="${childData.first_name || ''}">
            </label>
            <label>Middle Name
                <input type="text" class="child-middle" value="${childData.middle_name || ''}">
            </label>
        </div>

        <div class="row-2">
            <label>Last Name
                <input type="text" class="child-last" value="${childData.last_name || ''}">
            </label>
            <label>Extension
                <input type="text" class="child-ext" value="${childData.ext || ''}">
            </label>
        </div>

        <div class="row-2">
            <label>Birthdate
                <input type="date" class="child-birth" value="${childData.birth_date || ''}">
            </label>
            <label>Age
                <input type="text" class="child-age" readonly>
            </label>
        </div>

        <div class="row-2">
            <label>Grade Level
                <select class="child-grade">
                    <option value="">Select</option>
                    <option value="18">18 – Daycare</option>
                    <option value="19">19 – Kinder</option>
                    <option value="01">01 – Grade 1</option>
                    <option value="02">02 – Grade 2</option>
                    <option value="03">03 – Grade 3</option>
                    <option value="04">04 – Grade 4</option>
                    <option value="05">05 – Grade 5</option>
                    <option value="06">06 – Grade 6</option>
                    <option value="07">07 – Grade 7</option>
                    <option value="08">08 – Grade 8</option>
                    <option value="09">09 – Grade 9</option>
                    <option value="10">10 – Grade 10</option>
                    <option value="11">11 – Grade 11</option>
                    <option value="12">12 – Grade 12</option>
                    <option value="51">51 - Kinder-Elementary ADM/ALS</option>
                    <option value="52">52 - JHS ADM/ALS</option>
                    <option value="53">53 - SpEd Non-Graded</option>
                    <option value="55">55 - SHS ADM/ALS</option>
                </select>
            </label>

            <label>School Name
                <input type="text" class="child-school" value="${childData.school || ''}">
            </label>
        </div>

        <button type="button" class="removeChild">
            Remove
        </button>
    `;

    container.appendChild(div);

    // Set grade selected
    if(childData.grade){
        div.querySelector('.child-grade').value = childData.grade;
    }

    // Age calculation
    const birthInput = div.querySelector('.child-birth');
    const ageField = div.querySelector('.child-age');

    function calculateAge() {
        if(!birthInput.value) return;
        const birthDate = new Date(birthInput.value);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const m = today.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
        ageField.value = age;
    }

    birthInput.addEventListener('change', calculateAge);
    calculateAge();
    
     // --- Make fields required dynamically ---
    const first = div.querySelector('.child-first');
    const last = div.querySelector('.child-last');
    const birth = div.querySelector('.child-birth');
    const grade = div.querySelector('.child-grade');
    const school = div.querySelector('.child-school');

    function toggleRequired() {
        const hasValue = first.value || last.value || birth.value || grade.value || school.value;
        first.required = hasValue;
        last.required = hasValue;
        birth.required = hasValue;
        grade.required = hasValue;
        school.required = hasValue;
    }

    // Watch for any changes in child row
    div.querySelectorAll('input, select').forEach(el => {
        el.addEventListener('input', toggleRequired);
        el.addEventListener('change', toggleRequired);
    });

    // Remove
    div.querySelector('.removeChild').addEventListener('click', () => {
        if (childCount === 1) {
            showToast('At least 1 child is required.','error');
            return;
        }
        div.remove();
        childCount--;
        showToast('Child removed.','success');
    });

    // Initial check
    toggleRequired();
}

addBtn.addEventListener('click', () => createChildRow());

// Create first row automatically
createChildRow();

// Toast
function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');

    setTimeout(() => {
        toast.classList.remove('show');
    }, 2500);
}


// --- FORM SUBMIT FOR UPDATE ONLY ---
document.getElementById('modalForm').addEventListener('submit', async function(e){

    const status = document.getElementById('modalStatus').value;
    const hh_recom = document.getElementById('hh_recom').value;
    const mmn = document.getElementById('modalMaidenname').value.trim();

    // ❌ RULE 1: Block if Pending
    if (status === 'Pending') {
        e.preventDefault();
        e.stopImmediatePropagation();
        showToast('Cannot save while status is Pending.','error');
        document.getElementById('modalStatus').focus();
        return false;
    }

    if (hh_recom === '1' && mmn === '') {
        e.preventDefault();
        e.stopImmediatePropagation();
        showToast('Maiden name is required for Active status.','error');
        document.getElementById('modalMaidenname').focus(); // 🔥 UX
        return false;
    }

    e.preventDefault(); // continue only if passed

    const CURRENT_USER = JSON.parse(localStorage.getItem('user') || '{}').username || 'unknown';
    const HHID = document.getElementById('modalHHID').value;
    const hh_set = document.getElementById('hh_set').value;

    const household = {
        HHID,
        new_fname: document.getElementById('modalFname').value,
        new_mname: document.getElementById('modalMname').value,
        new_lname: document.getElementById('modalLname').value,
        new_ename: document.getElementById('modalEname').value,
        new_brgy: document.getElementById('modalBrgy').value,
        new_province: document.getElementById('modalProvince').value,
        new_municipality: document.getElementById('modalMunicipality').value,
        new_region: document.getElementById('modalRegion').value,
        hh_set,
        new_gender: document.getElementById('modalGender').value,
        new_bday: document.getElementById('modalBdate').value,
        email: document.getElementById('modalemail').value,
        contact_number: document.getElementById('modalcontact').value,
        val_status: status,
        recom: document.getElementById('hh_recom').value,
        dup_ref: document.getElementById('dup_ref').value,
        remarks: document.getElementById('modalNotes').value,
        mmn,
        modified_by: CURRENT_USER
    };

    const children = [];
    document.querySelectorAll('.child-row').forEach(row=>{
        const first = row.querySelector('.child-first').value;
        const last = row.querySelector('.child-last').value;

        if(first || last){
            children.push({
                first_name: first,
                middle_name: row.querySelector('.child-middle').value,
                last_name: last,
                ext: row.querySelector('.child-ext').value,
                birth_date: row.querySelector('.child-birth').value,
                grade: row.querySelector('.child-grade').value,
                school: row.querySelector('.child-school').value
            });
        }
    });

    const fd = new FormData();
    fd.append('household', JSON.stringify(household));
    fd.append('children', JSON.stringify(children));

    
    try {
        const res = await fetch('api/update_potential.php', {
            method: 'POST',
            body: fd
        });

        const result = await res.json();

        if(result.success){
            resetModalForm();
            closeModal();
            loadEntries();
            loadManageEntries();
            loadDashboardLast7Days();
            showToast('Household updated successfully','success');
        } else {
            showToast(result.message);
        }

    } catch(err){
        console.error(err);
        showToast('Server error','error');
    }
});

function resetModalForm(){
    document.getElementById('modalForm').reset();

    const container = document.getElementById('childrenContainer');
    container.innerHTML = '';
    childCount = 0;
    createChildRow();

    document.getElementById('dupRefContainer').style.display = 'none';
}


// Render Chart

async function loadDashboardLast7Days() {
    try {
        const res = await fetch('api/get_entries.php?dashboard=1'); // fetch all rows
        const data = await res.json();
        const rows = data.rows || [];

        let counts = { validated: 0, special: 0, other: 0, pending: 0 };

        // --- Prepare last 7 days ---
        const today = new Date();
        const last7Days = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date(today);
            d.setDate(today.getDate() - i);
            const key = d.toISOString().split('T')[0]; // YYYY-MM-DD
            const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
            last7Days.push({ date: key, label, count: 0 });
        }
        const dayMap = {};
        last7Days.forEach(d => dayMap[d.date] = d);

        // --- Count per status and per day ---
        rows.forEach(r => {
            const val = (r.val_status || '').trim();

            if (val === 'Validated - Complete Documents' || val === 'Validated - Incomplete Documents') counts.validated++;
            else if (val === 'Referred to Grievance Officer') counts.special++;
            else if (val === 'Referred to other Area') counts.other++;
            else counts.pending++;

            if ((val === 'Validated - Complete Documents' || val === 'Validated - Incomplete Documents') && r.date_modified) {

                const regDate = new Date(r.date_modified).toISOString().split('T')[0];

                if (dayMap[regDate]) {
                    dayMap[regDate].count++;
                }
            }
        });

        // --- Update stat cards ---
        document.getElementById('count-validated').textContent = counts.validated;
        document.getElementById('count-special').textContent = counts.special;
        document.getElementById('count-other').textContent = counts.other;
        document.getElementById('count-pending').textContent = counts.pending;

        // --- Render bar chart ---
        const chartContainer = document.getElementById('chart-bars');
        chartContainer.innerHTML = '';

        const maxCount = Math.max(...last7Days.map(d => d.count));
        const adjustedMax = maxCount === 0 ? 1 : maxCount;
        console.log(last7Days);
        last7Days.forEach(d => {
            const bar = document.createElement('div');
            bar.className = 'chart-bar';

            let heightPercent;

            if (maxCount === 0) {
                heightPercent = 2; 
            } else if (maxCount === 1) {
                heightPercent = d.count === 1 ? 100 : 0;
            } else {
                heightPercent = Math.pow(d.count / adjustedMax, 0.7) * 100;
            }

            bar.style.height = heightPercent + '%';
            bar.title = `${d.label}: ${d.count}`;

            chartContainer.appendChild(bar);
        });

        // --- Render day labels ---
        const labelContainer = chartContainer.nextElementSibling;
        if (labelContainer) {
            labelContainer.innerHTML = last7Days.map(d =>
                `<span style="flex:1; text-align:center; font-size:11px">${d.label}</span>`
            ).join('');
        }

    } catch (err) {
        console.error('Error loading dashboard:', err);
    }
}

// Run on load
loadDashboardLast7Days();



// ---Print Function---
function openPrintModal(row) {
    const container = document.getElementById('printContent');
    const status = (row.val_status || '').toUpperCase();
    const hh_recom = (row.recom || '').toUpperCase();

    let content = '';
    content += generateKatibayan(row);

    if (hh_recom === '1' && status === 'VALIDATED - COMPLETE DOCUMENTS') {
        content += generateLBPForm(row);
        content += generateOath(row);
    }
    console.log("HOUSEHOLD DATA:", row);
    console.log("CHILDREN:", row.children);

    container.innerHTML = content;

    document.getElementById('printModal').classList.add('active');
}

function triggerPrint() {
    window.print();
}

function closePrintModal() {
    document.getElementById('printModal').classList.remove('active');
}

function generateKatibayan(row) {
    const status = (row.val_status || '').toUpperCase();
    const recom = String(row.recom || '');

    // ===============================
    // AUTO DATE OF VALIDATION
    // ===============================
    const today = new Date(row.date_modified);
    const day = today.getDate();
    const year = today.getFullYear();
    const monthName = today.toLocaleString('en-US', { month: 'long' });

    // ===============================
    // CHILDREN TABLE ROWS
    // ===============================
    let childrenRows = '';
    const children = row.children || [];

    if (children.length > 0) {
        children.forEach(child => {

            const fullName = `${child.last_name}, ${child.first_name} ${child.ext || ''} ${child.middle_name || ''}`;

            const birthDateObj = child.birth_date ? new Date(child.birth_date) : null;
            const birthDate = birthDateObj ? birthDateObj.toLocaleDateString() : '';
            const gradeMap = {                
                "18": "Daycare",
                "19": "Kinder",
                "01": "Grade 1",
                "02": "Grade 2",
                "03": "Grade 3",
                "04": "Grade 4",
                "05": "Grade 5",
                "06": "Grade 6",
                "07": "Grade 7",
                "08": "Grade 8",
                "09": "Grade 9",
                "10": "Grade 10",
                "11": "Grade 11",
                "12": "Grade 12",
                "51": "Kinder-Elementary ADM/ALS",
                "52": "JHS ADM/ALS",
                "53": "SpEd Non-Graded",
                "55": "SHS ADM/ALS"
            };
    
            const modifiedGrade = gradeMap[child.grade] || child.grade || '';
            
            
            
            let age = '';
            if (birthDateObj) {
                age = today.getFullYear() - birthDateObj.getFullYear();
                const m = today.getMonth() - birthDateObj.getMonth();
                if (m < 0 || (m === 0 && today.getDate() < birthDateObj.getDate())) {
                    age--;
                }
            }

            childrenRows += `
            <tr>
                <td style="border-bottom: 1px solid black; padding: 6px 4px; height: 22px;">${fullName}</td>
                <td style="border-bottom: 1px solid black; padding: 6px 4px;">${birthDate} | ${age}</td>
                <td style="border-bottom: 1px solid black; padding: 6px 4px;">${modifiedGrade || ''}</td>
                <td style="border-bottom: 1px solid black; padding: 6px 4px;">${child.school || ''}</td>
            </tr>
            `;
        });
    }

    // Ensure at least 3 rows for form layout
    let minRows = 3;
    for (let i = children.length; i < minRows; i++) {
        childrenRows += `
        <tr>
            <td style="border-bottom: 1px solid black; padding: 6px 4px; height: 22px;"> </td>
            <td style="border-bottom: 1px solid black; padding: 6px 4px;"></td>
            <td style="border-bottom: 1px solid black; padding: 6px 4px;"></td>
            <td style="border-bottom: 1px solid black; padding: 6px 4px;"></td>
        </tr>
        `;
    }

    let chkRegister = '';
    let chkWaived = '';
    let chkComplaint = '';
    let chkIneligible = '';
    let chkDuplicate = '';
    let chkNoEligible = '';
    let chkOthers = '';

    // Recommendation Mapping
    if (recom === '1' && status.includes('VALIDATED')) chkRegister = '✓';
    if (recom === '6') chkDuplicate = '✓';
    if (recom === '8') chkWaived = '✓';
    if (recom === '10') chkIneligible = '✓';
    if (recom === '14') chkNoEligible = '✓';
    if (recom === '22') chkOthers = '✓';
    if (status.includes('GRIEVANCE')) chkComplaint = '✓';


    if (status.includes('GRIEVANCE')) chkComplaint = '✓';
    
    
    //stamp
    
    let stampColor = 'red';
    let stampText = 'INCOMPLETE / NOT VALIDATED';

    if (row.val_status === 'Validated - Complete Documents' && row.recom === '1') {
        stampColor = 'green';
        stampText = `VALIDATED`;
    } else if (row.val_status === 'Validated - Incomplete Documents' && row.recom === '1') {
        stampColor = 'orange';
        stampText = `VALIDATED - INCOMPLETE DOCUMENTS`;
    } else if (row.val_status === 'Validated - Complete Documents') {
        stampColor = 'red';
        stampText = `VALIDATED`;
    } else if (row.val_status === 'Validated - Incomplete Documents') {
        stampColor = 'red';
        stampText = `VALIDATED - INCOMPLETE DOCUMENTS`;
    } else if (row.val_status === 'Referred to Grievance Officer') {
        stampColor = 'red';
        stampText = `ENDORSED TO GRIEVANCE`;
    }
    
    return `
    <div class="landscape page-break">
    <div class="rotate-first" style="font-family: 'Times New Roman', Times, serif; padding: 40px; line-height: 1.2; font-size: 12px; position: relative;">
    <!-- STAMP -->
    <div style="
        position: absolute; 
        top: 40px; 
        right: 40px; 
        border: 3px solid ${stampColor}; 
        color: ${stampColor}; 
        font-weight: bold; 
        font-size: 16px; 
        padding: 10px 20px; 
        transform: rotate(-15deg); 
        text-align: center; 
        box-shadow: 2px 2px 5px rgba(0,0,0,0.2); 
        line-height: 1.2;
        background: rgba(255,255,255,0.7); /* optional, for printing over text */
        z-index: 10;">
        ${stampText}<br>
        <span style="font-size: 12px; font-weight: normal;">${day} ${monthName} ${year}</span>
    </div>
    
    <div style="text-align: center; position: relative; margin-bottom: 20px;">
        <img src="https://www.dswd.gov.ph/wp-content/uploads/2025/05/dswd-with-bp-logo-1.png" style="position: absolute; left: 0; top: 0; height: 20%;">
        <img src="https://upload.wikimedia.org/wikipedia/commons/9/9a/4ps-logo.png" style="position: absolute; right: 0; top: 0; height: 20%;">
        <p style="margin: 0;">Republika ng Pilipinas</p>
        <p style="margin: 0; font-weight: bold; text-transform: uppercase;">Kagawaran ng Kagalingang Panlipunan at Pagpaunlad</p>
        <p style="margin: 0;">Rehiyon Caraga</p>
        <br>
        <h3 style="margin: 0; font-style: italic; font-weight: bold;">PANTAWID PAMILYANG PILIPINO PROGRAM</h3>
        <h2 style="margin: 5px 0 0 0; font-weight: bold; letter-spacing: 2px;">KATIBAYAN NG PAGPAPATUNAY</h2>
        <p style="margin: 0;">(Certificate of Validation)</p>
    </div>

    <div style="margin-bottom: 15px; text-align: justify;">
        Pinatutunayan sa pamamagitan ng katibayang ito na ang sambahayan ni <u><strong>${row.old_lname}, ${row.old_fname} ${row.old_mname} ${row.old_ename}</strong></u> na may HH ID No. <u><strong>${row.HHID}</strong></u>
        at naninirahan sa <u><strong>${row.new_brgy}, ${row.new_municipality}, ${row.new_province}, ${row.new_region}</strong></u>ay nakapagpatunay o na-validate ngayong ika - ${day} ng ${monthName}, taong ${year} na ang mga sumusunod na impormasyon ay tama:
        <br>
        Pangalan ng itinalagangang "Grantee" ng sambahayan: <u><strong>${row.new_lname}, ${row.new_fname} ${row.new_ename} ${row.new_mname}</strong></u>
    </div>

    <p style="margin-bottom: 5px;"><strong>Mga napiling lehitimo at karapat-dapat na mga bata para sa pagtupad ng kundisyon ng programa:</strong></p>

    <table style="width: 100%; border-collapse:collapse !important; text-align: center; margin-bottom:  !important; font-size: 9px;">
        <thead>
            <tr>
                <th style="border-bottom: 1px solid black; width: 30%;">Pangalan</th>
                <th style="border-bottom: 1px solid black; width: 20%;">Petsa ng Kapanganakan / Edad</th>
                <th style="border-bottom: 1px solid black; width: 15%;">Baitang / Antas</th>
                <th style="border-bottom: 1px solid black; width: 35%;">Paaralan</th>
            </tr>
        </thead>
        <tbody>
            ${childrenRows}
        </tbody>
    </table>

    <div style="margin-bottom: 20px;">
    <p>Gayundin, ang sambahay ayon sa ginawang pagpapatunay ay inirerekomenda bilang/upang:</p>
    <div style="display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 10px;">
        <span>[ ${chkRegister || '&nbsp;&nbsp;'} ] Irehistro sa programa</span>
        <span>[ ${chkWaived || '&nbsp;&nbsp;'} ] Waived</span>
        <span>[ ${chkComplaint || '&nbsp;&nbsp;'} ] May Reklamo</span>
        <span>[ ${chkIneligible || '&nbsp;&nbsp;'} ] Ineligibility</span>
        <span>[ ${chkDuplicate || '&nbsp;&nbsp;'} ] Duplicate</span>
        <span>[ ${chkNoEligible || '&nbsp;&nbsp;'} ] No Eligible Member</span>
        <span style="grid-column: span 2;">[ ${chkOthers || '&nbsp;&nbsp;'} ] Iba pa: _____________________</span>
    </div>
    ${chkDuplicate ? `<p style="margin-top:5px;">*HH ID No. ng ka-Duplicate: <u>${row.dup_ref || '__________'}</u></p>` : ''}

    <p style="margin-top: 10px;"><strong>Remarks:</strong></p>
    <div style="border-bottom: 1px solid black; height: 24px; width: 100%;">${row.remarks || ' '}</div>

    <p style="margin-top: 15px;">
        Nilagdaan ngayon ika - <u>${day}</u> ng <u>${monthName}</u>, taong <u>${year}</u> sa <u>${row.new_brgy}, ${row.new_municipality}, ${row.new_province}, ${row.new_region}</u>
    </p>
    </div>

    <div style="margin-top: 50px; display: flex; justify-content: space-between; text-align: center;">
        <div style="width: 30%;">
            <span>${row.new_lname}, ${row.new_fname} ${row.new_mname} ${row.new_ename}</span>
            <div style="border-top: 1px solid black;">(Lagda sa ibabaw ng pangalan ng Respondent)</div>
        </div>
        <div style="width: 30%;">
            <span contenteditable="true">${row.modified_by_name || '&nbsp;'}</span>
            <div style="border-top: 1px solid black;">(Lagda sa ibabaw ng pangalan ng Validator)</div>
        </div>
        <div style="width: 30%;">
            <span>${row.modified || '&nbsp;'}</span>
            <div style="border-top: 1px solid black;">(Lagda sa ibabaw ng pangalan ng Lider ng mga Validator)</div>
        </div>
    </div>

    <div style="text-align: right; font-size: 8px; margin-top: 30px; font-style: italic;">
        Katibayan ng Pagpapatunay ng Pantawid Pamilyang Pilipino Program<br>
        Revised July 23, 2015
    </div></div>
</div>
    `;
}

function generateLBPForm(row) {
    const fullDisplayName = `${row.new_lname}, ${row.new_fname} ${row.new_mname || ''}`.toUpperCase();
    const cardDisplayName = `${row.new_fname} ${row.new_mname ? row.new_mname[0] + '.' : ''} ${row.new_lname}`.toUpperCase();
    
    // Generate the 26 character boxes for the name
    const charBoxes = Array.from({ length: 26 }).map((_, i) => {
        const char = cardDisplayName[i] || '';
        return `<div class="char-cell">${char}</div>`;
    }).join('');

    const formattedBDate = row.new_bday
  ? (() => {
      const d = new Date(row.new_bday);
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const yyyy = d.getFullYear();
      return `${mm}-${dd}-${yyyy}`;
    })()
  : '';

    return `
<style>
    /* Global Uniformity */
    .lbp-document {
        font-family: Arial, sans-serif;
        color: #000;
        width: 210mm; /* A4 Width */
        margin: auto;
        line-height: 1;
        display: flex;
        flex-direction: column;
    }

    .lbp-table {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: -1px; 
        table-layout: fixed;
    }

    .lbp-table td {
        border: 1px solid #000;
        padding: 4px;
        vertical-align: top;
        font-size: 9.5px;
    }

    .section-header {
        background-color: #f0f0f0;
        text-transform: uppercase;
        font-weight: bold;
        text-align: center;
        font-size: 10px;
    }

    .bold { font-weight: bold; }
    .center { text-align: center; }
    .right { text-align: right; }

    .box { 
        display: inline-block; 
        width: 11px; 
        height: 11px; 
        border: 1px solid #000; 
        vertical-align: middle;
        margin-right: 3px;
        background: #fff;
    }
    .circle {
        display: inline-block;
        width: 11px;
        height: 11px;
        border: 1px solid #000;
        border-radius: 50%;
        margin-right: 4px;
        vertical-align: middle;
    }

    .input-underline {
        border-bottom: 1px solid #000;
        display: inline-block;
    }
    .indent-card-type { padding-left: 20px; }
    .indent-prepaid-sub { padding-left: 45px; margin-top: 4px; }

    /* Name Grid Styling */
    .char-grid-container {
        display: flex;
        width: 100%;
        margin-top: 5px;
        border-left: 1px solid #000;
    }

    .char-cell {
        flex: 1;
        height: 18px;
        border: 1px solid #000;
        border-left: none;
        text-align: center;
        line-height: 18px;
        font-size: 10px;
        font-weight: bold;
    }

    .photo-area {
        width: 100px;
        height: 100px;
        border: 1px solid #000;
        text-align: center;
        vertical-align: middle !important;
        font-size: 9px;
        color: #555;
    }

    .dotted-line {
        border-top: 1px dotted #000;
        margin: 10px 0;
        width: 100%;
    }

    /* Print Logic */
    @media print {
        .page-break { page-break-after: always; }
        @page { size: A4 portrait; margin: 10mm; }
        .lbp-document { width: 100%; }
    }

    /* Terms Page Styling */
    .terms-content {
        padding: 10px;
        font-size: 10px;
    }
    .terms-content ol li {
        margin-bottom: 7px;
        text-align: justify;
    }
</style>

<div class="portrait page-break" style="font-family: Arial, sans-serif; font-size: 10px; line-height: 1.2; padding: 30px; color: #333;">
        <table class="lbp-table" style="border:none !important;">
            <tr>
                <td style="border:none; width: 8%;">
                    <img src="https://www.landbank.com/storage/uploads/images/library/1756895609-landbank-logo-icon-website-1000x1000-2025-10-02-2dad0843-1000x996/1756895609-landbank-logo-icon-website-1000x1000-2025-10-02-2dad0843-1000x996-2025-10-07-9ebfa90b.webp" alt="LBP" style="height:45px;" onerror="this.style.visibility='hidden'">
                </td>
                <td style="border:none; width: 25%; vertical-align: upper;">
                    <span style="font-size: 9px;">LAND BANK OF THE PHILIPPINES</span><br>
                    Branch: <span class="input-underline" style="width:100px;"></span>
                </td>
                <td class="center bold" style="border:none; width: 50%; font-size: 11px; vertical-align: middle;">
                    LAND BANK CASH CARD ENROLLMENT FORM
                </td>
                <td class="right" style="border:none; width: 20%; vertical-align: middle;">
                    Date: <span class="input-underline" style="width:80px;"></span>
                </td>
            </tr>
        </table>

        <table class="lbp-table">
            <tr class="section-label">
                <td colspan="4">Please check the type of card being enrolled:</td>
            </tr>
            <tr>
                <td style="width: 22%;">
                    <span class="box"></span> Cash Card
                    <div class="indent-card-type">
                        <span class="box"></span> Individual<br>
                        <span class="box"></span> Institution
                    </div>
                </td>
                <td colspan="3">
                    <div style="display: flex; gap: 50px; align-items: center;">
                        <span><span class="box"></span> Prepaid Card</span>
                        <span><span><span><span class="circle"></span> Individual</span>
                        <span><span><span><span class="circle"></span> Institution</span>
                    </div>
                    <div class="indent-prepaid-sub">
                        <span class="box"></span> Regular (CUP/JCB/Master Card/Others, pls specify <span class="line" style="width:80px;"></span>)<br>
                        <span class="box"></span> Gift Card (CUP/JCB/Master Card/Others, pls specify <span class="line" style="width:80px;"></span>)
                    </div>
                </td>
            </tr>
        </table>

        <table class="lbp-table">
            <tr class="section-header"><td colspan="2" style="text-align: center; vertical-align: middle;>Purchaser’s Information</td></tr>
            <tr>
                <td width="55%">Purchaser’s Name:<br><b style="font-size: 10px;">DEPARTMENT OF SOCIAL WELFARE AND DEVELOPMENT (DSWD)</b></td>
                <td>Existing Account: Yes <span class="box"></span> No <span class="box"></span>
                <br>If yes, pls specify Acct. No/s: <span class="input-underline" style="width:100px;"></span>
                <br>Cash Card Number/s:<span class="input-underline" style="width:140px;"></span></td>
            </tr>
        </table>

        <table class="lbp-table">
            <tr class="section-header"><td colspan="5" style="text-align:left; font-size:9px; padding-left:10px;">ADDITIONAL INFORMATION FOR WALK-IN INDIVIDUAL PURCHASER, AND CARDHOLDER OF INSTITUTIONAL PURCHASER:</td></tr>
            <tr>
                <td colspan="4">Cardholder’s Name (Applicable only for Gift Card purchased by an Institutional Customer):<br><b style="font-size: 10px;">${fullDisplayName}</b></td>
                <td width="110px">Gender:<br><b>${row.new_gender}</b></td>
            </tr>
            <tr>
                <td colspan="3">Permanent Address:<br><b>${row.new_brgy}, ${row.new_municipality}, ${row.new_province}, ${row.new_region}</b></td>
                <td width="80px">Zip Code:<br> </td>
                <td rowspan="3" class="photo-area">2" x 2"<br>PHOTO</td>
            </tr>
            <tr>
                <td colspan="3">Present Address:<br><b>${row.new_brgy}, ${row.new_municipality}, ${row.new_province}, ${row.new_region}</b></td>
                <td>Zip Code:<br> </td>
            </tr>
            <tr>
                <td>Place of Birth:<br><b>${row.email}</b></td>
                <td>Date of Birth:<br><b>${formattedBDate}</b></td>
                <td>Nationality:<br><b>FILIPINO</b></td>
                <td>Mother’s Maiden Name:<br><strong>${row.mmn}</strong></td>
            </tr>
            <tr>
                <td>Type of ID Presented:<br><b>01 DSWD-4Ps ID</b></td>
                <td>ID Number Presented:<br><b>${row.HHID}</b></td>
                <td>Profession:<br><b>N/A</b></td>
                <td>Source of Fund:<br><b>99</b></td>
                <td>TIN:<br>N/A</td>
            </tr>
        </table>
        <table class="lbp-table">
                    <tr>
                        <td colspan="1">Name of Employer/Company/Business/School:<br><b>DSWD</b></td>
                        <td colspan="1">Contact Number/s (home/office/mobile):<br><b>8-931-81-01</b></td>
                        <td colspan="1">Gross Salary: <b>1</b></td>
                    </tr>
                    <tr class="section-header"><td colspan="3" class="center bold">Cardholder’s Information</td></tr>
                    <tr>
                        <td width="40%">Cardholder’s Name:<br><b>${fullDisplayName}</b></td>
                        <td width="30%">Contact Number:<br><b>8-931-81-01</b></td>
                        <td width="30%">Date of Birth:<br><b>${formattedBDate}</b></td>
                    </tr>
                    <tr>
                        <td>Permanent Address:<br><b>${row.new_brgy}, ${row.new_municipality}, ${row.new_province}, ${row.new_region}</b></td>
                        <td>Zip Code:<br></td>
                        <td>Relationship with the Purchaser:<br><b></b></td>
                    </tr>
                    <tr>
                        <td>Present Address:<br><b>${row.new_brgy}, ${row.new_municipality}, ${row.new_province}, ${row.new_region}</b></td>
                        <td>Zip Code:<br></td>
                        <td><br></td>
                    </tr>
                </table>
        <table class="lbp-table">
            <tr>
                <td style="padding: 10px; text-align:center;">
                    Name to Appear on the Card (Maximum 26 characters):
                    <div class="char-grid-container">${charBoxes}</div>
                </td>
            </tr>
        </table>
        
        <!-- PAYMENT -->
         <table class="lbp-table">
                    <tr>
                        <td width="50%">
                            Amount of Fees/Charges to be paid:<br>
                            P <span class="input-underline" style="width:150px;"></span><br>
                            (Initial Cost of the Card)
                        </td>
                        <td>
                            Mode of Payment:<br>
                            <span class="box"></span> Cash <span class="box"></span> Debit from account<br>
                            Acct. No. <span class="input-underline" style="width:150px;"></span>
                        </td>
                    </tr>
                </table>

                <!-- SIGNATURE SECTION -->
        <table class="lbp-table">
                    <tr>
                        <td colspan="2" style="border-bottom: none; padding-top: 10px;">
                            I/We hereby certify that the above information is true and correct:
                        </td>
                    </tr>
                    <tr>
                        <td class="center" style="height:55px; vertical-align: bottom; border-top: none; border-right: none;">
                            <span style="border-bottom: 1px solid #000; width: 280px; display: inline-block;"></span><br>
                            Signature Over Printed Name<br>
                            of Purchaser/Applicant/Authorized Signatory
                        </td>
                        <td class="center" style="height:55px; vertical-align: bottom; border-top: none; border-left: none;">
                            <span style="border-bottom: 1px solid #000; width: 280px; display: inline-block;"><b>MARI-FLOR A. DOLLAGA - LIBANG</b></span><br>
                            Signature Over Printed Name<br>
                            of Purchaser/Applicant/Authorized Signatory
                        </td>
                    </tr>
                </table>

                <!-- BANK USE -->
        <table class="lbp-table">
                    <tr class="section-header"><td colspan="3" class="center bold">FOR BANK’S USE ONLY</td></tr>
                    <tr class="center">
                        <td width="33%">
                            Processed by:<br><br><br>
                            <span style="border-bottom: 1px solid #000; width: 180px; display: inline-block;"></span><br>
                            Customer Associate/NAC<br>
                            Date: <span style="border-bottom: 1px solid #000; width: 100px; display: inline-block;"></span>
                        </td>
                        <td width="33%">
                            Checked by:<br><br><br>
                            <span style="border-bottom: 1px solid #000; width: 180px; display: inline-block;"></span><br>
                            BOO/BSO<br>
                            Date: <span style="border-bottom: 1px solid #000; width: 100px; display: inline-block;"></span>
                        </td>
                        <td width="33%">
                            Approved by:<br><br><br>
                            <span style="border-bottom: 1px solid #000; width: 180px; display: inline-block;"></span><br>
                            Branch Head<br>
                            Date: <span style="border-bottom: 1px solid #000; width: 100px; display: inline-block;"></span>
                        </td>
                    </tr>
                </table>

                <div class="dotted-line"></div>

                <!-- CLAIM STUB -->
        <table class="lbp-table">
                    <tr class="section-header"><td colspan="4" class="center bold">CASH CARD/PIN MAILER CLAIM STUB</td></tr>
                    <tr>
                        <td>Card Number:<br> </td>
                        <td>Card Holder’s Name:<br><b>${fullDisplayName}</b></td>
                        <td>Purchaser’s Name:<br><b>DSWD</b></td>
                        <td>Date: </td>
                    </tr>
                    <tr class="center">
                        <td style="vertical-align: bottom;">
                            Cash Card Release by:<br><br><br>
                            <span style="border-bottom: 1px solid #000; width: 140px; display: inline-block;"></span><br>
                            Card Custodian<br>
                            Date: <span style="border-bottom: 1px solid #000; width: 100px; display: inline-block;"></span>
                        </td>
                        <td style="vertical-align: bottom;">
                            PIN Mailer Released by:<br><br><br>
                            <span style="border-bottom: 1px solid #000; width: 140px; display: inline-block;"></span><br>
                            PIN Mailer Custodian<br>
                            Date: <span style="border-bottom: 1px solid #000; width: 100px; display: inline-block;"></span>
                        </td>
                        <td style="vertical-align: bottom;">
                            Approved for Release:<br><br><br>
                            <span style="border-bottom: 1px solid #000; width: 140px; display: inline-block;"></span><br>
                            Branch Head/BOO/BSO<br>
                            Date: <span style="border-bottom: 1px solid #000; width: 100px; display: inline-block;"></span>
                        </td>
                        <td style="vertical-align: bottom;">
                            Card/PIN Mailer Received by:<br><br><br>
                            <span style="border-bottom: 1px solid #000; width: 100px; display: inline-block;"></span><br>
                            Signature Over Printed Name<br>
                            of Purchaser/Cardholder
                        </td>
                    </tr>
                    <tr>
                        <td colspan="4" style="font-size: 8.5px; line-height: 1.2;">
                            <b>Reminders:</b><br>
                            - You may claim your Cash Card after seven (7) days for Metro Manila Branches, and 15 days for Provincial Branches<br>
                            - Unclaimed Cash Card/PIN Mailer shall be perforated after 120 calendar days (for CCT)/30 calendar days (regular) for issuance/re-issuance<br>
                            - Please sign your Cash Card immediately<br>
                        </td>
                    </tr>
                    <div style="margin-top: 8px; font-size: 6px;">Validation Print (if debited from deposit account):</div>
                </table>
            </div>
            </div>

    <div class="portrait page-break" style="font-family: Arial, sans-serif; font-size: 10px; line-height: 1.2; padding: 30px; color: #333;">
    <h3 style="text-align: center;">TERMS AND CONDITIONS</h3>
    <br>
    <div style="padding-left: 10px;">
       <ol start="1" style="margin: 0; padding-left: 20px;">
            <li><strong>The Card.</strong> LANDBANK Cash Card is a preloaded card and debit card, respectively that functions as an ATM Card which is not linked to any bank account. </li>
            <li><strong>Card Value.</strong> The stored value in the Cash (DEBIT) Card is expressed in Philippine currency. The Card shall only be redeemed at face value and shall not earn interest or rewards and other similar incentives convertible to cash, or be purchased at a discount.<br>
            <i>Ang halaga ng Pisong nasa card ay ang halaga na maaring gamiting pambili o pambayad. Hindi ito maaring kumita ng interes, reward o incentive na maaring ipalit sa cash o mabili ng may discount.</i>
            </li>
            <li><strong>Validity and Renewal.</strong>Unless earlier terminated by LANDBANK or returned by the cardholder, the Card is valid from date of issuance and shall end on the fifth year. The cardholder may request for a new card by visiting his/her branch of account subject to existing policies on client identification. If no request of renewal/issuance of new card upon expiration and the card value becomes zero, the card shall be closed. Renewal/issuance request at the branch of account/card purchase shall be subject to banking policies. Approval thereof shall, in all cases, be at the sole discretion of LANDBANK.</strong> LANDBANK Cash Card is a preloaded card and debit card, respectively that functions as an ATM Card which is not linked to any bank account. </li>
            <li><strong>Point of Sale. </strong>The card is honored in any establishment where the card brand is accepted. LANDBANK shall not be liable to the cardholder if, for any reason, the card is not honored. Likewise, LANDBANK shall not be liable for any unauthorized or fraudulent utilization of the Card.</li>
            <li><strong>Withdrawals. The cardholder can withdraw from any LANDBANK or Megalink, BancNet member bank’s ATM. Ang cardholder ay maaaring mag-withdraw sa ATM ng LANDBANK, o sa ATM ng BancNet o Megalink member bank. </strong></li>
            <li><strong>Loss of the Card.</strong>The cardholder is responsible for the card PIN’s confidentiality. In case of loss/theft, the cardholder shall immediately call LANDBANK (phone banking or branch account) to report the loss/theft and immediately request for a new card at the Branch of Account with corresponding fee. LANDBANK will endeavor to block transactions after the report. However, any loss due to withdrawal/purchase/transfer of funds using any lost/stolen LANDBANK Card prior to receipt of request for blocking lost/stolen card by the Bank shall be for the cardholder’s account.<br>
            <i>Ang cardholder ay may pananagutan sa kanyang PIN. Kung mawala o manakaw ang card, kinakailangang itawag agad ng cardholder sa LANDBANK Branch o Customer Care Center. Oras na matanggap ng LANDBANK ang tawag, agarang iba-block ang anumang transaksyon para sa Card na ito. Hindi pananagutan ng LANDBANK kung sakaling nagamit ang card bago ito naireport na nawala o nanakaw. Ang pagpapalit ng bagong card ay may karampatang service fees.</i>
            </li>
            <li><strong>Replacement of Card.</strong>LANDBANK will replace a card with inherent defect in the magnetic stripe at no cost if reported within thirty (30) days upon receipt of the card. Replacement due to loss/theft, wear and tear shall be subject to replacement fee for a new card. The cardholder must surrender the damaged card or submit an affidavit of loss. The replacement card may be claimed after five (5) banking days from receipt of the request and compliance with requirements.</li>
            <li><strong>Service Charges and Other Fees.</strong>LBP may increase or impose additional charges/fees in providing this service. The cardholder agrees to pay the increase and/or additional charges/fees that may be imposed in the future.</li>
            <li><strong>Perforation or Unclaimed Card.</strong>A card that remains unclaimed ninety (90) calendar days from date of receipt by the Destination Branch shall be perforated for security reasons. Purchase of a new card shall be required.</li>
            <li><strong>Limitations on Liability.</strong>LANDBANK is not liable for any loss or damage of whatever nature in connection with the use of the card such as, but not limited to, the following instances:
                <ul style="list-style-type: none; padding-left: 15px;">
                    <li>a.	Disruption, failure or delay relating to or in connection with the ATM and Point-of-Sale (POS) functions of the card due to circumstances beyond the control of LANDBANK;</li>
                    <li>b.	Fortuitous events and force majeure such as, but not limited to, prolonged power outages, breakdown of computers and communication facilities, typhoons, floods, public disturbances and other similar or related cases;</li>
                    <li>c.	Loss or damage which the cardholder may suffer arising out of any unauthorized utilization of the card due to theft or disclosure of PIN or violation of other measures with or without the cardholder’s participation.</li>
                    <li>d.	Inaccurate, incomplete or delayed information received due to disruption or failure of any communications facilities used for the card; and</li>
                    <li>e.	Indirect, incidental or consequential loss, loss of profit or damage that the cardholder may suffer or has suffered by reason of the use or failure/inability to use the card under the term hereof.</li>
                </ul>
            </li>
            <li><strong>Cardholder Complaints</strong>Any complaint regarding the Card and/or transactions using the card shall be communicated through the LBP’s Customer Care Hotline 405-7000 (National Capital Region) or 1-800-10-405-7000 (pldt toll free number) or its servicing branch. In case of dispute, submit to LBP branch dully accomplished Client Complaint Form (CCF).<br>
            <i>Sa anumang kaukulang reklamo o katanungan tungkol sa card at sa pag gamit nito ay maaring makipag-ugnayan sa LANDBANK LBP’s Customer Care Hotline 405-7000 (National Capital Regiion) or 1-800-10-405-7000 (PLDT Domestic Toll Free Number) o sa branch kung saan ito galling. Kung sakaling may problema kinakailangang mag padala sa LBP Branch ng Client Complaint Form (CCF).</i>
            </li>
            <li><strong>Insurance.</strong>THE CASH CARD FUND IS NOT INSURED WITH PDIC.</li>
            <li><strong>Escheat.</strong>Laws on unclaimed balances apply.</li>
            <li><strong>Rules and regulations.</strong> The cardholder agrees to be bound by the rules, regulations and official issuances applicable to this service now existing or which may hereinafter be issued, as well as, such other terms and conditions governing the use of this service.</li>
            <li><strong>Agreement to the Terms and Conditions.</strong>The cardholder’s signature herein or the cardholder’s receipt of the card from the purchaser constitutes the cardholder’s agreement to the above terms and conditions.</li>
            <p style="font-weight:bold; text-align:center; margin-bottom:15px;">WAIVER</p>
            <p style="text-align: justify; margin-bottom: 15px;">
                The undersigned as beneficiary hereby consents that the Land Bank of the Philippines (LBP) may disclose to DSWD the balance on my cash card as may from time to time be requested in order to ensure transparency that I am receiving the full amount of my grant at the appropriate time and facilitate efficiency and effectiveness of the program.
            </p>
            <p style="text-align: justify; margin-bottom: 15px;">
                The undersigned hereby waives whatever right he/she has on the LBP arising from latter’s disclosure of information being herein consented.
            </p>
            <p style="text-align: justify; margin-bottom: 15px;"><i>
                Ang lumagda, bilang isang benepisyaryo, ay nagbibigay ng pahintulot sa Land Bank of the Philippines (LANDBANK) na ilahad ang balanse ng aking Cash Card sa DSWD sa oras na ito ay hingiin nito, upang masiguro ng kinauukulan na natatanggap ko ang buong halaga ng aking grant sa tamang oras, at mapangasiwaan ang kahusayan at pagiging epektibo ng programa.
            </i>
            </p>
            <p style="text-align: justify; margin-bottom: 15px;"><i>
                Pinawawalang bisa ng lumagda sa ilalim nito ang anumang karapatan na mayroon siya laban sa LANDBANK patungkol sa paglalahad ng impormasyon na napagkasunduan dito.
            </i>
            </p>
        </ol>
    </div>
    <div class="signature-section" style="display: flex; align-items: flex-end; width: 100%; font-family: Arial, sans-serif; font-size: 10px; margin-top: 50px;">
    
    <div style="flex: 1; display: flex; align-items: baseline;">
        <span style="white-space: nowrap; margin-right: 5px;">Signature Over Printed Name:</span>
        <div style="flex-grow: 1; border-bottom: 1px solid black; position: relative;">
            <div class="seal" style="position: absolute; right: -25px; top: -45px; width: 50px; height: 50px; text-transform: uppercase;">
                <svg viewBox="0 0 100 100" style="width: 100%; height: 100%;">
                    <path id="circlePath" d="M 50, 50 m -37, 0 a 37,37 0 1,1 74,0 a 37,37 0 1,1 -74,0" fill="transparent" />
                    <text font-size="9" font-weight="bold">
                        <textPath xlink:href="#circlePath" letter-spacing="2">
                             • SIGNATURE VERIFIED • SIGNATURE VERIFIED  
                        </textPath>
                    </text>
                </svg>
            </div>
        </div>
    </div>

    <div style="width: 30%; display: flex; align-items: baseline; margin-left: 40px;">
        <span style="margin-right: 5px;">Date:</span>
        <div style="flex-grow: 1; border-bottom: 1px solid black;"></div>
    </div>

</div>

</div>
`;
}

function generateOath(row) {
    const today = new Date(row.date_modified);
    const day = today.getDate();
    const year = today.getFullYear();
    const monthName = today.toLocaleString('en-US', { month: 'long' });
    const rolesMap = {
        "1": "Admin Aide - IV",
        "2": "MRB",
        "3": "Municipal Link",
        "4": "Social Welfare Assistant",
        "5": "Provincial Link",
        "6": "Social Welfare Officer - III",
        "7": "Grievance Officer",
        "8": "Compliance Verification Officer",
        "9": "Beneficiary Data Officer",
        "10": "Division Chief",
        "11": "Monitoring and Evaluation Officer",
        "admin": "Admin"
    };
    
    const modifiedByRoleName = rolesMap[row.modified_by_role] || row.modified_by_role || '';
    
    return `
    <div class="portrait page-break" style="font-family: Arial, sans-serif; font-size: 11.5px; line-height: 1.2; padding: 30px; color: #333;">
    
    <table class="header-table" style="width: 100%; border-collapse: collapse; border: none; margin-bottom: 10px;">
        <tr>
            <td style="width: 25%; border: none !important; padding: 0;">
                <img src="https://www.dswd.gov.ph/wp-content/uploads/2025/05/dswd-with-bp-logo-1.png" style="height: 70px;">
            </td>
            <td style="width: 15%; border: none !important; padding: 0;">
                <img src="https://upload.wikimedia.org/wikipedia/commons/9/9a/4ps-logo.png" style="height: 50px;">
            </td>
            <td style="text-align: center; border: none !important; vertical-align: middle;">
                <h1 style="margin: 0; font-size: 20px; font-weight: bold;">Oath of Commitment</h1>
                <p style="margin: 0; font-weight: bold; font-size: 11px;">Panunumpa para sa pagtataguyod sa edukasyon, kalusugan at nutrisyon, at pag-unlad ng Pamilya</p>
                <p style="margin: 0; font-size: 9px;">Ver 2026-001</p>
            </td>
        </tr>
    </table>
    <table style="width: 100%; border-radius: 5px; margin-bottom: 15px;">
        <tr>
            <td style="border: 1px solid black; padding: 4px; width: 30%; font-weight: bold;">Beneficiary ID No.</td>
            <td style="border: 1px solid black; padding: 4px;">${row.HHID}</td>
        </tr>
        <tr>
            <td style="border: 1px solid black; padding: 4px; font-weight: bold;">Pangalan ng Pinuno ng Pamilya</td>
            <td style="border: 1px solid black; padding: 4px; text-transform: uppercase;"><strong>${row.new_lname}, ${row.new_fname} ${row.new_mname || ''} ${row.new_ename || ''}</strong></td>
        </tr>
        <tr>
            <td style="border: 1px solid black; padding: 4px; font-weight: bold;">Bilang/Sitio/Purok</td>
            <td style="border: 1px solid black; padding: 4px;"></td>
        </tr>
        <tr>
            <td style="border: 1px solid black; padding: 4px; font-weight: bold;">Barangay</td>
            <td style="border: 1px solid black; padding: 4px;">${row.new_brgy}</td>
        </tr>
        <tr>
            <td style="border: 1px solid black; padding: 4px; font-weight: bold;">Lungsod/Munisipyo</td>
            <td style="border: 1px solid black; padding: 4px;">${row.new_municipality}</td>
        </tr>
        <tr>
            <td style="border: 1px solid black; padding: 4px; font-weight: bold;">Lalawigan</td>
            <td style="border: 1px solid black; padding: 4px;">${row.new_province}</td>
        </tr>
    </table>
    <p style="text-align: justify; margin-bottom: 15px; font-size: 11.5px;">
        Ako si <u><strong>&nbsp;&nbsp;${row.new_fname} ${row.new_mname} ${row.new_lname} ${row.new_ename}&nbsp;&nbsp;</strong></u>, ay nanunumpa na gagawin ang lahat ng mga sumusunod na <strong>responsibilidad at tungkulin bilang benepisyaryo</strong> ng Pantawid Pamilyang Pilipino Program (4Ps):
    </p>

    <div style="padding-left: 10px; font-size: 11.5px;">
        <p style="margin: 5px 0; font-weight: bold;">Kalusugan at Nutrisyon</p>
        <ol style="margin: 0; padding-left: 20px;">
            <li>Ipagbigay-alam sa DSWD ang sinumang buntis na miyembro ng aming pamilya at tiyaking sila ay:
                <ul style="list-style-type: none; padding-left: 15px;">
                    <li>1.1. Magpa-prenatal check-up sa isang health facility upang mapakinabangan ang mga programa at serbisyo para sa mga nagbubuntis at sanggol nito ayon sa itinakdang schedule.</li>
                    <li>1.2. Manganak sa isang health facility sa ilalim ng pangangalaga ng isang propesyonal na health worker.</li>
                    <li>1.3. Magpa-postnatal check-up sa isang health facility ayon sa itinakdang schedule.</li>
                </ul>
            </li>
            <li>Ipagbigay-alam sa DSWD ang mga bagong panganak na sanggol sa aming pamilya at lahat ng batang limang (5) taong gulang pababa at tiyaking sila ay:</li>
            <li>Ipagbigay-alam sa DSWD ang lahat ng batang nasa edad isa (1) hanggang labing apat (14) na taong gulang at tiyaking sila ay makatanggap ng deworming pills dalawang (2) beses sa isang taon o ayon sa itinakdang schedule.</li>
        </ol>

        <p style="margin: 10px 0 5px 0; font-weight: bold;">Edukasyon</p>
        <ol start="4" style="margin: 0; padding-left: 20px;">
            <li>Tiyakin na ang lahat ng batang tatlo (3) hanggang apat (4) na taong gulang ay naka-enroll sa Early Childhood Care and Development/Neighborhood Play o preschool at mapanatili na hindi bababa sa 85% ang buwanang bilang ng araw na ipinasok sa paaralan.</li>
            <li>Tiyakin na ang lahat ng batang lima (5) hanggang labing walong (18) taong gulang ay naka-enroll sa elementarya o high school at mapanatili na hindi bababa sa 85% ang buwanang bilang ng araw na ipinasok sa paaralan.</li>
        </ol>

        <p style="margin: 10px 0 5px 0; font-weight: bold;">Family Development Session (FDS)</p>
        <ol start="6" style="margin: 0; padding-left: 20px;">
            <li>Aktibong dadalo at makikibahagi sa buwanang FDS o ibang mga gawaing katumbas nito. Titiyakin ko rin ang aktibong sabayang pagdalo at pakikilahok naming mag-asawa o partner sa mga session tungkol sa responsible parenthood, family planning, at gender sensitivity at iba pang kaugnay na paksa na makakatulong sa pag unlad ng aming pamilya.</li>
        </ol>
        <p style="margin: 10px 0 5px 0; font-weight: bold;">Iba Pang Mga Responsibilidad at Tungkulin</p>
        <ol start="7" style="margin: 0; padding-left: 20px;">
            <li>Isusumite ayon sa itinakdang schedule ang mga dokumentong lehitimo at tunay na kinakailangan ng DSWD para sa pagsubaybay ng pagsunod (compliance monitoring) at pagbibigay ng bagong impormasyon tungkol sa mga miyembro ng pamilya.</li>
            <li>Ipagbigay-alam agad sa DSWD tuwing may:
                <ul style="list-style-type: none; padding-left: 15px;">
                    <li>a. Pagbabago sa komposisyon ng aming pamilya tulad ng bagong miyembro ng pamilya o bagong pagbubuntis, o kung may miyembro ng pamilya na umalis, humiwalay, o hindi na kasama sa iisang tahanan.</li>
                    <li>b. Pagbabago sa paaralang pinapasukan ng mga bata at school ID, Learner Reference Number (LRN), antas o baitang, at iba pang mga impormasyong may kinalaman sa edukasyon na maaaring kailanganin ng programa.</li>
                    <li>c. Lilipat ng tahanan ang buong pamilya.</li>
                </ul>
            </li>
            <li>Itala sa talaarawan ang aking mga natutunan sa FDS at ibahagi sa aking pamilya at komunidad ang mga natutunan sa FDS.</li>
            <li>Sagutan ang Talaan ng Pagbabago at Pag-unlad, alinsunod sa mga patakaran at layunin ng programa.</li>
            <li>Makikilahok ako sa DSWD para sa data collection o administrasyon ng Social Welfare and Development Indicator (SWDI) Tool at iba pang pagsasaliksik na nangangailangan ng aking pakikilahok. Titiyakin ko rin na tama at kumpleto ang impormasyon na aking ibibigay.</li>
            <li>Titiyakin na makuha/ma-withdraw ang cash grants ayon sa itinakdang oras at magiging responsable ako sa paggamit nito para sa edukasyon, kalusugan at nutrisyon at iba pang pangunahing pangangailangan ng aking pamilya.</li>
            <li>Makikipagtulungan sa aking City/Municipal Link (C/ML)/Case Manager sa pagtupad sa mga napagkasunduan plano para sa pag-unlad ng aking pamilya.</li>
        </ol>
    </div>

    <div style="text-align: center; font-size: 8px; font-weight: bold; margin-top: 20px; border-top: 1px solid #ccc; padding-top: 5px;">
        PAALALA: ANG DOKUMENTONG ITO AY PAG-AARI NG DSWD AT HINDI IPINAGBIBILI.
    </div>
</div>


<div class="portrait page-break" style="font-family: Arial, sans-serif; font-size:11.5px; line-height: 1.2; padding: 30px; color: #333;">

    <div style="padding-left: 10px;" font-size: 11.5px;>
       <ol start="14" style="margin: 0; padding-left: 20px;">
            <li>Hindi mangungulekta ng kahit anumang kontribusyon mula sa kapwa ko benepisyaryo para sa programa.</li>
            <li>Hindi magiging bahagi at ipagbibigay alam ko sa aming Parent Leader, C/ML, o sa mga kinauukulan ang anumang mapagsamantalang gawain na makakaapekto sa kapwa ko benepisyaryo at sa programa.</li>
            <li>Makipag-ugnayan at makilahok sa mga gawaing pangkomunidad gaya ng community assemblies, community organizing, earthquake drills, Gulayan sa Barangay, at sa mga konsultasyon na may kinalaman sa pagpapaunlad ng kagalingan o antas ng aming pamumuhay.</li>
            <li>Ipagbigay-alam sa aming Parent Leader, C/ML, DSWD, PNP o sa aming barangay ang anumang uri ng karahasan o pang-aabuso (pisikal, sekswal, emosyonal, at pinansyal) na nagaganap sa isang pamilya.</li>
            <li>Isauli ang anumang sobrang cash grants na natanggap, kahit ako ay hindi na miyembro ng programa, kung ito ay dulot ng maling impormasyon, hindi pag-uulat ng pagbabago sa pamilya, o hindi pagsunod sa patakaran ng programa, at makikipagtulungan sa DSWD sa validation at recovery ng naturang sobrang benepisyo.</li>
            <li>Sumunod sa iba pang mga alituntunin ng Republic Act 11310, o 4Ps Act at sa Implementing Rules at Regulations nito, at iba pang mga patakaran ng programa.</li>
        </ol>
    </div>
    <p style="text-align: justify; margin-bottom: 10px;">
        Nauunawaan ko na kapag ang aming pamilya ay naabot na ang Level 3 – Self-Sufficient sa SWDI, o ang pinakamataas na antas ng 
        pamumuhay, kami ay opisyal nang magtatapos sa programa at patuloy na magsusumikap upang panatilihin at pagyamanin ang aming kaunlaran.
    </p>
    <p style="text-align: justify; margin-bottom: 10px;">
        Nauunawan at sinasang-ayunan ko na ang hindi pagsunod sa mga responsibilidad at tungkulin na may kinalaman sa edukasyon, kalusugan at nutrisyon, at FDS ay mangangahulugan na:
    </p>
    <div style="padding-left: 10px;">
       <ol start="1" style="margin: 0; padding-left: 20px;">
            <li>Hindi ko matatanggap ang cash grant sa <strong>unang dalawang (2) buwan nang</strong> hindi pagtupad sa mga responsibilidad at tungkulin
            ko sa programa at makatatanggap ako ng written o verbal warning mula sa DSWD. Sumasang-ayon din ako na kasama ang
            aking pamilya na makipagtulungan sa aming C/ML upang masuri ang mga hadlang na nagdudulot ng hindi namin pagtupad sa
            mga alintuntunin ng programa. Lubos kong naiiintindihan na ako, katuwang ang aking pamilya, ang siyang dapat na manguna
            sa pagpaplano at paghanap ng pamamaraan at solusyon sa mga matutukoy na hadlang.
            </li>
            <li>Ako ay matatanggal sa programa <strong> matapos ang isang (1) taon</strong> nang hindi pagtupad sa mga responsibilidad at tungkulin ng
            programa at pagkatanggap ng pormal na liham mula sa DSWD.
            </li>
        </ol>
    </div>
    <p style="text-align: justify; margin-bottom: 10px;">
        Akin ding nuunawaan na maari kaming matanggal sa programa sa mga sumusunod pang mga dahilan:
    </p>
    <div style="padding-left: 10px;">
       <ol start="1" style="margin: 0; padding-left: 20px;">
            <li>Kapag ang huling miyembro ng aming pamilya ay umabot ng ng labing siyam (19) na taong gulang o nakapagtapos ng ng high school, alin man ang mauna</li>
            <li>Boluntaryong pag-waive mula sa programa;</li>
            <li>Pagsusugal; pagsasangla ng cash cards, IDs, at mga kaugnay na dokumentong; at paggamit ng ipinagbabawal na gamot;</li>
            <li>Pagbigay ng maling datos at impormasyon tungkol sa aming pamilya, lalo na kapag may layuning mandaya o manlamang sa matatanggap na cash grants;</li>
            <li>Paglabag o hindi pagsunod sa iba pang mga responsibilidad at obligasyon na itinakda ng pamahalaan sa ilalim ng programa, kabilang ang mga patakaran sa pagkuha at paggamit ng cash cards; o</li>
            <li>Kapag ang aking pamilya ay hindi na kabilang sa listahan ng poor at near-poor na mga pamilya ayon sa Community-Based Monitoring System ng Philippine Statistics Authority.</li>
        </ol>
    </div>
    <br>
    <div style="padding-left: 10px;">
    <div style="border: 1.5px solid black; border-radius: 40px; padding: 25px 40px; margin-bottom: 20px; line-height: 1.2; font-size: 11.5px;">
        <p style="text-align: center; font-weight: bold; margin-top: -35px; background: white; width: fit-content; margin-left: auto; margin-right: auto; padding: 0 10px;">
            Pahintulot (Consent) para sa DSWD 
        </p>
        
        <p style="text-align: justify; margin-bottom: 15px;">Binibigyan ko ng pahintulot ang DSWD na:</p>
        <ul style="list-style-type: none; padding-left: 20px; text-align: justify; margin-bottom: 0px;">
            <li style="margin-bottom: 4px;">Gamitin at iproseso ang mga personal na datos at iba pang mga impormasyong tungkol sa aming sambahayan para sa implementasyon ng programa, pagsasagawa ng polisiya, <i>statistics</i>, at pagsasaliksik.</li>
            <li style="margin-bottom: 4px;">Ibahagi ng DSWD sa iba pang mga ahensiya ng gobyerno ang mga personal na datos at iba pang mga impormasyong tungkol sa aming sambahayan para gamitin sa mga programa at serbisyong may kinalaman sa pagpapaunlad ng aming kagalingan o antas ng pamumuhay.</li>
            <li style="margin-bottom: 4px;">Isara ang <i>cash card/savings</i> account kapag hindi nagkaroon ng transaksyon sa loob ng dalawampu't apat (24) na buwan mula sa pagdeposito ng <i>cash grants</i> upang maibalik ito ng DSWD sa Bureau of Treasury.</li>
            <li style="margin-bottom: 4px;">Bawasan o i-<i>withhold</i>, kung kinakailangan, ang <i>cash grants</i> sakaling mapapatunayang labis ang halagang natanggap mula sa programa o hindi na ako kwalipikadong makatanggap ng <i>cash grants</i> mula sa programa; at </li>
            <li style="margin-bottom: 0px;">Idokumento sa litrato at bidyo at ilathala ng DSWD ang aming mga karanasan, tagumpay, at iba pang mga gawain at pangyayari sa aming sambahayan na magbibigay ng inspirasyon sa mga nakararami.</li>
        </ul>
    </div>

    <p style="text-align: justify; line-height: 1.2; font-size: 11.5px; margin-bottom: 10px;">
        Ang panunumpang ito ay aking pinagtitibay ngayong <strong>${day} ng ${monthName} taong ${year}<strong/> sa <strong>${row.new_municipality || ''}<strong/> bilang benepisyaryo ng Pantawid Pamilyang Pilipino Program at para sa anumang mga layunin na maaaring paggamitan nito.
    </p>
    
    <table class="header-table" style="width: 100%; font-weight: normal; border-collapse: collapse; border: none; margin-bottom: 10px; color:#000000; font-size: 11.5px !important;">
        <tr>
            <td style="width: 50%; border: none !important; padding: 0;">
            Benepisyaryo:
            </td>
            <td style="width: 50%; border: none !important; padding: 0;">
            Kawani ng DSWD:
            </td>
        </tr>
        <tr><td style="width: 50%; border: none !important; padding: 0;"></td>
        <td style="width: 50%; border: none !important; padding: 0;"></td>
        </tr>
        <tr style="margin-top:30px;">
            <td style="width: 50%; border: none !important; padding: 0;">
            <span class="input-underline" style="width:250px;"><strong>${row.new_lname}, ${row.new_fname} ${row.new_mname || ''} ${row.new_ename || ''}</strong></span>
            </td>
            <td style="width: 50%; border: none !important; padding: 0;">
            <span class="input-underline" style="width:250px;"><strong>${row.modified_by_name || ''}</strong></span>
            </td>
        </tr>
        <tr>
            <td style="width: 50%; border: none !important; padding: 0;">
            Pangalan at Lagda 
            </td>
            <td style="width: 50%; border: none !important; padding: 0;">
            Pangalan at Lagda 
            </td>
        </tr>
        <tr>
            <td style="width: 50%; border: none !important; padding: 0;">
            Family ID No. ${row.HHID}
            </td>
            <td style="width: 50%; border: none !important; padding: 0;">
            Posisyon at ID No. ${modifiedByRoleName} | ${row.modified_by_id || ''}
            </td>
        </tr>
    </table>
    

    <div style="text-align: center; font-size: 8px; font-weight: bold; margin-top: 20px; border-top: 1px solid #ccc; padding-top: 5px;">
        PAALALA: ANG DOKUMENTONG ITO AY PAG-AARI NG DSWD AT HINDI IPINAGBIBILI.
    </div>
</div>
    `;
}


// Export CSV

async function exportCSVChild() {
    try {
        const res = await fetch('api/export_children_sqlite.php');

        if (!res.ok) {
            throw new Error('Server error');
        }

        const data = await res.json();

        console.log("DATA:", data);

        if (!data.length) {
            return showToast('No data to export!','info');
        }

        const headers = [
            'new_region','new_province','new_municipality','new_brgy','HHID',
            'child_fname','child_mname','child_lname','child_ext',
            'birth_date','grade','school',
            'hh_set','recom','dup_ref','status','remarks'
        ];

        const escapeCSV = (val) => {
            return `"${String(val ?? '').replace(/"/g, '""')}"`;
        };

        const csvRows = [];

        csvRows.push(headers.join(','));

        for (const row of data) {
            const csvRow = [
                escapeCSV(row.new_region),
                escapeCSV(row.new_province),
                escapeCSV(row.new_municipality),
                escapeCSV(row.new_brgy),
                escapeCSV(row.HHID),
                escapeCSV(row.child_fname),
                escapeCSV(row.child_mname),
                escapeCSV(row.child_lname),
                escapeCSV(row.child_ext),
                escapeCSV(row.birth_date),
                escapeCSV(row.grade),
                escapeCSV(row.school),
                escapeCSV(row.hh_set),
                escapeCSV(row.recom),
                escapeCSV(row.dup_ref),
                escapeCSV(row.val_status),
                escapeCSV(row.remarks),
            ];

            csvRows.push(csvRow.join(','));
        }

        const blob = new Blob(
            [csvRows.join('\n')],
            { type: 'text/csv;charset=utf-8;' }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.download = `hh_children_${Date.now()}.csv`;

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(url);

        showToast('CSV exported successfully!','success');

    } catch (err) {
        console.error('EXPORT ERROR:', err);
        showToast('Failed to export CSV!','error');
    }
}

async function exportCSVGrantee() {
    try {

        showToast('Preparing CSV export...', 'info');

        const res = await fetch('api/export_grantee_sqlite.php');

        if (!res.ok) {
            throw new Error('Server error');
        }

        // Receive the CSV file from PHP
        const blob = await res.blob();

        if (blob.size === 0) {
            showToast('No data to export!', 'info');
            return;
        }

        const url = window.URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `hh_grantee_${new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')}.csv`;

        document.body.appendChild(a);
        a.click();
        a.remove();

        window.URL.revokeObjectURL(url);

        showToast('CSV exported successfully!', 'success');

    } catch (err) {
        console.error(err);
        showToast('Failed to export CSV!', 'error');
    }
}


async function exportCSVUsers() {
    try {
        const res = await fetch('api/export_users.php');

        if (!res.ok) {
            throw new Error('Server error');
        }

        const data = await res.json();

        console.log("DATA:", data);

        if (!data.length) {
            return showToast('No data to export!','info');
        }
        
        const statusMap = {
            0: 'Inactive',
            1: 'Active',
            2: 'For Approval'
        };
        
        const roleMap = {
        "1": "Admin Aide - IV",
        "2": "MRB",
        "3": "Municipal Link",
        "4": "Social Welfare Assistant",
        "5": "Provincial Link",
        "6": "Social Welfare Officer - III",
        "7": "Grievance Officer",
        "8": "Compliance Verification Officer",
        "9": "Beneficiary Data Officer",
        "10": "Division Chief",
        "11": "Monitoring and Evaluation Officer",
        "admin": "Admin"
        };
        
        const officeMap = {
        "1": "Agusan del Norte",
        "2": "Agusan del Sur",
        "3": "Dinagat Islands",
        "4": "Surigao del Norte",
        "5": "Surigao del Sur",
        "0": "Regional Program Management Office"
        };
        
        const headers = [
            'emp_id',
            'username',
            'password',
            'fullname',
            'birth_date',
            'sex',
            'role',
            'office',
            'municipality',
            'status'
        ];

        const escapeCSV = (val) => {
            return `"${String(val ?? '').replace(/"/g, '""')}"`;
        };

        const csvRows = [];

        csvRows.push(headers.join(','));

        for (const row of data) {
            const csvRow = [
                escapeCSV(row.emp_id),
                escapeCSV(row.username),
                escapeCSV(row.password),
                escapeCSV(row.fullname),
                escapeCSV(row.birth_date),
                escapeCSV(row.sex),
                escapeCSV(row.role),
                escapeCSV(row.office),
                escapeCSV(row.municipality),
                escapeCSV(row.status),
            ];

            csvRows.push(csvRow.join(','));
        }

        const blob = new Blob(
            [csvRows.join('\n')],
            { type: 'text/csv;charset=utf-8;' }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.download = `suyam_users_${Date.now()}.csv`;

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(url);

        showToast('CSV exported successfully!','success');

    } catch (err) {
        console.error('EXPORT ERROR:', err);
        showToast('Failed to export CSV!','error');
    }
}


// Characters to block universally
const forbiddenPattern = /[;\"`']/g;

document.addEventListener('keydown', function (e) {
    if (e.target.matches('input, textarea')) {
        if (forbiddenPattern.test(e.key)) {
            e.preventDefault(); 
        }
    }
});

document.addEventListener('paste', function (e) {
    if (e.target.matches('input, textarea')) {
        const paste = (e.clipboardData || window.clipboardData).getData('text');
        if (forbiddenPattern.test(paste)) {
            e.preventDefault(); 
            const clean = paste.replace(forbiddenPattern, '');
            document.execCommand('insertText', false, clean);
        }
    }
});

document.addEventListener('input', function (e) {
    if (e.target.matches('input, textarea')) {
        const clean = e.target.value.replace(forbiddenPattern, '');
        if (e.target.value !== clean) {
            e.target.value = clean;
        }
    }
});


document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(
      'input[type="text"]:is(:not(#sign-emp-name):not(#username):not(#password))'
    )
    .forEach(el => {
      el.addEventListener('input', function () {
        this.value = this.value.toUpperCase();
      });
    });
});