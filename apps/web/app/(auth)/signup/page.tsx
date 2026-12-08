"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

// Sign up now lives as a tab on the unified /login page; this route stays so
// existing links/bookmarks to /signup keep working. The query string goes along:
// an admin's lawyer invitation links here as /signup?lawyerInvite=<token>.
function SignupRedirectContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", "signup");
    router.replace(`/login?${params.toString()}`);
  }, [router, searchParams]);

  return null;
}

export default function SignupRedirect() {
  // useSearchParams needs a Suspense boundary to keep the rest of the page static.
  return (
    <Suspense fallback={null}>
      <SignupRedirectContent />
    </Suspense>
  );
}
