# shadcn/ui monorepo template

This is a Next.js monorepo template with shadcn/ui.

## Adding components

To add components to your app, run the following command at the root of your `web` app:

```bash
pnpm dlx shadcn@latest add button -c apps/web
```

This will place the ui components in the `packages/ui/src/components` directory.

## Using components

To use the components in your app, import them from the `ui` package.

```tsx
import { Button } from "@workspace/ui/components/button";
```

## Lawyer demo mode

Build the web app with `NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO=true` to mark Organization and Plans as coming soon and start new, uninvited lawyers solo on PH, UK, and KR. With the variable unset or `false`, the build uses the tenant defaults. PH marks both pages as coming soon. UK marks Organization as coming soon and keeps Plans available. KR keeps both available. PH and UK use automatic solo setup by default, while KR offers a workspace choice. In demo mode, returning lawyers who still need a workspace keep their choice, and pending organization invitations can still be accepted or declined.

In GitHub Actions, setting the repository variable `NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO` to the exact lowercase value `true` enables demo mode for every build that inherits it, including Dev, shared production, and the separate UK image. An unset, blank, or other value disables it. Each workflow writes the flag to `apps/web/.env.staging` before building the image. Changing the setting requires rebuilding and deploying each affected image.

To enable only Dev, leave the repository variable unset or `false` and set the same variable to `true` in the `staging` GitHub environment. The shared production build uses the `production` environment for its override. The UK image builds before approval in a job with no environment, so it uses the repository value. UK approval and promotion operate on the already-built image.
