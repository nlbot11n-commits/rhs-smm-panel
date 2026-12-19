let adminCustomers = [];
let adminServices = [];
let adminMusic = [];

let customerActionId = null;
let customerActionType = null;

/* =========================================================
   ADMIN HELPERS
========================================================= */

function adminHeaders() {
  return {
    "Content-Type": "application/json",
    "x-admin-id": localStorage.getItem("rhs_admin_id") || ""
  };
}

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
      `Request failed (${response.status}).`
    );
  }

  return data;
}

function escapeAdmin(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function setAdminMessage(elementId, message, type = "") {
  const element = document.getElementById(elementId);

  if (!element) return;

  element.textContent = message || "";
  element.className = "message" + (type ? ` ${type}` : "");
}

/* =========================================================
   ADMIN LOGIN
========================================================= */

async function adminLogin(event) {
  if (event) {
    event.preventDefault();
  }

  const email =
    document.getElementById("adminEmail")?.value.trim();

  const password =
    document.getElementById("adminPassword")?.value || "";

  if (!email || !password) {
    setAdminMessage(
      "adminLoginMessage",
      "Enter your email and password.",
      "error"
    );
    return;
  }

  setAdminMessage(
    "adminLoginMessage",
    "Signing in..."
  );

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

    if (!data.admin_id) {
      throw new Error(
        "Admin login succeeded but no admin ID was returned."
      );
    }

    localStorage.setItem(
      "rhs_admin_id",
      data.admin_id
    );

    setAdminMessage(
      "adminLoginMessage",
      "Login successful.",
      "success"
    );

    await showAdminPanel();

    await loadDashboardData();

  } catch (error) {
    console.error("Admin login error:", error);

    setAdminMessage(
      "adminLoginMessage",
      error.message ||
      "Admin login failed.",
      "error"
    );
  }
}

window.adminLogin = adminLogin;

/* =========================================================
   ADMIN LOGOUT
========================================================= */

function adminLogout() {
  localStorage.removeItem("rhs_admin_id");
  location.reload();
}

window.adminLogout = adminLogout;

/* =========================================================
   ADMIN AUTH CHECK
========================================================= */

async function checkAdmin() {
  const adminId =
    localStorage.getItem("rhs_admin_id");

  if (!adminId) {
    showAdminLogin();
    return false;
  }

  try {
    const data =
      await adminApi("/api/admin/me");

    if (!data.admin) {
      showAdminLogin();
      return false;
    }

    await showAdminPanel();

    return true;

  } catch (error) {
    console.warn(
      "Admin check failed:",
      error
    );

    localStorage.removeItem(
      "rhs_admin_id"
    );

    showAdminLogin();

    return false;
  }
}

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
    loginPanel.style.display = "grid";
  }

  if (adminPanel) {
    adminPanel.style.display = "none";
  }
}

async function showAdminPanel() {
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
    adminPanel.style.display = "block";
  }
}

/* =========================================================
   LOAD ALL DASHBOARD DATA
========================================================= */

async function loadDashboardData() {
  await Promise.allSettled([
    loadStats(),
    loadAdminCustomers(),
    loadAdminServices(),
    loadAdminMusic(),
    loadAdminOrders(),
    loadDeposits(),
    loadTickets(),
    loadPaymentSettings()
  ]);
}

/* =========================================================
   STATS
========================================================= */

async function loadStats() {
  try {
    const data =
      await adminApi("/api/admin/stats");

    const stats =
      data.stats || data || {};

    const users =
      document.getElementById("users");

    const orders =
      document.getElementById("orders");

    const pendingOrders =
      document.getElementById(
        "pendingOrders"
      );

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
        stats.users ??
        stats.total_users ??
        0;
    }

    if (orders) {
      orders.textContent =
        stats.orders ??
        stats.total_orders ??
        0;
    }

    if (pendingOrders) {
      pendingOrders.textContent =
        stats.pendingOrders ??
        stats.pending_orders ??
        0;
    }

    if (pendingDeposits) {
      pendingDeposits.textContent =
        stats.pendingDeposits ??
        stats.pending_deposits ??
        0;
    }

    if (openTickets) {
      openTickets.textContent =
        stats.openTickets ??
        stats.open_tickets ??
        0;
    }

  } catch (error) {
    console.error(
      "Stats error:",
      error
    );
  }
}

/* =========================================================
   CUSTOMER MANAGEMENT
========================================================= */

async function loadAdminCustomers() {
  try {
    const data =
      await adminApi(
        "/api/admin/customers"
      );

    adminCustomers =
      data.customers ||
      data.users ||
      [];

    renderAdminCustomers();

  } catch (error) {
    console.error(
      "Customer loading error:",
      error
    );

    setAdminMessage(
      "customerMessage",
      error.message ||
      "Could not load customers.",
      "error"
    );
  }
}

