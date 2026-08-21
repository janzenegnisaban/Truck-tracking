const TOKEN_KEY = "fleettrack_token";
const USER_KEY = "fleettrack_user";
const COMPANY_KEY = "fleettrack_company";

function getToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || "null");
  } catch {
    return null;
  }
}

function getCompany() {
  try {
    return JSON.parse(localStorage.getItem(COMPANY_KEY) || "null");
  } catch {
    return null;
  }
}

function setSession(data) {
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.setItem(USER_KEY, JSON.stringify(data.user));
  localStorage.setItem(COMPANY_KEY, JSON.stringify(data.company));
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(COMPANY_KEY);
}

function requireOwnerPage() {
  if (!getToken()) {
    window.location.href = "/login.html";
    return false;
  }
  return true;
}

async function logout() {
  try {
    await api("/api/logout", { method: "POST" });
  } catch {
    /* still clear locally */
  }
  clearSession();
  window.location.href = "/login.html";
}
