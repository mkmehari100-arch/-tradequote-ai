import { Suspense } from "react";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { LandingPage } from "@/components/LandingPage";

async function LandingLoader() {
  await connection();
  const user = await getCurrentUser();
  return <LandingPage user={user} />;
}

export default function HomePage() {
  return (
    <Suspense fallback={<LandingPage user={null} />}>
      <LandingLoader />
    </Suspense>
  );
}