function renderAdminCustomers() {
  const container =
    document.getElementById(
      "adminCustomers"
    );

  const search =
    document.getElementById(
      "customerSearch"
    )?.value
      .trim()
      .toLowerCase() || "";

  const count =
    document.getElementById(
      "customerCount"
    );

  if (!container) return;

  const filtered =
    adminCustomers.filter(customer => {
      const text = [
        customer.id,
        customer.user_id,
        customer.name,
        customer.email
      ]
        .join(" ")
        .toLowerCase();

      return text.includes(search);
    });

  if (count) {
    count.textContent =
      filtered.length;
  }

  if (!filtered.length) {
    container.innerHTML = `
      <div class="empty-state">
        No customers found.
      </div>
    `;

    return;
  }

  container.innerHTML =
    filtered.map(customer => {
      const id =
        customer.id ??
        customer.user_id ??
        "";

      const name =
        customer.name ||
        "Customer";

      const email =
        customer.email ||
        "";

      const balance =
        Number(
          customer.balance || 0
        ).toFixed(2);

      const active =
        Number(
          customer.active ??
          (
            customer.status === "active"
              ? 1
              : 0
          )
        ) === 1;

      return `
        <div class="customer-card">

          <div class="customer-top">

            <div>
              <div class="item-title">
                ${escapeAdmin(name)}
              </div>

              <div class="item-subtitle">
                ${escapeAdmin(email)}
              </div>
            </div>

            <span class="badge ${
              active
                ? "active"
                : "inactive"
            }">
              ${active ? "Active" : "Inactive"}
            </span>

          </div>

          <div class="item-meta">

            <div class="meta-box">
              <span>User ID</span>
              <strong>
                ${escapeAdmin(id)}
              </strong>
            </div>

            <div class="meta-box">
              <span>Balance</span>
              <strong>
                ৳${balance}
              </strong>
            </div>

            <div class="meta-box">
              <span>Email</span>
              <strong>
                ${escapeAdmin(email)}
              </strong>
            </div>

          </div>

          <div class="customer-actions">

            <button
              class="secondary-btn"
              onclick="openCustomerAction('${escapeAdmin(id)}','add_funds')"
            >
              Add Funds
            </button>

            <button
              class="secondary-btn"
              onclick="openCustomerAction('${escapeAdmin(id)}','remove_funds')"
            >
              Remove Funds
            </button>

            <button
              class="secondary-btn"
              onclick="openCustomerAction('${escapeAdmin(id)}','password')"
            >
              Change Password
            </button>

            <button
              class="${
                active
                  ? "danger-btn"
                  : "success-btn"
              }"
              onclick="changeCustomerStatus(
                '${escapeAdmin(id)}',
                ${active ? 0 : 1}
              )"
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

function initializeCustomerManager() {
  const search =
    document.getElementById(
      "customerSearch"
    );

  if (search) {
    search.addEventListener(
      "input",
      renderAdminCustomers
    );
  }
}

function findAdminCustomer(id) {
  return adminCustomers.find(
    customer =>
      String(
        customer.id ??
        customer.user_id
      ) === String(id)
  );
}

function openCustomerAction(
  id,
  action
) {
  customerActionId = id;
  customerActionType = action;

  const customer =
    findAdminCustomer(id);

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

  const amount =
    document.getElementById(
      "customerAmount"
    );

  const password =
    document.getElementById(
      "customerNewPassword"
    );

  const message =
    document.getElementById(
      "customerModalMessage"
    );

  if (!modal) return;

  if (amountGroup) {
    amountGroup.style.display =
      "none";
  }

  if (passwordGroup) {
    passwordGroup.style.display =
      "none";
  }

  if (amount) {
    amount.value = "";
  }

  if (password) {
    password.value = "";
  }

  if (message) {
    message.textContent = "";
    message.className = "message";
  }

  const customerName =
    customer?.name ||
    customer?.email ||
    "customer";

  if (
    action === "add_funds" ||
    action === "remove_funds"
  ) {
    if (amountGroup) {
      amountGroup.style.display =
        "block";
    }

    if (title) {
      title.textContent =
        action === "add_funds"
          ? "Add Funds"
          : "Remove Funds";
    }

    if (description) {
      description.textContent =
        `${
          action === "add_funds"
            ? "Add"
            : "Remove"
        } balance for ${customerName}.`;
    }

  } else if (
    action === "password"
  ) {
    if (passwordGroup) {
      passwordGroup.style.display =
        "block";
    }

    if (title) {
      title.textContent =
        "Change Password";
    }

    if (description) {
      description.textContent =
        `Set a new password for ${customerName}.`;
    }
  }

  modal.style.display = "grid";
}

window.openCustomerAction =
  openCustomerAction;

function closeCustomerModal() {
  const modal =
    document.getElementById(
      "customerModal"
    );

  if (modal) {
    modal.style.display =
      "none";
  }

  customerActionId = null;
  customerActionType = null;
}

window.closeCustomerModal =
  closeCustomerModal;

async function submitCustomerFunds() {
  const amount =
    Number(
      document.getElementById(
        "customerAmount"
      )?.value
    );

  if (
    !customerActionId ||
    !amount ||
    amount <= 0
  ) {
    setAdminMessage(
      "customerModalMessage",
      "Enter a valid amount.",
      "error"
    );

    return;
  }

  try {
    await adminApi(
      "/api/admin/customers/funds",
      {
        method: "POST",
        body: JSON.stringify({
          user_id: customerActionId,
          amount,
          action:
            customerActionType ===
            "add_funds"
              ? "add"
              : "remove"
        })
      }
    );

    setAdminMessage(
      "customerModalMessage",
      "Balance updated successfully.",
      "success"
    );

    await loadAdminCustomers();
    await loadStats();

    setTimeout(
      closeCustomerModal,
      700
    );

  } catch (error) {
    setAdminMessage(
      "customerModalMessage",
      error.message ||
      "Could not update balance.",
      "error"
    );
  }
}

async function submitCustomerPassword() {
  const password =
    document.getElementById(
      "customerNewPassword"
    )?.value;

  if (
    !customerActionId ||
    !password ||
    password.length < 6
  ) {
    setAdminMessage(
      "customerModalMessage",
      "Password must be at least 6 characters.",
      "error"
    );

    return;
  }

  try {
    await adminApi(
      "/api/admin/customers/password",
      {
        method: "POST",
        body: JSON.stringify({
          user_id: customerActionId,
          password
        })
      }
    );

    setAdminMessage(
      "customerModalMessage",
      "Password changed successfully.",
      "success"
    );

    setTimeout(
      closeCustomerModal,
      700
    );

  } catch (error) {
    setAdminMessage(
      "customerModalMessage",
      error.message ||
      "Could not change password.",
      "error"
    );
  }
}

async function changeCustomerStatus(
  id,
  active
) {
  if (
    !confirm(
      active
        ? "Activate this customer?"
        : "Deactivate this customer?"
    )
  ) {
    return;
  }

  try {
    await adminApi(
      "/api/admin/customers/status",
      {
        method: "POST",
        body: JSON.stringify({
          user_id: id,
          active
        })
      }
    );

    await loadAdminCustomers();
    await loadStats();

  } catch (error) {
    setAdminMessage(
      "customerMessage",
      error.message ||
      "Could not update customer status.",
      "error"
    );
  }
}

window.changeCustomerStatus =
  changeCustomerStatus;

function initializeCustomerModal() {
  const form =
    document.getElementById(
      "customerModalForm"
    );

  if (!form) return;

  form.addEventListener(
    "submit",
    async event => {
      event.preventDefault();

      if (
        customerActionType ===
          "add_funds" ||
        customerActionType ===
          "remove_funds"
      ) {
        await submitCustomerFunds();

      } else if (
        customerActionType ===
        "password"
      ) {
        await submitCustomerPassword();
      }
    }
  );
}

/* =========================================================
   SERVICE MANAGEMENT
========================================================= */

async function loadAdminServices() {
  try {
    const data =
      await adminApi(
        "/api/admin/services"
      );

    adminServices =
      data.services || [];

    renderAdminServices();

  } catch (error) {
    console.error(
      "Service loading error:",
      error
    );

    setAdminMessage(
      "serviceMessage",
      error.message ||
      "Could not load services.",
      "error"
    );
  }
}

function renderAdminServices() {
  const container =
    document.getElementById(
      "adminServices"
    );

  if (!container) return;

  if (!adminServices.length) {
    container.innerHTML = `
      <div class="empty-state">
        No services found.
      </div>
    `;

    return;
  }

  container.innerHTML =
    adminServices.map(service => {
      const active =
        Number(service.active) === 1;

      const price =
        service.price ??
        service.price_per_1000 ??
        0;

      const min =
        service.min ??
        service.min_qty ??
        0;

      const max =
        service.max ??
        service.max_qty ??
        0;

      return `
        <div class="service-card">

          <div class="service-top">

            <div>

              <div class="item-title">
                ${escapeAdmin(
                  service.name
                )}
              </div>

              <div class="item-subtitle">
                ${escapeAdmin(
                  service.category
                )}
              </div>

            </div>

            <span class="badge ${
              active
                ? "active"
                : "inactive"
            }">
              ${
                active
                  ? "Active"
                  : "Inactive"
              }
            </span>

          </div>

          <div class="item-subtitle">
            ${escapeAdmin(
              service.description || ""
            )}
          </div>

          <div class="item-meta">

            <div class="meta-box">
              <span>Price</span>
              <strong>
                ${escapeAdmin(price)}
              </strong>
            </div>

            <div class="meta-box">
              <span>Minimum</span>
              <strong>
                ${escapeAdmin(min)}
              </strong>
            </div>

            <div class="meta-box">
              <span>Maximum</span>
              <strong>
                ${escapeAdmin(max)}
              </strong>
            </div>

          </div>

          <div class="item-actions">

            <button
              class="secondary-btn"
              onclick="editService('${escapeAdmin(
                service.id
              )}')"
            >
              Edit
            </button>

            <button
              class="${
                active
                  ? "danger-btn"
                  : "success-btn"
              }"
              onclick="toggleService(
                '${escapeAdmin(service.id)}',
                ${active ? 0 : 1}
              )"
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
    active.checked = true;
  }

  const save =
    document.getElementById(
      "serviceSaveButton"
    );

  if (save) {
    save.textContent =
      "Save Service";
  }

  const cancel =
    document.getElementById(
      "serviceCancelButton"
    );

  if (cancel) {
    cancel.style.display =
      "none";
  }

  const title =
    document.getElementById(
      "serviceFormTitle"
    );

  if (title) {
    title.textContent =
      "Add Service";
  }
}

