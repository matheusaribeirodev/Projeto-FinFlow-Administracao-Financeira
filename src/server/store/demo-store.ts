import "server-only";
import { DEFAULT_CATEGORIES, generateDemoDataset } from "@/lib/demo/generator";
import type { FinanceDataset } from "@/types/finance";

/**
 * Armazenamento em memória do Modo Demonstração.
 * Cada visitante (sid do cookie) recebe sua própria cópia dos dados fictícios,
 * então pode criar, editar e excluir à vontade sem afetar outros visitantes.
 *
 * Limitações conhecidas (aceitáveis para demo):
 *  • os dados somem quando o servidor reinicia (o visitante recebe uma cópia nova);
 *  • em ambiente serverless com várias instâncias, cada instância tem sua memória.
 *    Para produção use DATA_SOURCE=prisma.
 */

export interface DemoUser {
  name: string;
  email: string;
}

export interface Workspace {
  user: DemoUser;
  orgs: Map<string, FinanceDataset>;
  touchedAt: number;
}

const MAX_WORKSPACES = 500;

const globalForStore = globalThis as unknown as { __finflowStore?: Map<string, Workspace> };
const store = (globalForStore.__finflowStore ??= new Map<string, Workspace>());

function seedWorkspace(user: DemoUser): Workspace {
  const demo = generateDemoDataset();
  return { user, orgs: new Map([[demo.organization.id, demo]]), touchedAt: Date.now() };
}

/** Retorna o workspace do visitante, criando-o (com os dados da demo) se não existir */
export function getWorkspace(sid: string, fallbackUser: DemoUser): Workspace {
  let ws = store.get(sid);
  if (!ws) {
    if (store.size >= MAX_WORKSPACES) {
      // descarta o workspace usado há mais tempo
      const oldest = [...store.entries()].sort((a, b) => a[1].touchedAt - b[1].touchedAt)[0];
      if (oldest) store.delete(oldest[0]);
    }
    ws = seedWorkspace(fallbackUser);
    store.set(sid, ws);
  }
  ws.touchedAt = Date.now();
  return ws;
}

export function resetWorkspace(sid: string) {
  const ws = store.get(sid);
  const user = ws?.user ?? { name: "Visitante Demo", email: "demo@finflow.app" };
  store.set(sid, seedWorkspace(user));
}

export function emptyOrganization(id: string, name: string, document?: string): FinanceDataset {
  const slug = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return {
    organization: { id, name, slug, document },
    bankAccounts: [
      { id: `acc_${id}_main`, name: "Conta principal", type: "CHECKING", color: "#257de0", initialBalance: 0, includeInTotal: true },
      { id: `acc_${id}_cash`, name: "Caixa físico", type: "CASH", color: "#64748b", initialBalance: 0, includeInTotal: true },
    ],
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    costCenters: [],
    contacts: [],
    transactions: [],
  };
}
