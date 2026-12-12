import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, error } = await searchParams;
  return (
    <>
      <h1 className="text-xl font-semibold text-slate-900">Sign in</h1>
      <p className="mt-1 mb-6 text-sm text-slate-500">Welcome back. Enter your details to continue.</p>
      <LoginForm
        next={typeof next === "string" ? next : undefined}
        linkError={error === "link" ? "That link is invalid or has expired. Please request a new one." : undefined}
      />
    </>
  );
}
