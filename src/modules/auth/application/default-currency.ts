import "server-only";
import { headers } from "next/headers";
import { detectCurrency } from "@/shared/lib/currency";

/** Vercel's geo-IP header; absent locally, where the browser languages are used instead. */
const COUNTRY_HEADER = "x-vercel-ip-country";

/** The currency a new account starts with, based on where the sign-up request came from. */
export async function detectRequestCurrency(): Promise<string> {
  const requestHeaders = await headers();
  return detectCurrency({
    countryCode: requestHeaders.get(COUNTRY_HEADER),
    acceptLanguage: requestHeaders.get("accept-language"),
  });
}
