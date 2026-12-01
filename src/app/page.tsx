import { redirect } from "next/navigation";

// Sem sessão o middleware já manda para /login
export default function Home() {
  redirect("/dashboard");
}
