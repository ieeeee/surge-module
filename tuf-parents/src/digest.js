// Surge-only code. The browser bundle does not contain the router credentials or login flow.
function digestLogin(bytes) {
  // Surge WebView has crypto.getRandomValues but does not always expose crypto.subtle.
  const module = { exports: {} };
  __DIGEST_LIBRARY__
  return module.exports.sha256(bytes);
}
