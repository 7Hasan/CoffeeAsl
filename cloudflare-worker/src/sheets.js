const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets";
const PUSH_TAB = "WebPushSubscriptions";
const PUSH_HEADERS = ["id", "subscription_json", "status", "created_at", "updated_at", "user_agent"];

// Reuse Google OAuth tokens across requests handled by the same warm Worker isolate.
let sharedAccessToken = null;
let sharedAccessTokenExpiresAt = 0;
let sharedAccessTokenPromise = null;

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
    "pkcs8", pemToBytes(serviceAccount.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]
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
  return {
    accessToken: result.access_token,
    expiresIn: Number(result.expires_in || 3600)
  };
}

function rowsToObjects(values = [], includeRowNumber = false) {
  if (!values.length) return [];
  const headers = values[0].map(value => String(value ?? "").trim());
  return values.slice(1).map((row, index) => {
    if (!row.some(value => value !== "" && value !== null && value !== undefined)) return null;
    const item = Object.fromEntries(headers.map((header, column) => [header, row[column] ?? ""]));
    if (includeRowNumber) item._rowNumber = index + 2;
    return item;
  }).filter(Boolean);
}

export function createGoogleSheetsRepository(env) {
  let pushTabPromise;
  async function accessToken() {
    if (!env.GOOGLE_SERVICE_ACCOUNT_JSON) throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON secret is not configured.");
    if (sharedAccessToken && sharedAccessTokenExpiresAt > Date.now() + 60000) {
      return sharedAccessToken;
    }
    if (!sharedAccessTokenPromise) {
      sharedAccessTokenPromise = createAccessToken(JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON))
        .then(result => {
          sharedAccessToken = result.accessToken;
          sharedAccessTokenExpiresAt = Date.now() + Math.max(60, result.expiresIn - 120) * 1000;
          return sharedAccessToken;
        })
        .finally(() => { sharedAccessTokenPromise = null; });
    }
    return sharedAccessTokenPromise;
  }

  function spreadsheetId() {
    if (!env.GOOGLE_SHEETS_SPREADSHEET_ID) throw new Error("GOOGLE_SHEETS_SPREADSHEET_ID is not configured.");
    return env.GOOGLE_SHEETS_SPREADSHEET_ID;
  }

  async function sheetsRequest(path, options = {}) {
    const token = await accessToken();
    const response = await fetch(`${SHEETS_API}/${spreadsheetId()}${path}`, {
      ...options,
      headers: { authorization: "Bearer " + token, ...(options.headers || {}) }
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error("Google Sheets request failed: " + (result.error?.message || response.status));
    return result;
  }

  async function readTab(tabName, includeRowNumber = false) {
    const range = encodeURIComponent(tabName + "!A:ZZ");
    const result = await sheetsRequest(`/values/${range}`);
    return rowsToObjects(result.values || [], includeRowNumber);
  }

  async function ensurePushTab() {
    if (!pushTabPromise) {
      pushTabPromise = (async () => {
        const metadata = await sheetsRequest("?fields=sheets.properties");
        const exists = (metadata.sheets || []).some(sheet => sheet.properties?.title === PUSH_TAB);
        if (!exists) {
          try {
            await sheetsRequest(":batchUpdate", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ requests: [{ addSheet: { properties: { title: PUSH_TAB } } }] })
            });
          } catch (error) {
            // Another concurrent request may have created the tab.
            const refreshed = await sheetsRequest("?fields=sheets.properties");
            if (!(refreshed.sheets || []).some(sheet => sheet.properties?.title === PUSH_TAB)) throw error;
          }
        }
        const headerRange = encodeURIComponent(PUSH_TAB + "!A1:F1");
        const existing = await sheetsRequest(`/values/${headerRange}`);
        const firstRow = existing.values?.[0] || [];
        if (!PUSH_HEADERS.every((header, index) => firstRow[index] === header)) {
          await sheetsRequest(`/values/${headerRange}?valueInputOption=RAW`, {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ values: [PUSH_HEADERS] })
          });
        }
      })().catch(error => {
        pushTabPromise = null;
        throw error;
      });
    }
    await pushTabPromise;
  }

  async function getPushRows() {
    await ensurePushTab();
    return readTab(PUSH_TAB, true);
  }

  async function savePushSubscription(id, subscription, userAgent) {
    const rows = await getPushRows();
    const existing = rows.find(row => row.id === id);
    const now = new Date().toISOString();
    const values = [[
      id,
      JSON.stringify(subscription),
      "active",
      existing?.created_at || now,
      now,
      String(userAgent || "").slice(0, 300)
    ]];
    if (existing) {
      const range = encodeURIComponent(`${PUSH_TAB}!A${existing._rowNumber}:F${existing._rowNumber}`);
      await sheetsRequest(`/values/${range}?valueInputOption=RAW`, {
        method: "PUT", headers: { "content-type": "application/json" },
        body: JSON.stringify({ values })
      });
    } else {
      const range = encodeURIComponent(PUSH_TAB + "!A:F");
      await sheetsRequest(`/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ values })
      });
    }
    return { id, status: "active", created_at: existing?.created_at || now, updated_at: now };
  }

  async function updatePushStatus(id, status) {
    const rows = await getPushRows();
    const existing = rows.find(row => row.id === id);
    if (!existing) return false;
    const range = encodeURIComponent(`${PUSH_TAB}!C${existing._rowNumber}:E${existing._rowNumber}`);
    await sheetsRequest(`/values/${range}?valueInputOption=RAW`, {
      method: "PUT", headers: { "content-type": "application/json" },
      body: JSON.stringify({ values: [[status, existing.created_at, new Date().toISOString()]] })
    });
    return true;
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
    },
    getPushRows,
    savePushSubscription,
    updatePushStatus
  };
}
