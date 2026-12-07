import { getCurrentAdmin } from "@/lib/auth";
import { listSubmissions } from "@/lib/data/admin";
import { writeAudit } from "@/lib/utils/audit";
import { csvResponse, toCsv } from "@/lib/utils/csv";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return new Response("Not authorised", { status: 401 });
  }

  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  const level = url.searchParams.get("level") ?? "all";
  const status = url.searchParams.get("status") ?? "all";

  const { rows, configured } = await listSubmissions({
    q,
    level,
    status,
    page: 1,
    pageSize: 5000,
  });

  if (!configured) {
    return new Response("MongoDB is not configured.", { status: 503 });
  }

  const csv = toCsv(rows, [
    { header: "Name", value: (row) => row.full_name },
    { header: "Matric number", value: (row) => row.student_id },
    { header: "Email", value: (row) => row.email },
    { header: "Level", value: (row) => row.level_label },
    { header: "Level code", value: (row) => row.level_code },
    { header: "Status", value: (row) => row.status },
    { header: "Submitted at (UTC)", value: (row) => row.submitted_at },
    { header: "Nominations", value: (row) => row.nomination_count },
    { header: "Submission ID", value: (row) => row.id },
  ]);

  await writeAudit({
    actor: admin,
    action: "submissions.exported",
    entityType: "questionnaire_submission",
    metadata: { rows: rows.length, filters: { q, level, status } },
  });

  const stamp = new Date().toISOString().slice(0, 10);
  return csvResponse(csv, `friendship-wrapped-submissions-${stamp}.csv`);
}
