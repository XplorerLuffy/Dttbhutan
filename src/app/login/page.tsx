import CarryNextLink from "@/components/auth/CarryNextLink";
import AuthLayout from "@/components/auth/AuthLayout";
import LoginForm from "@/components/auth/LoginForm";

export default function LoginPage() {
  return (
    <AuthLayout variant="welcome">
      <h1 className="text-center font-display text-3xl font-bold text-[#18334D]">Welcome!</h1>
      <p className="mb-6 mt-1 text-center text-sm text-stone-600">Log in to your DTT Bhutan account</p>

      <LoginForm />

      <div className="mt-6 border-t border-stone-200 pt-5 text-center text-sm text-stone-700">
        New to DTT Bhutan?{" "}
        <CarryNextLink href="/register" className="font-semibold text-[#18334D] underline">
          Create an account
        </CarryNextLink>
      </div>
    </AuthLayout>
  );
}
