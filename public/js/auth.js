/*

* ============================================
* RHS SMM PANEL — CUSTOMER AUTH
* ============================================
* 
* Handles:
* - Login
* - Logout
* - Current user
* - Registration
* - Email verification helpers
* - Forgot password
* - Password reset
* 
* Customer ID:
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
localStorage.setItem("rhs_user_id", String(id));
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

/* ============================================
GENERIC AUTH API
============================================ */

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

const cleanEmail = String(email || "").trim();
const cleanPassword = String(password || "");

if (!cleanEmail || !cleanPassword) {
throw new Error(
"Please enter your email and password."
);
}

const response = await fetch(
"/api/auth/login",
{
method: "POST",
headers: {
"Content-Type": "application/json"
},
body: JSON.stringify({
email: cleanEmail,
password: cleanPassword
})
}
);

let data = {};

try {
data = await response.json();
} catch (_) {
data = {};
}

/* ==========================================
LOGIN ERROR
========================================== */

if (!response.ok) {

const error = new Error(
  data.error || "Login failed."
);

error.status = response.status;
error.data = data;

throw error;

}

/* ==========================================
FIND USER ID

 Supports multiple possible backend formats:
 
 {
   user_id: "..."
 }

 OR

 {
   userId: "..."
 }

 OR

 {
   id: "..."
 }

 OR

 {
   user: {
     id: "..."
   }
 }

 OR

 {
   user: {
     user_id: "..."
   }
 }

========================================== */

const userId =
data.user_id ||
data.userId ||
data.id ||
(data.user && data.user.id) ||
(data.user && data.user.user_id);

/* ==========================================
VERIFY USER ID
========================================== */

if (!userId) {

console.error(
  "Login response did not contain a user ID:",
  data
);

throw new Error(
  "Login succeeded but no user ID was returned."
);

}

/* ==========================================
SAVE CUSTOMER LOGIN
========================================== */

setUserId(userId);

return {
...data,
user_id: userId
};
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

const data = await authApi(
  "/api/me",
  {
    method: "GET"
  }
);


return data.user || data;

} catch (error) {

/*
 * If the saved customer ID is invalid
 * or the account is no longer active,
 * clear the local login.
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

const cleanName = String(name || "").trim();
const cleanEmail = String(email || "").trim();
const cleanPassword = String(password || "");

if (!cleanName) {
throw new Error("Please enter your name.");
}

if (!cleanEmail) {
throw new Error("Please enter your email.");
}

if (!cleanPassword) {
throw new Error("Please enter a password.");
}

const response = await fetch(
"/api/auth/register",
{
method: "POST",
headers: {
"Content-Type": "application/json"
},
body: JSON.stringify({
name: cleanName,
email: cleanEmail,
password: cleanPassword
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
* Registration does NOT create a login session.
* 
* Customer must verify the email first.
  */

clearUserId();

return data;
}

/* ============================================
RESEND VERIFICATION EMAIL
============================================ */

async function resendVerificationEmail(email) {

const cleanEmail = String(email || "").trim();

if (!cleanEmail) {
throw new Error(
"Please enter your email address."
);
}

const response = await fetch(
"/api/auth/resend-verification",
{
method: "POST",
headers: {
"Content-Type": "application/json"
},
body: JSON.stringify({
email: cleanEmail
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

const cleanEmail = String(email || "").trim();

if (!cleanEmail) {
throw new Error(
"Please enter your email address."
);
}

const response = await fetch(
"/api/auth/forgot-password",
{
method: "POST",
headers: {
"Content-Type": "application/json"
},
body: JSON.stringify({
email: cleanEmail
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
  "Unable to process password reset."
);

error.status = response.status;
error.data = data;

throw error;

}

return data;
}

/* ============================================
RESET PASSWORD
============================================ */

async function resetPassword(
token,
password
) {

const cleanToken = String(token || "");
const cleanPassword = String(password || "");

if (!cleanToken) {
throw new Error(
"Password reset token is missing."
);
}

if (!cleanPassword) {
throw new Error(
"Please enter a new password."
);
}

const response = await fetch(
"/api/auth/reset-password",
{
method: "POST",
headers: {
"Content-Type": "application/json"
},
body: JSON.stringify({
token: cleanToken,
password: cleanPassword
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
* log the customer in.
  */

clearUserId();

return data;
}

/* ============================================
PAGE GUARDS
============================================ */

function redirectIfLoggedIn() {

if (getUserId()) {

window.location.href =
  "dashboard.html";

}
}

function redirectIfLoggedOut() {

if (!getUserId()) {

window.location.href =
  "login.html";

}
}

/* ============================================
GLOBAL OBJECT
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

/* ============================================
BACKWARD COMPATIBILITY
============================================ */

window.getUserId =
getUserId;

window.setUserId =
setUserId;

window.clearUserId =
clearUserId;

window.userHeaders =
userHeaders;

window.authApi =
authApi;

window.loginUser =
loginUser;

window.logoutUser =
logoutUser;

window.getCurrentUser =
getCurrentUser;

window.requireLogin =
requireLogin;

window.registerUser =
registerUser;

window.resendVerificationEmail =
resendVerificationEmail;

window.forgotPassword =
forgotPassword;

window.resetPassword =
resetPassword;

window.redirectIfLoggedIn =
redirectIfLoggedIn;

window.redirectIfLoggedOut =
redirectIfLoggedOut;
