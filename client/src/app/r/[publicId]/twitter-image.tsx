import { getPublicReport } from "@/lib/reports";
import { REPORT_IMAGE_ALT, REPORT_IMAGE_SIZE, renderReportImage } from "./report-image";

export const alt = REPORT_IMAGE_ALT;
export const size = REPORT_IMAGE_SIZE;
export const contentType = "image/png";

/** Dynamic preview image showing this report's savings figure. */
export default async function Image({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  return renderReportImage(await getPublicReport(publicId));
}
