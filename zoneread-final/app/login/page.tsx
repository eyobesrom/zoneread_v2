import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="max-w-md mx-auto px-5 pt-14 pb-20" />}>
      <AuthForm mode="signin" />
    </Suspense>
  );
}
