import { redirect } from "next/navigation";
import { AuditCenter } from "../../../components/audit/audit-center";
import { resolveCurrentWorkspaceId } from "../../../lib/current-workspace";

export default async function AuditPage() {
  const workspaceId = await resolveCurrentWorkspaceId();

  if (!workspaceId) {
    redirect("/login");
  }

  return <AuditCenter workspaceId={workspaceId} />;
}
