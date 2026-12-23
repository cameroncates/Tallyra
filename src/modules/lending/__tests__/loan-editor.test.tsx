import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/shared/ui/toast";
import {
  addLoan,
  editLoan,
  logRepayment,
  removeLoan,
  undoRemoveLoan,
  undoRepayment,
  writeOff,
} from "../application/loan-actions";
import {
  EditLoanButton,
  LoanEditorProvider,
  LogRepaymentButton,
  useLoanEditor,
} from "../ui/loan-editor";
import { buildLoan, buildRepayment } from "./factories";

vi.mock("../application/loan-actions", () => ({
  addLoan: vi.fn(),
  editLoan: vi.fn(),
  removeLoan: vi.fn(),
  undoRemoveLoan: vi.fn(),
  logRepayment: vi.fn(),
  undoRepayment: vi.fn(),
  writeOff: vi.fn(),
  undoWriteOffLoan: vi.fn(),
}));

const TODAY = "2026-12-22";
const MOTHER = buildLoan({
  id: "loan-mother",
  person: "Mother",
  amountMinor: 13000,
  lentOn: "2026-12-03",
  backBy: "2027-02-28",
  repayments: [buildRepayment({ amountMinor: 5000, paidOn: "2026-12-15" })],
});

/** Stands in for the Add menu's "Money lent" choice. */
function NewLoanButton() {
  const { openNew } = useLoanEditor();
  return (
    <button type="button" onClick={openNew}>
      New loan
    </button>
  );
}

function renderEditor() {
  return render(
    <ToastProvider>
      <LoanEditorProvider
        currency="PKR"
        locale="en-US"
        defaultDate="2026-12-20"
        today={TODAY}
        people={["Mother", "Saleem"]}
      >
        <NewLoanButton />
        <EditLoanButton loan={MOTHER}>Mother</EditLoanButton>
        <LogRepaymentButton loan={MOTHER} />
      </LoanEditorProvider>
    </ToastProvider>,
  );
}

describe("recording a new loan", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("opens its own sheet, offering people lent to before", async () => {
    vi.mocked(addLoan).mockResolvedValue({ ok: true });
    renderEditor();

    await userEvent.click(screen.getByRole("button", { name: "New loan" }));
    const sheet = screen.getByRole("dialog", { name: "New loan" });

    expect(sheet).toHaveTextContent(
      "Money you'll get back. It isn't counted as spent.",
    );
    await userEvent.click(
      within(sheet).getByRole("button", { name: "Saleem" }),
    );
    expect(within(sheet).getByLabelText("Lent to")).toHaveValue("Saleem");
    await userEvent.type(within(sheet).getByLabelText("Amount"), "2,000");
    await userEvent.click(
      within(sheet).getByRole("button", { name: "Add loan" }),
    );

    expect(addLoan).toHaveBeenCalledWith({
      person: "Saleem",
      amount: "2,000",
      lentOn: "2026-12-20",
      backBy: "",
      note: "",
    });
  });

  it("doesn't offer names when editing a loan", async () => {
    renderEditor();

    await userEvent.click(screen.getByRole("button", { name: "Edit Mother" }));
    const sheet = screen.getByRole("dialog", { name: "Edit loan" });

    expect(
      within(sheet).queryByRole("button", { name: "Saleem" }),
    ).not.toBeInTheDocument();
  });
});

async function openRepayment() {
  await userEvent.click(
    screen.getByRole("button", { name: "Log a repayment from Mother" }),
  );
  return screen.getByRole("dialog", { name: "Repayment from Mother" });
}