function editService(id) {
  const service =
    adminServices.find(
      item =>
        String(item.id) ===
        String(id)
    );

  if (!service) return;

  document.getElementById(
    "serviceId"
  ).value =
    service.id || "";

  document.getElementById(
    "serviceCategory"
  ).value =
    service.category || "";

  document.getElementById(
    "serviceName"
  ).value =
    service.name || "";

  document.getElementById(
    "serviceDescription"
  ).value =
    service.description || "";

  document.getElementById(
    "servicePrice"
  ).value =
    service.price ??
    service.price_per_1000 ??
    "";

  document.getElementById(
    "serviceMin"
  ).value =
    service.min ??
    service.min_qty ??
    "";

  document.getElementById(
    "serviceMax"
  ).value =
    service.max ??
    service.max_qty ??
    "";

  document.getElementById(
    "serviceActive"
  ).checked =
    Number(service.active) === 1;

  document.getElementById(
    "serviceSaveButton"
  ).textContent =
    "Update Service";

  document.getElementById(
    "serviceCancelButton"
  ).style.display =
    "inline-block";

  document.getElementById(
    "serviceFormTitle"
  ).textContent =
    "Edit Service";

  document.getElementById(
    "services"
  )?.scrollIntoView({
    behavior: "smooth"
  });
}

