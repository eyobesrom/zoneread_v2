import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";

// AuthForm reads ?next= via useSearchParams, which Next requires inside a Suspense
// boundary. force-dynamic because the destination depends on the request URL.
export const dynamic = "force-dynamic";

export default function SignupPage() {
  return (
    <Suspense fallback={<main className="max-w-md mx-auto px-5 pt-14 pb-20" />}>
      <AuthForm mode="signup" />
    </Suspense>
  );
}
