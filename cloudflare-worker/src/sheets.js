const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets";

function base64url(input) {
  const bytes = input instanceof Uint8Array ? input : new TextEncoder().encode(input);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function pemToBytes(pem) {
  const body = pem.replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "").replace(/\s/g, "");
  const binary = atob(body);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

async function createAccessToken(serviceAccount) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64url(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: "https://www.googleapis.com/auth/spreadsheets",
    aud: GOOGLE_TOKEN_URL,
    iat: now,
    exp: now + 3500
  }));
  const unsigned = header + "." + claims;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToBytes(serviceAccount.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned));
  const assertion = unsigned + "." + base64url(new Uint8Array(signature));
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion
    })
  });
  const result = await response.json();
  if (!response.ok || !result.access_token) {
    throw new Error("Google service-account authentication failed: " + (result.error_description || result.error || response.status));
  }
  return result.access_token;
}

function rowsToObjects(values = []) {
  if (!values.length) return [];
  const headers = values[0].map(value => String(value ?? "").trim());
  return values.slice(1).filter(row => row.some(value => value !== "" && value !== null && value !== undefined))
    .map(row => Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""])));
}

export function createGoogleSheetsRepository(env) {
  let tokenPromise;
  async function accessToken() {
    if (!tokenPromise) {
      if (!env.GOOGLE_SERVICE_ACCOUNT_JSON) throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON secret is not configured.");
      tokenPromise = createAccessToken(JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON));
    }
    return tokenPromise;
  }

  async function readTab(tabName) {
    const token = await accessToken();
    const spreadsheetId = env.GOOGLE_SHEETS_SPREADSHEET_ID;
    if (!spreadsheetId) throw new Error("GOOGLE_SHEETS_SPREADSHEET_ID is not configured.");
    const range = encodeURIComponent(tabName + "!A:ZZ");
    const response = await fetch(`${SHEETS_API}/${spreadsheetId}/values/${range}`, {
      headers: { authorization: "Bearer " + token }
    });
    const result = await response.json();
    if (!response.ok) throw new Error("Google Sheets read failed for " + tabName + ": " + (result.error?.message || response.status));
    return rowsToObjects(result.values || []);
  }

  return {
    async getPublicCatalog() {
      const [products, variants, images, origins, categories] = await Promise.all([
        readTab("Products"),
        readTab("ProductVariants"),
        readTab("ProductImages"),
        readTab("Origins"),
        readTab("Categories")
      ]);
      return {
        products: products.filter(row => String(row.status).toLowerCase() === "active"),
        variants: variants.filter(row => String(row.status).toLowerCase() === "active"),
        images: images.filter(row => String(row.status).toLowerCase() === "active"),
        origins,
        categories
      };
    }
  };
}
