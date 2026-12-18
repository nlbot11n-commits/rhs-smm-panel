/*

* ============================================
* RHS SMM PANEL — CUSTOMER AUTH
* ============================================
* 
* Handles:
* - Login
* - Logout
* - Current user
* - Forgot password
* - Email verification helpers
* 
* Customer ID is stored in:
* localStorage -> rhs_user_id
  */

/* ============================================
BASIC HELPERS
============================================ */

function getUserId() {
return localStorage.getItem("rhs_user_id") || "";
}

function setUserId(id) {
if (id) {
localStorage.setItem("rhs_user_id", id);
}
}

function clearUserId() {
localStorage.removeItem("rhs_user_id");
}

function userHeaders() {
return {
"Content-Type": "application/json",
"x-user-id": getUserId()
};
}

async function authApi(url, options = {}) {

const response = await fetch(url, {
...options,
headers: {
...userHeaders(),
...(options.headers || {})
}
});

let data = {};

try {
data = await response.json();
} catch (_) {
data = {};
}

if (!response.ok) {

const error = new Error(
  data.error || "Request failed."
);

error.status = response.status;
error.data = data;

throw error;

}

return data;
}

/* ============================================
LOGIN
============================================ */

async function loginUser(email, password) {

const response = await fetch("/api/auth/login", {
method: "POST",
headers: {
"Content-Type": "application/json"
},
body: JSON.stringify({
email: String(email || "").trim(),
password: String(password || "")
})
});

let data = {};

try {
data = await response.json();
} catch (_) {
data = {};
}

if (!response.ok) {

const error = new Error(
  data.error || "Login failed."
);

error.status = response.status;
error.data = data;

throw error;

}

if (!data.user_id) {
throw new Error(
"Login succeeded but no user ID was returned."
);
}

setUserId(data.user_id);

return data;
}

/* ============================================
LOGOUT
============================================ */

function logoutUser() {
clearUserId();

window.location.href = "login.html";
}

/* ============================================
GET CURRENT USER
============================================ */

async function getCurrentUser() {

const userId = getUserId();

if (!userId) {
return null;
}

try {

const data = await authApi("/api/me", {
  method: "GET"
});

return data.user || data;

} catch (error) {

/*
 * If the account is no longer valid,
 * remove the saved login.
 */

if (
  error.status === 401 ||
  error.status === 403
) {
  clearUserId();
}

return null;

}
}

/* ============================================
REQUIRE LOGIN
============================================ */

async function requireLogin() {

const userId = getUserId();

if (!userId) {
window.location.href = "login.html";
return null;
}

const user = await getCurrentUser();

if (!user) {
clearUserId();
window.location.href = "login.html";
return null;
}

return user;
}

/* ============================================
REGISTER
============================================ */

async function registerUser(
name,
email,
password
) {

const response = await fetch(
"/api/auth/register",
{
method: "POST",
headers: {
"Content-Type": "application/json"
},
body: JSON.stringify({
name: String(name || "").trim(),
email: String(email || "").trim(),
password: String(password || "")
})
}
);

let data = {};

try {
data = await response.json();
} catch (_) {
data = {};
}

if (!response.ok) {

const error = new Error(
  data.error || "Registration failed."
);

error.status = response.status;
error.data = data;

throw error;

}

/*

* IMPORTANT:
* 
* Do NOT save user_id here.
* 
* The new system requires email verification
* before the customer can log in.
  */

clearUserId();

return data;
}

/* ============================================
RESEND VERIFICATION EMAIL
============================================ */

async function resendVerificationEmail(email) {

const response = await fetch(
"/api/auth/resend-verification",
{
method: "POST",
headers: {
"Content-Type": "application/json"
},
body: JSON.stringify({
email: String(email || "").trim()
})
}
);

let data = {};

try {
data = await response.json();
} catch (_) {
data = {};
}

if (!response.ok) {

const error = new Error(
  data.error ||
  "Could not resend verification email."
);

error.status = response.status;
error.data = data;

throw error;

}

return data;
}

/* ============================================
FORGOT PASSWORD
============================================ */

async function forgotPassword(email) {

const response = await fetch(
"/api/auth/forgot-password",
{
method: "POST",
headers: {
"Content-Type": "application/json"
},
body: JSON.stringify({
email: String(email || "").trim()
})
}
);

let data = {};

try {
data = await response.json();
} catch (_) {
data = {};
}

/*

* The backend intentionally gives a generic
* response so people cannot discover whether
* an email is registered.
  */

if (!response.ok) {

const error = new Error(
  data.error ||
  "Unable to process password reset."
);

error.status = response.status;
error.data = data;

throw error;

}

return data;
}

/* ============================================
PASSWORD RESET
============================================ */

async function resetPassword(
token,
password
) {

const response = await fetch(
"/api/auth/reset-password",
{
method: "POST",
headers: {
"Content-Type": "application/json"
},
body: JSON.stringify({
token: String(token || ""),
password: String(password || "")
})
}
);

let data = {};

try {
data = await response.json();
} catch (_) {
data = {};
}

if (!response.ok) {

const error = new Error(
  data.error ||
  "Unable to reset password."
);

error.status = response.status;
error.data = data;

throw error;

}

/*

* Password reset does not automatically
* create a login session.
  */

clearUserId();

return data;
}

/* ============================================
SMALL PAGE GUARDS
============================================ */

function redirectIfLoggedIn() {

if (getUserId()) {
window.location.href = "dashboard.html";
}

}

function redirectIfLoggedOut() {

if (!getUserId()) {
window.location.href = "login.html";
}

}

/* ============================================
GLOBAL EXPORTS
============================================ */

window.RHSAuth = {
getUserId,
setUserId,
clearUserId,
userHeaders,
authApi,

loginUser,
logoutUser,

getCurrentUser,
requireLogin,

registerUser,
resendVerificationEmail,

forgotPassword,
resetPassword,

redirectIfLoggedIn,
redirectIfLoggedOut
};

/*

* Also expose the functions directly.
* 
* This keeps compatibility with older pages
* that may already call these functions.
  */

window.getUserId = getUserId;
window.setUserId = setUserId;
window.clearUserId = clearUserId;

window.userHeaders = userHeaders;
window.authApi = authApi;

window.loginUser = loginUser;
window.logoutUser = logoutUser;

window.getCurrentUser = getCurrentUser;
window.requireLogin = requireLogin;

window.registerUser = registerUser;
window.resendVerificationEmail =
resendVerificationEmail;

window.forgotPassword = forgotPassword;
window.resetPassword = resetPassword;

window.redirectIfLoggedIn =
redirectIfLoggedIn;

window.redirectIfLoggedOut =
redirectIfLoggedOut;
