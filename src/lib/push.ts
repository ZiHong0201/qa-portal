// The push services browsers use: Chrome, Edge and Android (Google), Firefox
// (Mozilla), Edge on Windows (Microsoft) and Safari (Apple). The portal sends
// to the address the browser reports, so anything else is refused: otherwise a
// made-up address could have the server call wherever its sender liked.
const PUSH_HOSTS = ["fcm.googleapis.com", "push.services.mozilla.com", "notify.windows.com", "push.apple.com"];

export function isPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    return (
      url.protocol === "https:" &&
      url.port === "" &&
      PUSH_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`))
    );
  } catch {
    return false;
  }
}
