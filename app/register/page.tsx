import { redirect } from "next/navigation";

/** Las cuentas las crea el Super Admin; el registro ya no existe. */
export default function Pagina() {
  redirect("/login");
}
