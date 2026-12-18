/*
 * =========================================
 * RHS SMM — ADMIN PANEL JAVASCRIPT
 * =========================================
 */

/*
 * =========================================
 * ADMIN HEADERS
 * =========================================
 */

function adminHeaders() {
  const adminId = localStorage.getItem("rhs_admin_id") || "";

  return {
    "Content-Type": "application/json",
    "x-admin-id": adminId
  };
}

/*
 * =========================================
 * API HELPER
 * =========================================
 */

async function adminApi(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...adminHeaders(),
      ...(options.headers || {})
    }
  });

  let data = {};

  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new Error(
      data.error ||
      data.message ||
      `Request failed (${response.status})`
    );
  }

  return data;
}

/*
 * =========================================
 * ESCAPE HTML
 * =========================================
 */

function escapeAdmin(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/*
 * =========================================
 * ADMIN LOGIN
 * =========================================
 */

async function adminLogin(event) {
  if (event) {
    event.preventDefault();
  }

  const emailInput = document.getElementById("adminEmail");
  const passwordInput = document.getElementById("adminPassword");
  const message = document.getElementById("adminLoginMessage");

  const email = emailInput ? emailInput.value.trim() : "";
  const password = passwordInput ? passwordInput.value : "";

  if (!email || !password) {
    if (message) {
      message.textContent = "Please enter email and password.";
    }
    return;
  }

  if (message) {
    message.textContent = "Logging in...";
  }

  try {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        email,
        password
      })
    });

    let data = {};

    try {
      data = await response.json();
    } catch {
      data = {};
    }

    if (!response.ok) {
      throw new Error(
        data.error ||
        data.message ||
        "Admin login failed."
      );
    }

    const returnedAdminId =
      data.admin_id ||
      data.id ||
      (data.admin && data.admin.id) ||
      (data.user && data.user.id);

    if (!returnedAdminId) {
      throw new Error(
        "Admin login succeeded but no admin ID was returned."
      );
    }

    localStorage.setItem(
      "rhs_admin_id",
      String(returnedAdminId)
    );

    if (message) {
      message.textContent =
        "Login successful. Loading...";
    }

    window.location.href = "/admin.html";

  } catch (error) {
    console.error("Admin login error:", error);

    if (message) {
      message.textContent =
        error.message ||
        "Admin login failed.";
    }
  }
}

/*
 * =========================================
 * LOGOUT
 * =========================================
 */

function adminLogout() {
  localStorage.removeItem("rhs_admin_id");
  window.location.href = "/admin.html";
}

/*
 * =========================================
 * CHECK ADMIN
 * =========================================
 */

async function checkAdmin() {
  const adminId =
    localStorage.getItem("rhs_admin_id");

  if (!adminId) {
    showAdminLogin();
    return false;
  }

  try {
    await adminApi("/api/admin/stats");

    showAdminPanel();

    return true;

  } catch (error) {
    console.error(
      "Admin check failed:",
      error
    );

    localStorage.removeItem("rhs_admin_id");

    showAdminLogin();

    return false;
  }
}

/*
 * =========================================
 * SHOW LOGIN
 * =========================================
 */

function showAdminLogin() {
  const loginPanel =
    document.getElementById(
      "adminLoginPanel"
    );

  const adminPanel =
    document.getElementById(
      "adminPanel"
    );

  if (loginPanel) {
    loginPanel.style.display = "";
  }

  if (adminPanel) {
    adminPanel.style.display = "none";
  }
}

/*
 * =========================================
 * SHOW ADMIN PANEL
 * =========================================
 */

function showAdminPanel() {
  const loginPanel =
    document.getElementById(
      "adminLoginPanel"
    );

  const adminPanel =
    document.getElementById(
      "adminPanel"
    );

  if (loginPanel) {
    loginPanel.style.display = "none";
  }

  if (adminPanel) {
    adminPanel.style.display = "";
  }
}

/*
 * =========================================
 * LOAD STATS
 * =========================================
 */

async function loadStats() {
  try {
    const data =
      await adminApi("/api/admin/stats");

    const users =
      document.getElementById("users");

    const orders =
      document.getElementById("orders");

    const pendingOrders =
      document.getElementById("pendingOrders");

    const pendingDeposits =
      document.getElementById(
        "pendingDeposits"
      );

    const openTickets =
      document.getElementById(
        "openTickets"
      );

    if (users) {
      users.textContent =
        data.users ??
        data.totalUsers ??
        0;
    }

    if (orders) {
      orders.textContent =
        data.orders ??
        data.totalOrders ??
        0;
    }

    if (pendingOrders) {
      pendingOrders.textContent =
        data.pendingOrders ?? 0;
    }

    if (pendingDeposits) {
      pendingDeposits.textContent =
        data.pendingDeposits ?? 0;
    }

    if (openTickets) {
      openTickets.textContent =
        data.openTickets ?? 0;
    }

  } catch (error) {
    console.error(
      "Could not load stats:",
      error
    );
  }
}

/*
 * =========================================
 * CUSTOMER MANAGEMENT
 * =========================================
 */

let adminCustomers = [];
let customerActionId = "";
let customerActionType = "";

/*
 * =========================================
 * LOAD CUSTOMERS
 * =========================================
 */

