// One Google Tag Manager container for every site; a hostname lookup inside Tag Manager picks the
// GA4 property. The ID is public (visible in the browser), not a secret.
export const GTM_ID = "GTM-5PPN43SS"

// A host that is not listed loads nothing and shows no cookie banner.
export const GTM_HOSTS = new Set([
  // Production
  "uk.ilovelawyer.com",
  "ph.ilovelawyer.com",
  "kr.ilovelawyer.com",
  // Dev
  "uk-dev.ilovelawyer.com",
  "ph-dev.ilovelawyer.com",
  "kr-dev.ilovelawyer.com",
])
