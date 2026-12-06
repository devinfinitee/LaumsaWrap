"use server";

import { headers } from "next/headers";
import type { DirectoryStudent } from "@/types";
import { getCampaignSettings } from "@/lib/data/campaign";
import { searchDirectory } from "@/lib/data/campaign";
import { getClientIp, hashIp } from "@/lib/utils/request";
import { consumeRateLimit } from "@/lib/utils/throttle";

/**
 * Directory lookup for the nomination picker. Returns only a name and level.
 * Throttled because it is callable without signing in.
 */
export async function searchStudents(query: string): Promise<DirectoryStudent[]> {
  if (typeof query !== "string" || query.trim().length < 2) return [];

  const settings = await getCampaignSettings();
  if (!settings.directory_search_enabled) return [];

  const requestHeaders = await headers();
  const ip = getClientIp(requestHeaders);
  const allowed = await consumeRateLimit("directory:ip", hashIp(ip), 300, 3_600);
  if (!allowed) return [];

  return searchDirectory(query, true);
}
