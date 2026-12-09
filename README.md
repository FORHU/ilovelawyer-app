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

Build the web app with `NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO=true` to mark Organization and Plans as coming soon and start new, uninvited lawyers solo on PH, UK, and KR. Unset the variable (or set it to `false`) and rebuild to restore the regular menus, pages, and signup choice.
