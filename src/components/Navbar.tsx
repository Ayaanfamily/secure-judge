import { getSession } from "@/lib/auth";
import { NavbarClient } from "@/components/NavbarClient";

export async function Navbar() {
  const user = await getSession();
  return <NavbarClient user={user} />;
}