async function loadAdminCustomers() {
  const container =
    document.getElementById(
      "adminCustomers"
    );

  if (!container) {
    return;
  }

  container.innerHTML =
    `<div class="customer-empty">
      Loading customers...
    </div>`;

  try {
    const data =
      await adminApi(
        "/api/admin/customers"
      );

    adminCustomers =
      Array.isArray(data.customers)
        ? data.customers
        : Array.isArray(data)
          ? data
          : [];

    renderAdminCustomers();

  } catch (error) {
    console.error(
      "Could not load customers:",
      error
    );

    container.innerHTML =
      `<div class="customer-empty">
        ${escapeAdmin(
          error.message ||
          "Could not load customers."
        )}
      </div>`;
  }
}

/*
 * =========================================
 * RENDER CUSTOMERS
 * =========================================
 */

function renderAdminCustomers() {
  const container =
    document.getElementById(
      "adminCustomers"
    );

  if (!container) {
    return;
  }

  const searchInput =
    document.getElementById(
      "customerSearch"
    );

  const search =
    searchInput
      ? searchInput.value
          .trim()
          .toLowerCase()
      : "";

  const filtered =
    adminCustomers.filter(
      customer => {
        if (!search) {
          return true;
        }

        const id =
          String(
            customer.id || ""
          ).toLowerCase();

        const name =
          String(
            customer.name || ""
          ).toLowerCase();

        const email =
          String(
            customer.email || ""
          ).toLowerCase();

        return (
          id.includes(search) ||
          name.includes(search) ||
          email.includes(search)
        );
      }
    );

  const count =
    document.getElementById(
      "customerCount"
    );

  if (count) {
    count.textContent =
      `Customers: ${filtered.length}`;
  }

  if (!filtered.length) {
    container.innerHTML =
      `<div class="customer-empty">
        ${
          search
            ? "No customers match your search."
            : "No customers found."
        }
      </div>`;

    return;
  }

  container.innerHTML =
    filtered.map(customer => {
      const id =
        customer.id || "";

      const name =
        customer.name ||
        "Unnamed Customer";

      const email =
        customer.email ||
        "No email";

      const balance =
        Number(
          customer.balance || 0
        );

      const status =
        customer.status ||
        "active";

      const active =
        status === "active";

      const created =
        customer.created_at ||
        "";

      return `
        <div class="customer-card">

          <div class="customer-top">

            <div>

              <div class="customer-name">
                ${escapeAdmin(name)}
              </div>

              <div class="customer-email">
                ${escapeAdmin(email)}
              </div>

              <div class="customer-id">
                Customer ID:
                ${escapeAdmin(id)}
              </div>

            </div>

            <span class="
              customer-status
              ${active ? "active" : "blocked"}
            ">
              ${active ? "● ACTIVE" : "● BLOCKED"}
            </span>

          </div>

          <div class="customer-info-grid">

            <div class="customer-info-box">

              <div class="customer-info-label">
                Balance
              </div>

              <div class="
                customer-info-value
                customer-balance
              ">
                ৳${balance.toFixed(2)}
              </div>

            </div>

            <div class="customer-info-box">

              <div class="customer-info-label">
                Account Status
              </div>

              <div class="customer-info-value">
                ${active ? "Active" : "Blocked"}
              </div>

            </div>

            <div class="customer-info-box">

              <div class="customer-info-label">
                Joined
              </div>

              <div class="customer-info-value">
                ${escapeAdmin(
                  created || "—"
                )}
              </div>

            </div>

          </div>

          <div class="customer-actions">

            <button
              type="button"
              class="customer-action-btn success"
              onclick="openCustomerAction('${escapeAdmin(id)}', 'add')"
            >
              + Add Funds
            </button>

            <button
              type="button"
              class="customer-action-btn"
              onclick="openCustomerAction('${escapeAdmin(id)}', 'reduce')"
            >
              − Reduce Funds
            </button>

            ${
              active
                ? `
                  <button
                    type="button"
                    class="customer-action-btn danger"
                    onclick="changeCustomerStatus('${escapeAdmin(id)}', 'blocked')"
                  >
                    🔒 Block
                  </button>
                `
                : `
                  <button
                    type="button"
                    class="customer-action-btn success"
                    onclick="changeCustomerStatus('${escapeAdmin(id)}', 'active')"
                  >
                    ✓ Unblock
                  </button>
                `
            }

            <button
              type="button"
              class="customer-action-btn"
              onclick="openCustomerAction('${escapeAdmin(id)}', 'password')"
            >
              🔑 Reset Password
            </button>

          </div>

        </div>
      `;
    }).join("");
}

/*
 * =========================================
 * CUSTOMER SEARCH
 * =========================================
 */

function initializeCustomerManager() {
  const search =
    document.getElementById(
      "customerSearch"
    );

  if (!search) {
    return;
  }

  search.addEventListener(
    "input",
    renderAdminCustomers
  );
}

/*
 * =========================================
 * FIND CUSTOMER
 * =========================================
 */

function findAdminCustomer(customerId) {
  return adminCustomers.find(
    customer =>
      String(customer.id) ===
      String(customerId)
  );
}

/*
 * =========================================
 * OPEN CUSTOMER ACTION
 * =========================================
 */

