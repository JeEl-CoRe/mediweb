import { redirect } from "next/navigation";

export default function LoginRedirectPage(): never {
  redirect("/?mode=login");
}
