/** #1046: notifications sent to lawyers before the API fix carry client-app paths (/cases/…,
 * /client-requests…), which 404 here. Point them at this app's routes; any other link passes through. */
export function lawyerNotificationHref(link: string): string {
  if (link.startsWith("/cases/")) return `/homepage/case-portfolio/${link.slice("/cases/".length)}`;
  if (link === "/client-requests" || /^\/client-requests[/?]/.test(link)) return `/homepage${link}`;
  return link;
}