function openCustomerAction(
  customerId,
  action
) {
  const customer =
    findAdminCustomer(customerId);

  if (!customer) {
    alert("Customer not found.");
    return;
  }

  customerActionId =
    String(customerId);

  customerActionType =
    String(action);

  const modal =
    document.getElementById(
      "customerModal"
    );

  const title =
    document.getElementById(
      "customerModalTitle"
    );

  const description =
    document.getElementById(
      "customerModalDescription"
    );

  const amountGroup =
    document.getElementById(
      "customerAmountGroup"
    );

  const passwordGroup =
    document.getElementById(
      "customerPasswordGroup"
    );

  const amountInput =
    document.getElementById(
      "customerAmount"
    );

  const passwordInput =
    document.getElementById(
      "customerNewPassword"
    );

  const message =
    document.getElementById(
      "customerModalMessage"
    );

  const confirmButton =
    document.getElementById(
      "customerModalConfirm"
    );

  if (amountInput) {
    amountInput.value = "";
  }

  if (passwordInput) {
    passwordInput.value = "";
  }

  if (message) {
    message.textContent = "";
  }

  if (amountGroup) {
    amountGroup.style.display =
      action === "password"
        ? "none"
        : "";
  }

  if (passwordGroup) {
    passwordGroup.style.display =
      action === "password"
        ? ""
        : "none";
  }

  if (action === "add") {
    if (title) {
      title.textContent =
        "Add Funds";
    }

    if (description) {
      description.textContent =
        `Add balance to ${
          customer.name ||
          "this customer"
        }.`;
    }

    if (confirmButton) {
      confirmButton.textContent =
        "Add Funds";
    }
  }

  if (action === "reduce") {
    if (title) {
      title.textContent =
        "Reduce Funds";
    }

    if (description) {
      description.textContent =
        `Current balance: ৳${Number(
          customer.balance || 0
        ).toFixed(2)}`;
    }

    if (confirmButton) {
      confirmButton.textContent =
        "Reduce Funds";
    }
  }

  if (action === "password") {
    if (title) {
      title.textContent =
        "Reset Customer Password";
    }

    if (description) {
      description.textContent =
        `Set a new password for ${
          customer.name ||
          "this customer"
        }.`;
    }

    if (confirmButton) {
      confirmButton.textContent =
        "Set New Password";
    }
  }

  if (modal) {
    modal.classList.add("show");
  }
}

/*
 * =========================================
 * CLOSE CUSTOMER MODAL
 * =========================================
 */

function closeCustomerModal() {
  const modal =
    document.getElementById(
      "customerModal"
    );

  if (modal) {
    modal.classList.remove("show");
  }

  customerActionId = "";
  customerActionType = "";
}

/*
 * =========================================
 * CUSTOMER FUNDS
 * =========================================
 */

async function submitCustomerFunds() {
  const amountInput =
    document.getElementById(
      "customerAmount"
    );

  const message =
    document.getElementById(
      "customerModalMessage"
    );

  const amount =
    amountInput
      ? Number(amountInput.value)
      : 0;

  if (
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    if (message) {
      message.textContent =
        "Please enter a valid amount.";
    }

    return;
  }

  if (
    customerActionType !== "add" &&
    customerActionType !== "reduce"
  ) {
    return;
  }

  const customer =
    findAdminCustomer(
      customerActionId
    );

  if (!customer) {
    if (message) {
      message.textContent =
        "Customer not found.";
    }

    return;
  }

  if (
    customerActionType ===
    "reduce"
  ) {
    const balance =
      Number(
        customer.balance || 0
      );

    if (amount > balance) {
      if (message) {
        message.textContent =
          `Cannot reduce more than the current balance of ৳${balance.toFixed(2)}.`;
      }

      return;
    }
  }

  if (message) {
    message.textContent =
      customerActionType === "add"
        ? "Adding funds..."
        : "Reducing funds...";
  }

  try {
    const data =
      await adminApi(
        "/api/admin/customers/funds",
        {
          method: "POST",
          body: JSON.stringify({
            id: customerActionId,
            action: customerActionType,
            amount
          })
        }
      );

    const updated =
      data.customer ||
      data.user ||
      null;

    if (message) {
      if (updated) {
        message.textContent =
          `Success. New balance: ৳${Number(
            updated.balance || 0
          ).toFixed(2)}`;
      } else {
        message.textContent =
          "Customer balance updated successfully.";
      }
    }

    await loadAdminCustomers();
    await loadStats();

    setTimeout(
      closeCustomerModal,
      700
    );

  } catch (error) {
    console.error(
      "Customer funds error:",
      error
    );

    if (message) {
      message.textContent =
        error.message ||
        "Could not update customer balance.";
    }
  }
}

/*
 * =========================================
 * CUSTOMER PASSWORD
 * =========================================
 */

