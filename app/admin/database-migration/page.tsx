import { redirect } from "next/navigation";

export default function DatabaseMigrationRedirect() {
  redirect("/admin");
}