window.editService =
  editService;

async function saveService(event) {
  event.preventDefault();

  const id =
    document.getElementById(
      "serviceId"
    ).value.trim();

  const payload = {
    id: id || undefined,

    category:
      document.getElementById(
        "serviceCategory"
      ).value.trim(),

    name:
      document.getElementById(
        "serviceName"
      ).value.trim(),

    description:
      document.getElementById(
        "serviceDescription"
      ).value.trim(),

    price:
      Number(
        document.getElementById(
          "servicePrice"
        ).value
      ),

    min:
      Number(
        document.getElementById(
          "serviceMin"
        ).value
      ),

    max:
      Number(
        document.getElementById(
          "serviceMax"
        ).value
      ),

    active:
      document.getElementById(
        "serviceActive"
      ).checked
        ? 1
        : 0
  };

  try {
    const endpoint =
      id
        ? "/api/admin/services/update"
        : "/api/admin/services/create";

    await adminApi(
      endpoint,
      {
        method: "POST",
        body: JSON.stringify(
          payload
        )
      }
    );

    setAdminMessage(
      "serviceMessage",
      id
        ? "Service updated successfully."
        : "Service created successfully.",
      "success"
    );

    resetServiceForm();

    await loadAdminServices();
    await loadStats();

  } catch (error) {
    setAdminMessage(
      "serviceMessage",
      error.message ||
      "Could not save service.",
      "error"
    );
  }
}

async function toggleService(
  id,
  active
) {
  try {
    await adminApi(
      "/api/admin/services/update",
      {
        method: "POST",
        body: JSON.stringify({
          id,
          active
        })
      }
    );

    await loadAdminServices();

  } catch (error) {
    setAdminMessage(
      "serviceMessage",
      error.message ||
      "Could not update service.",
      "error"
    );
  }
}

window.toggleService =
  toggleService;

function cancelServiceEdit() {
  resetServiceForm();
}

function initializeServiceManager() {
  const form =
    document.getElementById(
      "serviceForm"
    );

  if (form) {
    form.addEventListener(
      "submit",
      saveService
    );
  }

  const cancel =
    document.getElementById(
      "serviceCancelButton"
    );

  if (cancel) {
    cancel.addEventListener(
      "click",
      cancelServiceEdit
    );
  }
}

/* =========================================================
   MUSIC MANAGEMENT
========================================================= */

async function loadAdminMusic() {
  try {
    const data =
      await adminApi(
        "/api/admin/music"
      );

    adminMusic =
      data.songs ||
      data.music ||
      [];

    renderAdminMusic();

  } catch (error) {
    console.error(
      "Music loading error:",
      error
    );

    setAdminMessage(
      "musicMessage",
      error.message ||
      "Could not load music.",
      "error"
    );
  }
}