async function submitCustomerPassword() {
  const passwordInput =
    document.getElementById(
      "customerNewPassword"
    );

  const message =
    document.getElementById(
      "customerModalMessage"
    );

  const password =
    passwordInput
      ? passwordInput.value
      : "";

  if (password.length < 6) {
    if (message) {
      message.textContent =
        "Password must be at least 6 characters.";
    }

    return;
  }

  if (message) {
    message.textContent =
      "Updating password...";
  }

  try {
    await adminApi(
      "/api/admin/customers/password",
      {
        method: "POST",
        body: JSON.stringify({
          id: customerActionId,
          password
        })
      }
    );

    if (message) {
      message.textContent =
        "Customer password changed successfully.";
    }

    if (passwordInput) {
      passwordInput.value = "";
    }

    setTimeout(
      closeCustomerModal,
      700
    );

  } catch (error) {
    console.error(
      "Customer password error:",
      error
    );

    if (message) {
      message.textContent =
        error.message ||
        "Could not change customer password.";
    }
  }
}

/*
 * =========================================
 * CUSTOMER STATUS
 * =========================================
 */

async function changeCustomerStatus(
  customerId,
  newStatus
) {
  const customer =
    findAdminCustomer(customerId);

  if (!customer) {
    alert("Customer not found.");
    return;
  }

  const isBlocking =
    newStatus === "blocked";

  const customerName =
    customer.name ||
    customer.email ||
    "this customer";

  const confirmed =
    confirm(
      isBlocking
        ? `Are you sure you want to block "${customerName}"?`
        : `Are you sure you want to unblock "${customerName}"?`
    );

  if (!confirmed) {
    return;
  }

  try {
    await adminApi(
      "/api/admin/customers/status",
      {
        method: "POST",
        body: JSON.stringify({
          id: customerId,
          status: newStatus
        })
      }
    );

    await loadAdminCustomers();
    await loadStats();

    alert(
      isBlocking
        ? "Customer blocked successfully."
        : "Customer unblocked successfully."
    );

  } catch (error) {
    console.error(
      "Customer status error:",
      error
    );

    alert(
      error.message ||
      "Could not update customer status."
    );
  }
}

/*
 * =========================================
 * CUSTOMER MODAL
 * =========================================
 */

function initializeCustomerModal() {
  const button =
    document.getElementById(
      "customerModalConfirm"
    );

  if (!button) {
    return;
  }

  button.addEventListener(
    "click",
    async function() {
      if (
        customerActionType === "add" ||
        customerActionType === "reduce"
      ) {
        await submitCustomerFunds();
        return;
      }

      if (
        customerActionType === "password"
      ) {
        await submitCustomerPassword();
      }
    }
  );
}

/*
 * =========================================
 * SERVICE MANAGEMENT
 * =========================================
 */

let adminServices = [];

/*
 * LOAD SERVICES
 */

async function loadAdminServices() {
  const container =
    document.getElementById(
      "adminServices"
    );

  if (!container) {
    return;
  }

  container.innerHTML =
    `<div class="card">
      <p>Loading services...</p>
    </div>`;

  try {
    const data =
      await adminApi(
        "/api/admin/services"
      );

    adminServices =
      Array.isArray(data.services)
        ? data.services
        : [];

    renderAdminServices();

  } catch (error) {
    console.error(
      "Could not load services:",
      error
    );

    container.innerHTML =
      `<div class="card">
        <p>
          ${escapeAdmin(
            error.message
          )}
        </p>
      </div>`;
  }
}

/*
 * RENDER SERVICES
 */

function renderAdminServices() {
  const container =
    document.getElementById(
      "adminServices"
    );

  if (!container) {
    return;
  }

  if (!adminServices.length) {
    container.innerHTML =
      `<div class="card">
        <h3>No services yet</h3>
        <p>
          Add your first service using
          the form above.
        </p>
      </div>`;

    return;
  }

  container.innerHTML =
    adminServices.map(service => {
      const active =
        Number(service.active) === 1;

      const price =
        Number(
          service.price_per_1000 || 0
        );

      return `
        <div
          class="card"
          style="
            margin-bottom:14px;
            border:1px solid
              ${
                active
                  ? "rgba(46,204,113,.25)"
                  : "rgba(231,76,60,.25)"
              };
          "
        >

          <div
            style="
              display:flex;
              justify-content:space-between;
              align-items:flex-start;
              gap:12px;
              flex-wrap:wrap;
            "
          >

            <div>

              <div
                style="
                  font-size:12px;
                  opacity:.65;
                  margin-bottom:5px;
                "
              >
                ${escapeAdmin(
                  service.category
                )}
              </div>

              <h3 style="margin:0 0 5px;">
                ${escapeAdmin(
                  service.name
                )}
              </h3>

              <div
                style="
                  font-size:13px;
                  opacity:.75;
                "
              >
                ${escapeAdmin(
                  service.description ||
                  "No description"
                )}
              </div>

            </div>

            <span
              style="
                padding:6px 10px;
                border-radius:20px;
                font-size:12px;
                font-weight:700;
              "
            >
              ${
                active
                  ? "ACTIVE"
                  : "INACTIVE"
              }
            </span>

          </div>

          <div
            style="
              display:grid;
              grid-template-columns:
                repeat(
                  auto-fit,
                  minmax(120px,1fr)
                );
              gap:10px;
              margin-top:15px;
            "
          >

            <div>
              <small>
                Price / 1000
              </small>

              <strong>
                ৳${price.toFixed(2)}
              </strong>
            </div>

            <div>
              <small>
                Minimum
              </small>

              <strong>
                ${escapeAdmin(
                  service.min_qty
                )}
              </strong>
            </div>

            <div>
              <small>
                Maximum
              </small>

              <strong>
                ${escapeAdmin(
                  service.max_qty
                )}
              </strong>
            </div>

          </div>

          <div
            style="
              display:flex;
              gap:8px;
              flex-wrap:wrap;
              margin-top:15px;
            "
          >

            <button
              class="btn"
              type="button"
              onclick="editService('${escapeAdmin(service.id)}')"
            >
              Edit
            </button>

            <button
              class="btn"
              type="button"
              onclick="toggleService('${escapeAdmin(service.id)}', ${active})"
            >
              ${
                active
                  ? "Deactivate"
                  : "Activate"
              }
            </button>

          </div>

        </div>
      `;
    }).join("");
}