describe("logging a repayment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("says what's owed and what will be left after this", async () => {
    renderEditor();
    const sheet = await openRepayment();

    expect(sheet).toHaveTextContent(/8,000 of PKR\s?13,000 still owed/);
    await userEvent.type(
      within(sheet).getByLabelText("Amount paid back"),
      "3000",
    );
    expect(
      within(sheet).getByRole("region", { name: "So far" }),
    ).toHaveTextContent(/After this.*5,000 still owed/);
    expect(
      within(sheet).getByRole("button", { name: /Log PKR\s?3,000/ }),
    ).toBeInTheDocument();
  });

  it("fills in all of it or half in one tap", async () => {
    renderEditor();
    const sheet = await openRepayment();

    await userEvent.click(within(sheet).getByRole("button", { name: /Half/ }));
    expect(within(sheet).getByLabelText("Amount paid back")).toHaveValue(
      "4,000",
    );
    await userEvent.click(
      within(sheet).getByRole("button", { name: /All of it/ }),
    );
    expect(within(sheet).getByLabelText("Amount paid back")).toHaveValue(
      "8,000",
    );
    expect(
      within(sheet).getByRole("region", { name: "So far" }),
    ).toHaveTextContent("Repaid in full");
  });

  it("logs it and offers Undo", async () => {
    vi.mocked(logRepayment).mockResolvedValue({
      ok: true,
      repaymentId: "repayment-new",
    });
    vi.mocked(undoRepayment).mockResolvedValue({ ok: true });
    renderEditor();
    const sheet = await openRepayment();

    await userEvent.type(
      within(sheet).getByLabelText("Amount paid back"),
      "3000",
    );
    await userEvent.click(
      within(sheet).getByRole("button", { name: /Log PKR\s?3,000/ }),
    );

    expect(logRepayment).toHaveBeenCalledWith("loan-mother", {
      amount: "3,000",
      paidOn: TODAY,
    });
    expect(
      await screen.findByText(/PKR\s?3,000 from Mother logged/),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(undoRepayment).toHaveBeenCalledWith("repayment-new");
  });

  it("shows the server's reason next to the field", async () => {
    vi.mocked(logRepayment).mockResolvedValue({
      ok: false,
      fieldErrors: { amount: "That's more than is still owed." },
    });
    renderEditor();
    const sheet = await openRepayment();

    await userEvent.type(
      within(sheet).getByLabelText("Amount paid back"),
      "100",
    );
    await userEvent.click(
      within(sheet).getByRole("button", { name: /Log PKR\s?100/ }),
    );

    expect(
      await within(sheet).findByText("That's more than is still owed."),
    ).toBeInTheDocument();
  });

  it("writes off what's left as an expense in the chosen category", async () => {
    vi.mocked(writeOff).mockResolvedValue({ ok: true, amountMinor: 8000 });
    renderEditor();
    const sheet = await openRepayment();

    await userEvent.click(
      within(sheet).getByRole("button", { name: "Write off what's left…" }),
    );
    expect(sheet).toHaveTextContent(
      /Count the PKR\s?8,000 that Mother still owes as spent/,
    );
    await userEvent.click(within(sheet).getByLabelText("Gifts & donations"));
    await userEvent.click(
      within(sheet).getByRole("button", { name: /Write off PKR\s?8,000/ }),
    );

    expect(writeOff).toHaveBeenCalledWith("loan-mother", { category: "gifts" });
    expect(
      await screen.findByText(/PKR\s?8,000 lent to Mother written off/),
    ).toBeInTheDocument();
  });
});

describe("editing a loan", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("opens the loan's details and saves changes", async () => {
    vi.mocked(editLoan).mockResolvedValue({ ok: true });
    renderEditor();

    await userEvent.click(screen.getByRole("button", { name: "Edit Mother" }));
    const sheet = screen.getByRole("dialog", { name: "Edit loan" });
    expect(within(sheet).getByLabelText("Lent to")).toHaveValue("Mother");
    expect(within(sheet).getByLabelText("Amount")).toHaveValue("13,000");

    await userEvent.clear(within(sheet).getByLabelText("Lent to"));
    await userEvent.type(within(sheet).getByLabelText("Lent to"), "Mom");
    await userEvent.click(
      within(sheet).getByRole("button", { name: "Save changes" }),
    );

    await waitFor(() =>
      expect(editLoan).toHaveBeenCalledWith("loan-mother", {
        person: "Mom",
        amount: "13,000",
        lentOn: "2026-12-03",
        backBy: "2027-02-28",
        note: "",
      }),
    );
  });

  it("deletes a loan at once and offers Undo", async () => {
    vi.mocked(removeLoan).mockResolvedValue({ ok: true });
    vi.mocked(undoRemoveLoan).mockResolvedValue({ ok: true });
    renderEditor();

    await userEvent.click(screen.getByRole("button", { name: "Edit Mother" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(removeLoan).toHaveBeenCalledWith("loan-mother");
    expect(
      await screen.findByText("Loan to Mother deleted"),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(undoRemoveLoan).toHaveBeenCalledWith("loan-mother");
  });

  it("suggests who a loan can be for without naming anyone", async () => {
    renderEditor();

    await userEvent.click(screen.getByRole("button", { name: "Edit Mother" }));
    expect(screen.getByLabelText("Lent to")).toHaveAttribute(
      "placeholder",
      "A friend, relative, colleague…",
    );
  });

  it("clears an optional back-by date", async () => {
    vi.mocked(editLoan).mockResolvedValue({ ok: true });
    renderEditor();

    await userEvent.click(screen.getByRole("button", { name: "Edit Mother" }));
    const sheet = screen.getByRole("dialog", { name: "Edit loan" });
    await userEvent.click(
      within(sheet).getByRole("button", { name: "Clear date" }),
    );
    await userEvent.click(
      within(sheet).getByRole("button", { name: "Save changes" }),
    );

    await waitFor(() =>
      expect(editLoan).toHaveBeenCalledWith(
        "loan-mother",
        expect.objectContaining({ backBy: "" }),
      ),
    );
  });
});
