import {
  firstSearchParam,
  type SearchParamValue,
} from "@/shared/lib/search-params";
import { CALLBACK_URL_PARAM, toSafeCallbackUrl } from "../domain/routes";
import { describeSignInError } from "../domain/sign-in-error";
import { SignInForm } from "./sign-in-form";

interface SignInPanelProps {
  searchParams: Promise<Record<string, SearchParamValue>>;
}

/**
 * Reads the query, so it renders inside a Suspense boundary.
 * Signed-in visitors never get here: the proxy redirects them first.
 */
export async function SignInPanel({ searchParams }: SignInPanelProps) {
  const params = await searchParams;

  return (
    <SignInForm
      callbackUrl={toSafeCallbackUrl(
        firstSearchParam(params[CALLBACK_URL_PARAM]),
      )}
      notice={describeSignInError(firstSearchParam(params.error))}
    />
  );
}
