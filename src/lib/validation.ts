import { z } from "zod";
import { isDateKey } from "@/lib/dates";

/**
 * Schemas Zod compartilhados entre o formulário (React Hook Form, no navegador)
 * e as Server Actions (revalidação no servidor — nunca confiar no cliente).
 * Selects vazios chegam como "" e são tratados como "não informado".
 */

const dateKey = z.string().refine(isDateKey, "Data inválida");
const optionalId = z.string().optional();
const money = z
  .number({ invalid_type_error: "Informe o valor", required_error: "Informe o valor" })
  .finite()
  .max(999_999_999, "Valor muito alto");

export const TRANSACTION_TYPES = ["INCOME", "EXPENSE", "TRANSFER"] as const;
export const FREQUENCIES = ["WEEKLY", "MONTHLY", "QUARTERLY", "YEARLY"] as const;

export const transactionFormSchema = z
  .object({
    type: z.enum(TRANSACTION_TYPES),
    description: z.string().trim().min(2, "Informe uma descrição").max(120, "Máximo de 120 caracteres"),
    amount: money.positive("O valor deve ser maior que zero"),
    dueDate: dateKey,
    competenceDate: z.string().optional(),
    bankAccountId: z.string().min(1, "Selecione a conta"),
    destinationAccountId: optionalId,
    categoryId: optionalId,
    costCenterId: optionalId,
    contactId: optionalId,
    paid: z.boolean(),
    notes: z.string().max(500, "Máximo de 500 caracteres").optional(),
    repeat: z.enum(["NONE", "INSTALLMENTS", "RECURRING"]),
    installments: z.number({ invalid_type_error: "Informe um número" }).int().min(2, "Mínimo de 2 parcelas").max(60, "Máximo de 60 parcelas").optional(),
    frequency: z.enum(FREQUENCIES).optional(),
    occurrences: z.number({ invalid_type_error: "Informe um número" }).int().min(2, "Mínimo de 2 ocorrências").max(60, "Máximo de 60 ocorrências").optional(),
  })
  .superRefine((v, ctx) => {
    if (v.type === "TRANSFER") {
      if (!v.destinationAccountId) ctx.addIssue({ code: "custom", path: ["destinationAccountId"], message: "Selecione a conta de destino" });
      else if (v.destinationAccountId === v.bankAccountId)
        ctx.addIssue({ code: "custom", path: ["destinationAccountId"], message: "Origem e destino devem ser diferentes" });
    } else if (!v.categoryId) {
      ctx.addIssue({ code: "custom", path: ["categoryId"], message: "Selecione a categoria" });
    }
    if (v.competenceDate && !isDateKey(v.competenceDate))
      ctx.addIssue({ code: "custom", path: ["competenceDate"], message: "Data inválida" });
    if (v.repeat === "INSTALLMENTS" && !v.installments)
      ctx.addIssue({ code: "custom", path: ["installments"], message: "Informe o número de parcelas" });
    if (v.repeat === "RECURRING") {
      if (!v.occurrences) ctx.addIssue({ code: "custom", path: ["occurrences"], message: "Informe quantas vezes repete" });
      if (!v.frequency) ctx.addIssue({ code: "custom", path: ["frequency"], message: "Selecione a frequência" });
    }
  });
export type TransactionFormValues = z.infer<typeof transactionFormSchema>;

export const ACCOUNT_TYPES = ["CHECKING", "SAVINGS", "CASH", "INVESTMENT", "CREDIT_CARD"] as const;
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida");

export const accountFormSchema = z
  .object({
    name: z.string().trim().min(2, "Informe o nome").max(60),
    type: z.enum(ACCOUNT_TYPES),
    institution: z.string().trim().max(60).optional(),
    color: hexColor,
    initialBalance: money,
    includeInTotal: z.boolean(),
    creditLimit: money.positive("Informe o limite").optional(),
    closingDay: z.number({ invalid_type_error: "Informe o dia" }).int().min(1, "Entre 1 e 28").max(28, "Entre 1 e 28").optional(),
    dueDay: z.number({ invalid_type_error: "Informe o dia" }).int().min(1, "Entre 1 e 28").max(28, "Entre 1 e 28").optional(),
    paymentAccountId: optionalId,
  })
  .superRefine((v, ctx) => {
    if (v.type !== "CREDIT_CARD") return;
    if (!v.creditLimit) ctx.addIssue({ code: "custom", path: ["creditLimit"], message: "Informe o limite" });
    if (!v.closingDay) ctx.addIssue({ code: "custom", path: ["closingDay"], message: "Informe o dia de fechamento" });
    if (!v.dueDay) ctx.addIssue({ code: "custom", path: ["dueDay"], message: "Informe o dia de vencimento" });
  });
export type AccountFormValues = z.infer<typeof accountFormSchema>;

export const DRE_GROUPS = [
  "GROSS_REVENUE",
  "DEDUCTIONS",
  "COST_OF_SERVICES",
  "OPERATING_EXPENSES",
  "FINANCIAL_RESULT",
  "INCOME_TAX",
  "NON_OPERATING",
] as const;

export const categoryFormSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome").max(40),
  type: z.enum(["INCOME", "EXPENSE"]),
  color: hexColor,
  icon: z.string().min(1),
  dreGroup: z.enum(DRE_GROUPS),
});
export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

export const costCenterFormSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome").max(50),
  code: z.string().trim().max(12).optional(),
  color: hexColor,
  budget: money.nonnegative("O orçamento não pode ser negativo").optional(),
});
export type CostCenterFormValues = z.infer<typeof costCenterFormSchema>;

export const organizationFormSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da empresa").max(80),
  document: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || v.replace(/\D/g, "").length === 14, "CNPJ deve ter 14 dígitos"),
});
export type OrganizationFormValues = z.infer<typeof organizationFormSchema>;

export const profileFormSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome").max(60),
  email: z.string().trim().email("E-mail inválido"),
});
export type ProfileFormValues = z.infer<typeof profileFormSchema>;

export const loginFormSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido"),
  name: z.string().trim().max(60).optional(),
});