function renderAdminMusic() {
  const container =
    document.getElementById(
      "musicList"
    );

  const count =
    document.getElementById(
      "musicCount"
    );

  if (!container) return;

  if (count) {
    count.textContent =
      adminMusic.length;
  }

  if (!adminMusic.length) {
    container.innerHTML = `
      <div class="empty-state">
        No songs added yet.
      </div>
    `;

    return;
  }

  container.innerHTML =
    adminMusic.map(song => {
      const active =
        Number(song.active) === 1;

      const cover =
        song.cover_url ||
        "data:image/svg+xml;charset=UTF-8," +
        encodeURIComponent(`
          <svg xmlns="http://www.w3.org/2000/svg"
               width="200"
               height="200"
               viewBox="0 0 200 200">
            <rect width="200" height="200"
                  fill="#111"/>
            <circle cx="100" cy="100"
                    r="62"
                    fill="#222"/>
            <circle cx="100" cy="100"
                    r="22"
                    fill="#fff"/>
            <path d="M100 38v62"
                  stroke="#fff"
                  stroke-width="12"
                  stroke-linecap="round"/>
          </svg>
        `);

      return `
        <div class="music-card">

          <div class="music-top">

            <div class="music-info">

              <img
                class="music-cover"
                src="${escapeAdmin(cover)}"
                alt=""
                onerror="this.style.display='none'"
              >

              <div class="music-info-main">

                <div class="music-title">
                  ${escapeAdmin(
                    song.title
                  )}
                </div>

                <div class="music-artist">
                  ${
                    escapeAdmin(
                      song.artist ||
                      "Unknown artist"
                    )
                  }
                </div>

              </div>

            </div>

            <span class="badge ${
              active
                ? "active"
                : "inactive"
            }">
              ${
                active
                  ? "Active"
                  : "Inactive"
              }
            </span>

          </div>

          <audio
            controls
            preload="none"
            src="${escapeAdmin(
              song.audio_url
            )}"
          ></audio>

          <div class="item-meta">

            <div class="meta-box">
              <span>Song ID</span>
              <strong>
                ${escapeAdmin(song.id)}
              </strong>
            </div>

            <div class="meta-box">
              <span>Artist</span>
              <strong>
                ${escapeAdmin(
                  song.artist || "—"
                )}
              </strong>
            </div>

            <div class="meta-box">
              <span>Status</span>
              <strong>
                ${
                  active
                    ? "Active"
                    : "Inactive"
                }
              </strong>
            </div>

          </div>

          <div class="item-actions">

            <button
              class="secondary-btn"
              onclick="editMusic('${escapeAdmin(
                song.id
              )}')"
            >
              Edit
            </button>

            <button
              class="${
                active
                  ? "danger-btn"
                  : "success-btn"
              }"
              onclick="toggleMusic(
                '${escapeAdmin(song.id)}',
                ${active ? 0 : 1}
              )"
            >
              ${
                active
                  ? "Deactivate"
                  : "Activate"
              }
            </button>

            <button
              class="danger-btn"
              onclick="deleteMusic('${escapeAdmin(
                song.id
              )}')"
            >
              Delete
            </button>

          </div>

        </div>
      `;
    }).join("");
}

function resetMusicForm() {
  const form =
    document.getElementById(
      "musicForm"
    );

  if (form) {
    form.reset();
  }

  const id =
    document.getElementById(
      "musicId"
    );

  if (id) {
    id.value = "";
  }

  const active =
    document.getElementById(
      "musicActive"
    );

  if (active) {
    active.checked = true;
  }

  const title =
    document.getElementById(
      "musicFormTitle"
    );

  if (title) {
    title.textContent =
      "Add Song";
  }

  const save =
    document.getElementById(
      "musicSaveButton"
    );

  if (save) {
    save.textContent =
      "Add Song";
  }

  const cancel =
    document.getElementById(
      "musicCancelButton"
    );

  if (cancel) {
    cancel.style.display =
      "none";
  }
}

function editMusic(id) {
  const song =
    adminMusic.find(
      item =>
        String(item.id) ===
        String(id)
    );

  if (!song) return;

  document.getElementById(
    "musicId"
  ).value =
    song.id || "";

  document.getElementById(
    "musicTitle"
  ).value =
    song.title || "";

  document.getElementById(
    "musicArtist"
  ).value =
    song.artist || "";

  document.getElementById(
    "musicAudioUrl"
  ).value =
    song.audio_url || "";

  document.getElementById(
    "musicCoverUrl"
  ).value =
    song.cover_url || "";

  document.getElementById(
    "musicActive"
  ).checked =
    Number(song.active) === 1;

  document.getElementById(
    "musicFormTitle"
  ).textContent =
    "Edit Song";

  document.getElementById(
    "musicSaveButton"
  ).textContent =
    "Update Song";

  document.getElementById(
    "musicCancelButton"
  ).style.display =
    "inline-block";

  document.getElementById(
    "musicSection"
  )?.scrollIntoView({
    behavior: "smooth"
  });
}

window.editMusic =
  editMusic;

