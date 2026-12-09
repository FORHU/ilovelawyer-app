/** Opt in for all lawyer sites at build time. Unset the variable and rebuild to restore the regular UI. */
export const organizationAndPlansStatus = process.env.NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO === "true"
  ? "coming-soon"
  : "available"