/*
 * SERVICE FORM
 */

function resetServiceForm() {
  const form =
    document.getElementById(
      "serviceForm"
    );

  if (form) {
    form.reset();
  }

  const id =
    document.getElementById(
      "serviceId"
    );

  if (id) {
    id.value = "";
  }

  const active =
    document.getElementById(
      "serviceActive"
    );

  if (active) {
    active.value = "1";
  }

  const title =
    document.getElementById(
      "serviceFormTitle"
    );

  if (title) {
    title.textContent =
      "Add New Service";
  }

  const saveButton =
    document.getElementById(
      "serviceSaveButton"
    );

  if (saveButton) {
    saveButton.textContent =
      "Add Service";
  }

  const cancelButton =
    document.getElementById(
      "serviceCancelButton"
    );

  if (cancelButton) {
    cancelButton.style.display =
      "none";
  }

  const message =
    document.getElementById(
      "serviceMessage"
    );

  if (message) {
    message.textContent = "";
  }
}

/*
 * EDIT SERVICE
 */

function editService(serviceId) {
  const service =
    adminServices.find(
      item =>
        String(item.id) ===
        String(serviceId)
    );

  if (!service) {
    alert("Service not found.");
    return;
  }

  const setValue =
    (id, value) => {
      const element =
        document.getElementById(id);

      if (element) {
        element.value =
          value ?? "";
      }
    };

  setValue(
    "serviceId",
    service.id
  );

  setValue(
    "serviceCategory",
    service.category
  );

  setValue(
    "serviceName",
    service.name
  );

  setValue(
    "serviceDescription",
    service.description
  );

  setValue(
    "servicePrice",
    service.price_per_1000
  );

  setValue(
    "serviceMin",
    service.min_qty
  );

  setValue(
    "serviceMax",
    service.max_qty
  );

  setValue(
    "serviceActive",
    Number(service.active) === 1
      ? "1"
      : "0"
  );

  const title =
    document.getElementById(
      "serviceFormTitle"
    );

  if (title) {
    title.textContent =
      "Edit Service";
  }

  const saveButton =
    document.getElementById(
      "serviceSaveButton"
    );

  if (saveButton) {
    saveButton.textContent =
      "Update Service";
  }

  const cancelButton =
    document.getElementById(
      "serviceCancelButton"
    );

  if (cancelButton) {
    cancelButton.style.display =
      "";
  }

  const form =
    document.getElementById(
      "serviceForm"
    );

  if (form) {
    form.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }
}

/*
 * SAVE SERVICE
 */

async function saveService(event) {
  if (event) {
    event.preventDefault();
  }

  const get =
    id => {
      const element =
        document.getElementById(id);

      return element
        ? element.value.trim()
        : "";
    };

  const serviceId =
    get("serviceId");

  const category =
    get("serviceCategory");

  const name =
    get("serviceName");

  const description =
    get("serviceDescription");

  const price =
    Number(
      get("servicePrice")
    );

  const minQty =
    Number(
      get("serviceMin")
    );

  const maxQty =
    Number(
      get("serviceMax")
    );

  const activeElement =
    document.getElementById(
      "serviceActive"
    );

  const active =
    activeElement
      ? Number(
          activeElement.value
        ) === 1
      : true;

  const message =
    document.getElementById(
      "serviceMessage"
    );

  if (!category || !name) {
    if (message) {
      message.textContent =
        "Category and service name are required.";
    }

    return;
  }

  if (
    !Number.isFinite(price) ||
    price < 0
  ) {
    if (message) {
      message.textContent =
        "Please enter a valid price.";
    }

    return;
  }

  if (
    !Number.isInteger(minQty) ||
    !Number.isInteger(maxQty) ||
    minQty <= 0 ||
    maxQty < minQty
  ) {
    if (message) {
      message.textContent =
        "Please enter valid minimum and maximum quantities.";
    }

    return;
  }

  if (message) {
    message.textContent =
      serviceId
        ? "Updating service..."
        : "Adding service...";
  }

  try {
    if (serviceId) {
      await adminApi(
        "/api/admin/services/update",
        {
          method: "POST",
          body: JSON.stringify({
            id: serviceId,
            category,
            name,
            description,
            price_per_1000: price,
            min_qty: minQty,
            max_qty: maxQty,
            active
          })
        }
      );

      if (message) {
        message.textContent =
          "Service updated successfully.";
      }

    } else {
      await adminApi(
        "/api/admin/services/create",
        {
          method: "POST",
          body: JSON.stringify({
            category,
            name,
            description,
            price_per_1000: price,
            min_qty: minQty,
            max_qty: maxQty,
            active
          })
        }
      );

      if (message) {
        message.textContent =
          "Service added successfully.";
      }
    }

    await loadAdminServices();
    resetServiceForm();

  } catch (error) {
    console.error(
      "Service save error:",
      error
    );

    if (message) {
      message.textContent =
        error.message ||
        "Could not save service.";
    }
  }
}

