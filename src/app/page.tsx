import { AuthShell } from "@/components/auth-shell";
import { WarmlyApp } from "@/components/warmly-app";
import { getSupabaseProjectHost, hasSupabaseEnv } from "@/lib/supabase/env";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export default async function Home() {
  const supabaseProjectHost = getSupabaseProjectHost();

  if (!hasSupabaseEnv()) {
    return <AuthShell supabaseProjectHost="Supabase env is missing" />;
  }

  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return <AuthShell supabaseProjectHost={supabaseProjectHost} />;
  }

  return (
    <WarmlyApp
      hasSupabaseConnection
      supabaseProjectHost={supabaseProjectHost}
      userEmail={user.email ?? ""}
    />
  );
}