async function saveMusic(event) {
  event.preventDefault();

  const id =
    document.getElementById(
      "musicId"
    ).value.trim();

  const title =
    document.getElementById(
      "musicTitle"
    ).value.trim();

  const artist =
    document.getElementById(
      "musicArtist"
    ).value.trim();

  const audioUrl =
    document.getElementById(
      "musicAudioUrl"
    ).value.trim();

  const coverUrl =
    document.getElementById(
      "musicCoverUrl"
    ).value.trim();

  const active =
    document.getElementById(
      "musicActive"
    ).checked
      ? 1
      : 0;

  if (!title) {
    setAdminMessage(
      "musicMessage",
      "Song title is required.",
      "error"
    );

    return;
  }

  if (!audioUrl) {
    setAdminMessage(
      "musicMessage",
      "Audio / MP3 URL is required.",
      "error"
    );

    return;
  }

  const payload = {
    title,
    artist,
    audio_url: audioUrl,
    cover_url: coverUrl,
    active
  };

  if (id) {
    payload.id = id;
  }

  try {
    const endpoint =
      id
        ? "/api/admin/music/update"
        : "/api/admin/music/create";

    await adminApi(
      endpoint,
      {
        method: "POST",
        body: JSON.stringify(
          payload
        )
      }
    );

    setAdminMessage(
      "musicMessage",
      id
        ? "Song updated successfully."
        : "Song added successfully.",
      "success"
    );

    resetMusicForm();

    await loadAdminMusic();

  } catch (error) {
    console.error(
      "Music save error:",
      error
    );

    setAdminMessage(
      "musicMessage",
      error.message ||
      "Could not save song.",
      "error"
    );
  }
}

async function toggleMusic(
  id,
  active
) {
  try {
    await adminApi(
      "/api/admin/music/update",
      {
        method: "POST",
        body: JSON.stringify({
          id,
          active
        })
      }
    );

    await loadAdminMusic();

  } catch (error) {
    setAdminMessage(
      "musicMessage",
      error.message ||
      "Could not update song.",
      "error"
    );
  }
}

window.toggleMusic =
  toggleMusic;

async function deleteMusic(id) {
  const song =
    adminMusic.find(
      item =>
        String(item.id) ===
        String(id)
    );

  const title =
    song?.title ||
    "this song";

  if (
    !confirm(
      `Delete ${title}? This cannot be undone.`
    )
  ) {
    return;
  }

  try {
    await adminApi(
      "/api/admin/music/delete",
      {
        method: "POST",
        body: JSON.stringify({
          id
        })
      }
    );

    setAdminMessage(
      "musicMessage",
      "Song deleted successfully.",
      "success"
    );

    await loadAdminMusic();

  } catch (error) {
    console.error(
      "Music delete error:",
      error
    );

    setAdminMessage(
      "musicMessage",
      error.message ||
      "Could not delete song.",
      "error"
    );
  }
}

window.deleteMusic =
  deleteMusic;

function cancelMusicEdit() {
  resetMusicForm();

  setAdminMessage(
    "musicMessage",
    ""
  );
}

function initializeMusicManager() {
  const form =
    document.getElementById(
      "musicForm"
    );

  if (form) {
    form.addEventListener(
      "submit",
      saveMusic
    );
  }

  const cancel =
    document.getElementById(
      "musicCancelButton"
    );

  if (cancel) {
    cancel.addEventListener(
      "click",
      cancelMusicEdit
    );
  }
}

/* =========================================================
   ORDERS
========================================================= */

async function loadAdminOrders() {
  const container =
    document.getElementById(
      "adminOrders"
    );

  if (!container) return;

  try {
    const data =
      await adminApi(
        "/api/admin/orders"
      );

    const orders =
      data.orders || [];

    if (!orders.length) {
      container.innerHTML = `
        <div class="empty-state">
          No orders found.
        </div>
      `;

      return;
    }

    container.innerHTML =
      orders.map(order => {
        const status =
          order.status ||
          "pending";

        const orderId =
          order.id ||
          order.order_id ||
          "";

        const serviceName =
          order.service_name ||
          order.service ||
          order.name ||
          "";

        const customer =
          order.email ||
          order.user_email ||
          order.user_id ||
          "—";

        const quantity =
          order.quantity ??
          "—";

        const charge =
          order.charge ??
          order.amount ??
          "0";

        return `
          <div class="order-card">

            <div class="order-top">

              <div>

                <div class="item-title">
                  Order #${escapeAdmin(
                    orderId
                  )}
                </div>

                <div class="item-subtitle">
                  ${escapeAdmin(
                    serviceName
                  )}
                </div>

              </div>

              <span class="badge ${
                status === "completed"
                  ? "approved"
                  : status === "cancelled"
                    ? "rejected"
                    : "pending"
              }">
                ${escapeAdmin(status)}
              </span>

            </div>

            <div class="item-meta">

              <div class="meta-box">
                <span>Customer</span>
                <strong>
                  ${escapeAdmin(customer)}
                </strong>
              </div>

              <div class="meta-box">
                <span>Quantity</span>
                <strong>
                  ${escapeAdmin(quantity)}
                </strong>
              </div>

              <div class="meta-box">
                <span>Charge</span>
                <strong>
                  ৳${escapeAdmin(charge)}
                </strong>
              </div>

            </div>

            <div class="item-actions">

              <button
                class="secondary-btn"
                onclick="updateOrderStatus(
                  '${escapeAdmin(orderId)}',
                  'pending'
                )"
              >
                Pending
              </button>

              <button
                class="success-btn"
                onclick="updateOrderStatus(
                  '${escapeAdmin(orderId)}',
                  'completed'
                )"
              >
                Complete
              </button>

              <button
                class="danger-btn"
                onclick="updateOrderStatus(
                  '${escapeAdmin(orderId)}',
                  'cancelled'
                )"
              >
                Cancel
              </button>

            </div>

          </div>
        `;
      }).join("");

  } catch (error) {
    console.error(
      "Orders loading error:",
      error
    );

    container.innerHTML = `
      <div class="empty-state">
        ${escapeAdmin(
          error.message ||
          "Could not load orders."
        )}
      </div>
    `;
  }
}

