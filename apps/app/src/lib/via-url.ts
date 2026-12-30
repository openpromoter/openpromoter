/** A page on the founder's site with the partner's code on it: https://acme.com/?via=maya. */
export function viaUrl(site: string, param: string, code: string) {
  try {
    const u = new URL(site);
    u.searchParams.set(param, code);
    return u.toString();
  } catch {
    return `${site}?${param}=${code}`;
  }
}