/*
 * CANCEL EDIT
 */

function cancelServiceEdit() {
  resetServiceForm();
}

/*
 * ACTIVATE / DEACTIVATE SERVICE
 */

async function toggleService(
  serviceId,
  currentlyActive
) {
  const service =
    adminServices.find(
      item =>
        String(item.id) ===
        String(serviceId)
    );

  if (!service) {
    alert("Service not found.");
    return;
  }

  const newActive =
    !currentlyActive;

  const action =
    newActive
      ? "activate"
      : "deactivate";

  const confirmed =
    confirm(
      `Are you sure you want to ${action} "${service.name}"?`
    );

  if (!confirmed) {
    return;
  }

  try {
    await adminApi(
      "/api/admin/services/update",
      {
        method: "POST",
        body: JSON.stringify({
          id: service.id,
          category: service.category,
          name: service.name,
          description:
            service.description || "",
          price_per_1000:
            Number(
              service.price_per_1000
            ),
          min_qty:
            Number(
              service.min_qty
            ),
          max_qty:
            Number(
              service.max_qty
            ),
          active: newActive
        })
      }
    );

    await loadAdminServices();

  } catch (error) {
    alert(
      error.message ||
      "Could not update service."
    );
  }
}

/*
 * =========================================
 * LOAD ORDERS
 * =========================================
 */

async function loadAdminOrders() {
  const container =
    document.getElementById(
      "adminOrders"
    );

  if (!container) {
    return;
  }

  container.innerHTML =
    "<p>Loading orders...</p>";

  try {
    const data =
      await adminApi(
        "/api/admin/orders"
      );

    const orders =
      Array.isArray(data)
        ? data
        : (
            data.orders ||
            data.data ||
            []
          );

    if (!orders.length) {
      container.innerHTML =
        "<p>No orders found.</p>";
      return;
    }

    container.innerHTML =
      orders.map(order => {
        const id =
          order.id || "";

        const customer =
          order.customer ||
          order.name ||
          "Unknown";

        const email =
          order.email || "";

        const service =
          order.service_name ||
          order.service ||
          "Service";

        const link =
          order.link || "";

        const quantity =
          order.quantity ?? 0;

        const charge =
          Number(
            order.charge || 0
          );

        const status =
          order.status ||
          "pending";

        const created =
          order.created_at ||
          "";

        const selectId =
          `orderStatus-${id}`;

        return `
          <div
            class="card"
            style="margin-bottom:14px;"
          >

            <div
              style="
                display:flex;
                justify-content:space-between;
                gap:12px;
                flex-wrap:wrap;
              "
            >

              <div>

                <strong>
                  ${escapeAdmin(service)}
                </strong>

                <div
                  style="
                    font-size:13px;
                    opacity:.7;
                    margin-top:4px;
                  "
                >
                  Order ID:
                  ${escapeAdmin(id)}
                </div>

              </div>

              <span>
                ${escapeAdmin(status)}
              </span>

            </div>

            <hr>

            <p>
              <strong>Customer:</strong>
              ${escapeAdmin(customer)}
            </p>

            <p>
              <strong>Email:</strong>
              ${escapeAdmin(email)}
            </p>

            <p>
              <strong>Link:</strong>
              ${escapeAdmin(link)}
            </p>

            <p>
              <strong>Quantity:</strong>
              ${escapeAdmin(quantity)}
            </p>

            <p>
              <strong>Charge:</strong>
              ৳${charge.toFixed(2)}
            </p>

            <p>
              <strong>Date:</strong>
              ${escapeAdmin(created)}
            </p>

            <div
              style="
                display:flex;
                gap:8px;
                flex-wrap:wrap;
                margin-top:12px;
              "
            >

              <select
                id="${escapeAdmin(selectId)}"
              >

                <option
                  value="pending"
                  ${
                    status === "pending"
                      ? "selected"
                      : ""
                  }
                >
                  Pending
                </option>

                <option
                  value="processing"
                  ${
                    status === "processing"
                      ? "selected"
                      : ""
                  }
                >
                  Processing
                </option>

                <option
                  value="completed"
                  ${
                    status === "completed"
                      ? "selected"
                      : ""
                  }
                >
                  Completed
                </option>

                <option
                  value="cancelled"
                  ${
                    status === "cancelled"
                      ? "selected"
                      : ""
                  }
                >
                  Cancelled
                </option>

              </select>

              <button
                class="btn"
                type="button"
                onclick="updateOrderStatus('${escapeAdmin(id)}')"
              >
                Update Status
              </button>

            </div>

          </div>
        `;
      }).join("");

  } catch (error) {
    console.error(
      "Could not load orders:",
      error
    );

    container.innerHTML =
      `<p>
        ${escapeAdmin(
          error.message
        )}
      </p>`;
  }
}

/*
 * UPDATE ORDER STATUS
 */