async function updateOrderStatus(
  id,
  status
) {
  try {
    await adminApi(
      "/api/admin/orders/update",
      {
        method: "POST",
        body: JSON.stringify({
          id,
          status
        })
      }
    );

    await loadAdminOrders();
    await loadStats();

  } catch (error) {
    console.error(
      "Order update error:",
      error
    );

    alert(
      error.message ||
      "Could not update order."
    );
  }
}

window.updateOrderStatus =
  updateOrderStatus;

/* =========================================================
   DEPOSITS
========================================================= */

async function loadDeposits() {
  const container =
    document.getElementById(
      "deposits"
    );

  if (!container) return;

  try {
    const data =
      await adminApi(
        "/api/admin/deposits"
      );

    const deposits =
      data.deposits || [];

    if (!deposits.length) {
      container.innerHTML = `
        <div class="empty-state">
          No deposits found.
        </div>
      `;

      return;
    }

    container.innerHTML =
      deposits.map(deposit => {
        const status =
          deposit.status ||
          "pending";

        const depositId =
          deposit.id ||
          deposit.deposit_id ||
          "";

        return `
          <div class="deposit-card">

            <div class="deposit-top">

              <div>

                <div class="item-title">
                  ৳${escapeAdmin(
                    deposit.amount || "0"
                  )}
                </div>

                <div class="item-subtitle">
                  ${escapeAdmin(
                    deposit.method ||
                    "Payment"
                  )}
                </div>

              </div>

              <span class="badge ${
                status === "approved"
                  ? "approved"
                  : status === "rejected"
                    ? "rejected"
                    : "pending"
              }">
                ${escapeAdmin(status)}
              </span>

            </div>

            <div class="item-meta">

              <div class="meta-box">
                <span>Customer</span>
                <strong>
                  ${escapeAdmin(
                    deposit.email ||
                    deposit.user_email ||
                    deposit.user_id ||
                    "—"
                  )}
                </strong>
              </div>

              <div class="meta-box">
                <span>Transaction ID</span>
                <strong>
                  ${escapeAdmin(
                    deposit.txid ||
                    deposit.transaction_id ||
                    "—"
                  )}
                </strong>
              </div>

              <div class="meta-box">
                <span>Date</span>
                <strong>
                  ${escapeAdmin(
                    deposit.created_at ||
                    "—"
                  )}
                </strong>
              </div>

            </div>

            <div class="item-actions">

              <button
                class="success-btn"
                onclick="reviewDeposit(
                  '${escapeAdmin(depositId)}',
                  'approved'
                )"
              >
                Approve
              </button>

              <button
                class="danger-btn"
                onclick="reviewDeposit(
                  '${escapeAdmin(depositId)}',
                  'rejected'
                )"
              >
                Reject
              </button>

            </div>

          </div>
        `;
      }).join("");

  } catch (error) {
    console.error(
      "Deposits loading error:",
      error
    );

    container.innerHTML = `
      <div class="empty-state">
        ${escapeAdmin(
          error.message ||
          "Could not load deposits."
        )}
      </div>
    `;
  }
}

