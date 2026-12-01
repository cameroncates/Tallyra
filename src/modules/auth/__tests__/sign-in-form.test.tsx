import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { signInWithEmail, signInWithGoogle } from "../application/actions";
import { SignInForm } from "../ui/sign-in-form";

vi.mock("../application/actions", () => ({
  signInWithEmail: vi.fn(),
  signInWithGoogle: vi.fn(),
}));

const signInWithEmailMock = vi.mocked(signInWithEmail);
const signInWithGoogleMock = vi.mocked(signInWithGoogle);

function renderForm(notice: string | null = null) {
  return render(<SignInForm callbackUrl="/goals" notice={notice} />);
}

describe("SignInForm", () => {
  beforeEach(() => {
    signInWithEmailMock.mockReset();
    signInWithGoogleMock.mockReset();
  });

  it("offers Google and email sign-in", () => {
    renderForm();

    expect(
      screen.getByRole("button", { name: "Continue with Google" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute(
      "autocomplete",
      "email",
    );
    expect(
      screen.getByRole("button", { name: "Email me a sign-in link" }),
    ).toBeInTheDocument();
  });

  it("does not show an alert when there is nothing to report", () => {
    renderForm();

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows a notice carried over from a failed sign-in", () => {
    renderForm("That sign-in link has expired.");

    expect(screen.getByRole("alert")).toHaveTextContent(
      "That sign-in link has expired.",
    );
  });

  it("sends the email and the callback URL to the server action", async () => {
    signInWithEmailMock.mockResolvedValue({ email: "", error: null });
    renderForm();

    await userEvent.type(screen.getByLabelText("Email"), "sam@example.com");
    await userEvent.click(
      screen.getByRole("button", { name: "Email me a sign-in link" }),
    );

    expect(signInWithEmailMock).toHaveBeenCalledOnce();
    const formData = signInWithEmailMock.mock.calls[0]?.[1];
    expect(formData?.get("email")).toBe("sam@example.com");
    expect(formData?.get("callbackUrl")).toBe("/goals");
  });

  it("shows the server's validation error next to the field and keeps what was typed", async () => {
    signInWithEmailMock.mockResolvedValue({
      email: "sam@",
      error: "Enter a valid email address.",
    });
    renderForm();

    await userEvent.type(screen.getByLabelText("Email"), "sam@");
    await userEvent.click(
      screen.getByRole("button", { name: "Email me a sign-in link" }),
    );

    const error = await screen.findByText("Enter a valid email address.");
    const input = screen.getByLabelText("Email");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Enter a valid email address.");
    expect(input).toHaveValue("sam@");
    expect(error).toHaveAttribute("role", "alert");
  });

  it("passes the callback URL to Google sign-in", async () => {
    signInWithGoogleMock.mockResolvedValue(undefined);
    renderForm();

    await userEvent.click(
      screen.getByRole("button", { name: "Continue with Google" }),
    );

    expect(signInWithGoogleMock).toHaveBeenCalledOnce();
    expect(signInWithGoogleMock.mock.calls[0]?.[0].get("callbackUrl")).toBe(
      "/goals",
    );
  });
});