async function updateOrderStatus(
  orderId
) {
  const select =
    document.getElementById(
      `orderStatus-${orderId}`
    );

  if (!select) {
    return;
  }

  const status =
    select.value;

  try {
    await adminApi(
      "/api/admin/orders/update",
      {
        method: "POST",
        body: JSON.stringify({
          id: orderId,
          status
        })
      }
    );

    alert(
      "Order status updated."
    );

    await loadAdminOrders();
    await loadStats();

  } catch (error) {
    alert(
      error.message ||
      "Could not update order."
    );
  }
}

/*
 * =========================================
 * LOAD DEPOSITS
 * =========================================
 */

async function loadDeposits() {
  const container =
    document.getElementById(
      "deposits"
    );

  if (!container) {
    return;
  }

  container.innerHTML =
    "<p>Loading deposits...</p>";

  try {
    const data =
      await adminApi(
        "/api/admin/deposits"
      );

    const deposits =
      Array.isArray(data)
        ? data
        : (
            data.deposits ||
            data.data ||
            []
          );

    if (!deposits.length) {
      container.innerHTML =
        "<p>No deposits found.</p>";
      return;
    }

    container.innerHTML =
      deposits.map(deposit => {
        const id =
          deposit.id || "";

        const customer =
          deposit.customer ||
          deposit.name ||
          "Unknown";

        const email =
          deposit.email || "";

        const method =
          deposit.method || "";

        const amount =
          Number(
            deposit.amount || 0
          );

        const txid =
          deposit.transaction_id ||
          deposit.txid ||
          "";

        const status =
          deposit.status ||
          "pending";

        const created =
          deposit.created_at ||
          "";

        return `
          <div
            class="card"
            style="margin-bottom:14px;"
          >

            <strong>
              ${escapeAdmin(method)}
            </strong>

            <p>
              <strong>Customer:</strong>
              ${escapeAdmin(customer)}
            </p>

            <p>
              <strong>Email:</strong>
              ${escapeAdmin(email)}
            </p>

            <p>
              <strong>Amount:</strong>
              ৳${amount.toFixed(2)}
            </p>

            <p>
              <strong>Transaction ID:</strong>
              ${escapeAdmin(txid)}
            </p>

            <p>
              <strong>Status:</strong>
              ${escapeAdmin(status)}
            </p>

            <p>
              <strong>Date:</strong>
              ${escapeAdmin(created)}
            </p>

            ${
              status === "pending"
                ? `
                  <div
                    style="
                      display:flex;
                      gap:8px;
                      flex-wrap:wrap;
                    "
                  >

                    <button
                      class="btn"
                      type="button"
                      onclick="reviewDeposit('${escapeAdmin(id)}', 'approved')"
                    >
                      Approve
                    </button>

                    <button
                      class="btn"
                      type="button"
                      onclick="reviewDeposit('${escapeAdmin(id)}', 'rejected')"
                    >
                      Reject
                    </button>

                  </div>
                `
                : ""
            }

          </div>
        `;
      }).join("");

  } catch (error) {
    console.error(
      "Could not load deposits:",
      error
    );

    container.innerHTML =
      `<p>
        ${escapeAdmin(
          error.message
        )}
      </p>`;
  }
}

/*
 * REVIEW DEPOSIT
 */

async function reviewDeposit(
  depositId,
  status
) {
  try {
    await adminApi(
      "/api/admin/deposits/review",
      {
        method: "POST",
        body: JSON.stringify({
          id: depositId,
          status
        })
      }
    );

    alert(
      status === "approved"
        ? "Deposit approved."
        : "Deposit rejected."
    );

    await loadDeposits();
    await loadStats();

  } catch (error) {
    alert(
      error.message ||
      "Could not review deposit."
    );
  }
}

/*
 * =========================================
 * LOAD SUPPORT TICKETS
 * =========================================
 */

async function loadTickets() {
  const container =
    document.getElementById(
      "adminTickets"
    );

  if (!container) {
    return;
  }

  container.innerHTML =
    "<p>Loading tickets...</p>";

  try {
    const data =
      await adminApi(
        "/api/admin/tickets"
      );

    const tickets =
      Array.isArray(data)
        ? data
        : (
            data.tickets ||
            data.data ||
            []
          );

    if (!tickets.length) {
      container.innerHTML =
        "<p>No support tickets found.</p>";
      return;
    }

    container.innerHTML =
      tickets.map(ticket => {
        const id =
          ticket.id || "";

        const customer =
          ticket.customer ||
          ticket.name ||
          "Unknown";

        const email =
          ticket.email || "";

        const subject =
          ticket.subject || "";

        const message =
          ticket.message || "";

        const reply =
          ticket.admin_reply || "";

        const status =
          ticket.status ||
          "open";

        const replyId =
          `reply-${id}`;

        return `
          <div
            class="card"
            style="margin-bottom:14px;"
          >

            <strong>
              ${escapeAdmin(subject)}
            </strong>

            <p>
              <strong>Customer:</strong>
              ${escapeAdmin(customer)}
            </p>

            <p>
              <strong>Email:</strong>
              ${escapeAdmin(email)}
            </p>

            <p>
              <strong>Message:</strong>
              <br>
              ${escapeAdmin(message)}
            </p>

            ${
              reply
                ? `
                  <p>
                    <strong>Admin Reply:</strong>
                    <br>
                    ${escapeAdmin(reply)}
                  </p>
                `
                : ""
            }

            <p>
              <strong>Status:</strong>
              ${escapeAdmin(status)}
            </p>

            <textarea
              id="${escapeAdmin(replyId)}"
              placeholder="Write admin reply..."
              rows="4"
              style="
                width:100%;
                margin-top:10px;
              "
            ></textarea>

            <button
              class="btn"
              type="button"
              onclick="replyToTicket('${escapeAdmin(id)}')"
              style="margin-top:8px;"
            >
              Send Reply
            </button>

          </div>
        `;
      }).join("");

  } catch (error) {
    console.error(
      "Could not load tickets:",
      error
    );

    container.innerHTML =
      `<p>
        ${escapeAdmin(
          error.message
        )}
      </p>`;
  }
}

