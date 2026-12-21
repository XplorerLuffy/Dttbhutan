import Link from "next/link";
import AuthLayout from "@/components/auth/AuthLayout";
import LoginForm from "@/components/auth/LoginForm";

export default function LoginPage() {
  return (
    <AuthLayout variant="welcome">
      <h1 className="text-center font-display text-3xl font-bold text-[#18334D]">Partner log in</h1>
      <p className="mb-6 mt-1 text-center text-sm text-stone-600">
        For hotels, transport operators and guides. Booking a tour needs no account.
      </p>

      <LoginForm />

      <div className="mt-6 border-t border-stone-200 pt-5 text-center text-sm text-stone-700">
        Not a partner yet?{" "}
        <Link href="/register" className="font-semibold text-[#18334D] underline">
          Apply here
        </Link>
      </div>
    </AuthLayout>
  );
}
