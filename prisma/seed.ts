/**
 * Seed — popula o banco com 6 meses de movimentações da "Nimbus Tecnologia".
 * Executar: npm run db:seed   (idempotente: recria a organização demo)
 */
import { PrismaClient, Prisma } from "@prisma/client";
import { generateDemoDataset } from "../src/lib/demo/generator";

const prisma = new PrismaClient();

async function main() {
  const data = generateDemoDataset();
  const { organization: org } = data;

  console.log(`🌱 Seed: ${org.name} — ${data.transactions.length} transações`);

  // Recria do zero (cascade remove tudo que pertence à organização)
  await prisma.organization.deleteMany({ where: { id: org.id } });

  const demoUser = await prisma.user.upsert({
    where: { email: process.env.DEMO_USER_EMAIL ?? "demo@finflow.app" },
    update: {},
    create: {
      email: process.env.DEMO_USER_EMAIL ?? "demo@finflow.app",
      name: "Visitante Demo",
      isDemo: true,
    },
  });

  await prisma.organization.create({
    data: {
      id: org.id,
      name: org.name,
      slug: org.slug,
      document: org.document,
      memberships: { create: { userId: demoUser.id, role: "ADMIN" } },
    },
  });

  // Saldo materializado = inicial + Σ PAID
  const balance = new Map(data.bankAccounts.map((a) => [a.id, a.initialBalance]));
  for (const t of data.transactions) {
    if (t.status !== "PAID") continue;
    const delta = t.type === "INCOME" ? t.amount : -t.amount;
    balance.set(t.bankAccountId, (balance.get(t.bankAccountId) ?? 0) + delta);
    if (t.type === "TRANSFER" && t.destinationAccountId) {
      balance.set(t.destinationAccountId, (balance.get(t.destinationAccountId) ?? 0) + t.amount);
    }
  }

  await prisma.bankAccount.createMany({
    data: data.bankAccounts.map((a) => ({
      id: a.id,
      organizationId: org.id,
      name: a.name,
      type: a.type,
      institution: a.institution,
      color: a.color,
      initialBalance: new Prisma.Decimal(a.initialBalance),
      currentBalance: new Prisma.Decimal((balance.get(a.id) ?? 0).toFixed(2)),
      includeInTotal: a.includeInTotal,
      creditLimit: a.creditLimit != null ? new Prisma.Decimal(a.creditLimit) : null,
      closingDay: a.closingDay,
      dueDay: a.dueDay,
      paymentAccountId: a.type === "CREDIT_CARD" ? "acc_itau" : null,
    })),
  });

  await prisma.category.createMany({
    data: data.categories.map((c) => ({ ...c, organizationId: org.id })),
  });
  await prisma.costCenter.createMany({
    data: data.costCenters.map((c) => ({ ...c, organizationId: org.id })),
  });
  await prisma.contact.createMany({
    data: data.contacts.map((c) => ({ ...c, organizationId: org.id })),
  });

  await prisma.transaction.createMany({
    data: data.transactions.map((t) => ({
      id: t.id,
      organizationId: org.id,
      type: t.type,
      status: t.status,
      description: t.description,
      amount: new Prisma.Decimal(t.amount.toFixed(2)),
      competenceDate: t.competenceDate,
      dueDate: t.dueDate,
      paidAt: t.paidAt,
      bankAccountId: t.bankAccountId,
      destinationAccountId: t.destinationAccountId,
      categoryId: t.categoryId,
      costCenterId: t.costCenterId,
      contactId: t.contactId,
      installmentGroupId: t.installmentGroupId,
      installmentNumber: t.installmentNumber,
      installmentTotal: t.installmentTotal,
      createdById: demoUser.id,
    })),
  });

  console.log("✅ Seed concluído. Login demo:", demoUser.email);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
