const baseUrl = (
  process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000"
).replace(/\/+$/, "");

export async function request(path, { method = "GET", body, token } = {}) {
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  if (body) headers["Content-Type"] = "application/json";

  const controller = new AbortController();
  const timer = setTimeout(function () {
    return controller.abort();
  }, 15000);
  let response;
  let result;
  try {
    response = await fetch(baseUrl + path, {
      method,
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    result = await response.json();
  } catch {
    throw new Error(
      "Cannot reach Recipedia. Check your connection and API address, then try again."
    );
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const error = new Error(
      result.error || "Request failed. Please try again."
    );
    error.status = response.status;
    throw error;
  }
  return result.data;
}
