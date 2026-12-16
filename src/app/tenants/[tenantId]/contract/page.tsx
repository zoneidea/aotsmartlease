import LeaseRecordPage from "@/components/LeaseRecordPage";
export default async function Page({ params }: { params: Promise<{ tenantId: string }> }) { const { tenantId } = await params; return <LeaseRecordPage id={tenantId} mode="contract"/>; }
