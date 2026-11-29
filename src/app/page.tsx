import { redirect } from "next/navigation";
import { getMasterSession } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getMasterSession();
  if (session) {
    redirect("/dashboard");
  }
  redirect("/login");
}