/*
 * REPLY TO TICKET
 */

async function replyToTicket(
  ticketId
) {
  const textarea =
    document.getElementById(
      `reply-${ticketId}`
    );

  if (!textarea) {
    return;
  }

  const reply =
    textarea.value.trim();

  if (!reply) {
    alert(
      "Please write a reply."
    );
    return;
  }

  try {
    await adminApi(
      "/api/admin/tickets/reply",
      {
        method: "POST",
        body: JSON.stringify({
          id: ticketId,
          reply
        })
      }
    );

    alert("Reply sent.");

    await loadTickets();
    await loadStats();

  } catch (error) {
    alert(
      error.message ||
      "Could not send reply."
    );
  }
}

/*
 * =========================================
 * PAYMENT SETTINGS
 * =========================================
 */

async function loadPaymentSettings() {
  try {
    const data =
      await adminApi(
        "/api/admin/payment-settings"
      );

    const settings =
      data.settings ||
      data;

    const map = {
      bkash_number: "bkashNumber",
      nagad_number: "nagadNumber",
      bangla_qr: "banglaQr",
      bank_name: "bankName",
      bank_account_name:
        "bankAccountName",
      bank_account_number:
        "bankAccountNumber",
      bank_branch: "bankBranch",
      bank_routing_number:
        "bankRoutingNumber"
    };

    Object.keys(map).forEach(
      key => {
        const element =
          document.getElementById(
            map[key]
          );

        if (element) {
          element.value =
            settings[key] || "";
        }
      }
    );

  } catch (error) {
    console.error(
      "Could not load payment settings:",
      error
    );
  }
}

/*
 * SAVE PAYMENT SETTINGS
 */

async function savePaymentSettings(
  event
) {
  if (event) {
    event.preventDefault();
  }

  const getValue =
    id => {
      const element =
        document.getElementById(id);

      return element
        ? element.value.trim()
        : "";
    };

  const payload = {
    bkash_number:
      getValue("bkashNumber"),

    nagad_number:
      getValue("nagadNumber"),

    bangla_qr:
      getValue("banglaQr"),

    bank_name:
      getValue("bankName"),

    bank_account_name:
      getValue("bankAccountName"),

    bank_account_number:
      getValue("bankAccountNumber"),

    bank_branch:
      getValue("bankBranch"),

    bank_routing_number:
      getValue("bankRoutingNumber")
  };

  const message =
    document.getElementById(
      "paymentSettingsMessage"
    );

  if (message) {
    message.textContent =
      "Saving...";
  }

  try {
    await adminApi(
      "/api/admin/payment-settings",
      {
        method: "POST",
        body: JSON.stringify(
          payload
        )
      }
    );

    if (message) {
      message.textContent =
        "Payment settings saved successfully.";
    }

  } catch (error) {
    if (message) {
      message.textContent =
        error.message ||
        "Could not save settings.";
    }
  }
}

/*
 * =========================================
 * INITIALIZE SERVICE MANAGER
 * =========================================
 */

function initializeServiceManager() {
  const form =
    document.getElementById(
      "serviceForm"
    );

  if (!form) {
    return;
  }

  form.addEventListener(
    "submit",
    saveService
  );

  const cancelButton =
    document.getElementById(
      "serviceCancelButton"
    );

  if (cancelButton) {
    cancelButton.addEventListener(
      "click",
      cancelServiceEdit
    );
  }

  resetServiceForm();
}

/*
 * =========================================
 * PAGE INITIALIZATION
 * =========================================
 */

document.addEventListener(
  "DOMContentLoaded",
  async function() {

    const loginForm =
      document.getElementById(
        "adminLoginForm"
      );

    if (loginForm) {
      loginForm.addEventListener(
        "submit",
        adminLogin
      );
    }

    const paymentForm =
      document.getElementById(
        "paymentSettingsForm"
      );

    if (paymentForm) {
      paymentForm.addEventListener(
        "submit",
        savePaymentSettings
      );
    }

    initializeServiceManager();

    initializeCustomerManager();

    initializeCustomerModal();

    const loggedIn =
      await checkAdmin();

    if (!loggedIn) {
      return;
    }

    await loadStats();

    await loadAdminCustomers();

    await loadAdminServices();

    await loadAdminOrders();

    await loadDeposits();

    await loadTickets();

    await loadPaymentSettings();
  }
);