async function reviewDeposit(
  id,
  status
) {
  try {
    await adminApi(
      "/api/admin/deposits/review",
      {
        method: "POST",
        body: JSON.stringify({
          id,
          status
        })
      }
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

window.reviewDeposit =
  reviewDeposit;

/* =========================================================
   SUPPORT TICKETS
========================================================= */

async function loadTickets() {
  const container =
    document.getElementById(
      "adminTickets"
    );

  if (!container) return;

  try {
    const data =
      await adminApi(
        "/api/admin/tickets"
      );

    const tickets =
      data.tickets || [];

    if (!tickets.length) {
      container.innerHTML = `
        <div class="empty-state">
          No support tickets found.
        </div>
      `;

      return;
    }

    container.innerHTML =
      tickets.map(ticket => {
        const ticketId =
          ticket.id ||
          ticket.ticket_id ||
          "";

        return `
          <div class="ticket-card">

            <div class="ticket-top">

              <div>

                <div class="item-title">
                  ${escapeAdmin(
                    ticket.subject ||
                    "Support Ticket"
                  )}
                </div>

                <div class="item-subtitle">
                  ${escapeAdmin(
                    ticket.email ||
                    ticket.user_email ||
                    ticket.user_id ||
                    ""
                  )}
                </div>

              </div>

              <span class="badge ${
                ticket.status === "closed"
                  ? "inactive"
                  : "pending"
              }">
                ${escapeAdmin(
                  ticket.status ||
                  "open"
                )}
              </span>

            </div>

            <div
              class="item-subtitle"
              style="margin-top:12px;"
            >
              ${escapeAdmin(
                ticket.message ||
                ""
              )}
            </div>

            <div class="item-actions">

              ${
                ticket.status !== "closed"
                  ? `
                    <button
                      class="success-btn"
                      onclick="replyToTicket(
                        '${escapeAdmin(ticketId)}'
                      )"
                    >
                      Reply / Close
                    </button>
                  `
                  : ""
              }

            </div>

          </div>
        `;
      }).join("");

  } catch (error) {
    console.error(
      "Tickets loading error:",
      error
    );

    container.innerHTML = `
      <div class="empty-state">
        ${escapeAdmin(
          error.message ||
          "Could not load tickets."
        )}
      </div>
    `;
  }
}

async function replyToTicket(id) {
  const message =
    prompt(
      "Enter your reply:"
    );

  if (message === null) {
    return;
  }

  if (!message.trim()) {
    alert(
      "Reply cannot be empty."
    );

    return;
  }

  try {
    await adminApi(
      "/api/admin/tickets/reply",
      {
        method: "POST",
        body: JSON.stringify({
          id,
          message: message.trim(),
          status: "closed"
        })
      }
    );

    await loadTickets();
    await loadStats();

  } catch (error) {
    alert(
      error.message ||
      "Could not reply to ticket."
    );
  }
}

window.replyToTicket =
  replyToTicket;

/* =========================================================
   PAYMENT SETTINGS
========================================================= */

async function loadPaymentSettings() {
  try {
    const data =
      await adminApi(
        "/api/admin/payment-settings"
      );

    const settings =
      data.settings ||
      data ||
      {};

    const fields = {
      bkashNumber:
        settings.bkashNumber ??
        settings.bkash_number ??
        "",

      nagadNumber:
        settings.nagadNumber ??
        settings.nagad_number ??
        "",

      banglaQr:
        settings.banglaQr ??
        settings.bangla_qr ??
        "",

      bankName:
        settings.bankName ??
        settings.bank_name ??
        "",

      bankAccountName:
        settings.bankAccountName ??
        settings.bank_account_name ??
        "",

      bankAccountNumber:
        settings.bankAccountNumber ??
        settings.bank_account_number ??
        "",

      bankBranch:
        settings.bankBranch ??
        settings.bank_branch ??
        "",

      bankRoutingNumber:
        settings.bankRoutingNumber ??
        settings.bank_routing_number ??
        ""
    };

    Object.entries(fields).forEach(
      ([id, value]) => {
        const element =
          document.getElementById(id);

        if (element) {
          element.value = value;
        }
      }
    );

  } catch (error) {
    console.error(
      "Payment settings loading error:",
      error
    );

    setAdminMessage(
      "paymentSettingsMessage",
      error.message ||
      "Could not load payment settings.",
      "error"
    );
  }
}

async function savePaymentSettings(
  event
) {
  event.preventDefault();

  const payload = {
    bkashNumber:
      document.getElementById(
        "bkashNumber"
      )?.value.trim(),

    nagadNumber:
      document.getElementById(
        "nagadNumber"
      )?.value.trim(),

    banglaQr:
      document.getElementById(
        "banglaQr"
      )?.value.trim(),

    bankName:
      document.getElementById(
        "bankName"
      )?.value.trim(),

    bankAccountName:
      document.getElementById(
        "bankAccountName"
      )?.value.trim(),

    bankAccountNumber:
      document.getElementById(
        "bankAccountNumber"
      )?.value.trim(),

    bankBranch:
      document.getElementById(
        "bankBranch"
      )?.value.trim(),

    bankRoutingNumber:
      document.getElementById(
        "bankRoutingNumber"
      )?.value.trim()
  };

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

    setAdminMessage(
      "paymentSettingsMessage",
      "Payment settings saved successfully.",
      "success"
    );

  } catch (error) {
    setAdminMessage(
      "paymentSettingsMessage",
      error.message ||
      "Could not save payment settings.",
      "error"
    );
  }
}

/* =========================================================
   INITIALIZATION
========================================================= */

document.addEventListener(
  "DOMContentLoaded",
  async () => {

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
    initializeMusicManager();
    initializeCustomerManager();
    initializeCustomerModal();

    const loggedIn =
      await checkAdmin();

    if (!loggedIn) {
      return;
    }

    await loadDashboardData();
  }
);
