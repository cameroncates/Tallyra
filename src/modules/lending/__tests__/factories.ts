import type { Loan, NewLoan, Repayment } from "../domain/loan";

export function buildNewLoan(overrides: Partial<NewLoan> = {}): NewLoan {
  return {
    person: "Mother",
    amountMinor: 1300000,
    lentOn: "2026-12-03",
    backBy: null,
    note: null,
    ...overrides,
  };
}

let sequence = 0;

export function buildRepayment(overrides: Partial<Repayment> = {}): Repayment {
  sequence += 1;
  return {
    id: `repayment-${sequence}`,
    amountMinor: 500000,
    paidOn: "2026-12-15",
    ...overrides,
  };
}

export function buildLoan(overrides: Partial<Loan> = {}): Loan {
  sequence += 1;
  return {
    id: `loan-${sequence}`,
    repayments: [],
    writeOff: null,
    ...buildNewLoan(),
    ...overrides,
  };
}
