export function studioUrl() {
  const { protocol, hostname } = location;
  return import.meta.env.VITE_STUDIO_URL || (hostname === "localhost" || hostname === "127.0.0.1"
    ? `${protocol}//${hostname}:8099/`
    : `${protocol}//studio.${hostname}/`);
}

export function mediaryUrl() {
  const { protocol, hostname } = location;
  return import.meta.env.VITE_MEDIARY_URL || (hostname === "localhost" || hostname === "127.0.0.1"
    ? `${protocol}//${hostname}:8098/`
    : `${protocol}//${hostname.replace(/^studio\./, "")}/`);
}
