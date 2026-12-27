import { SignupForm } from "@/components/myComponents/subs/signup";
import { getSession } from "@/lib/getSession";
import { redirect } from "next/navigation";

const Register = async () => {
  const session = await getSession();
  const user = session?.user;
  if (user) redirect("/");

  return (
    <main className="mx-auto mt-10 w-full max-w-2xl px-4">
      <SignupForm standalone />
    </main>
  );
};
export default Register;
