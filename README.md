<div align="center">

<img src="src/app/icon.svg" width="56" alt="FinFlow" />

# FinFlow

**ERP financeiro para pequenas e médias empresas.**
Fluxo de caixa, contas a pagar e a receber, cartões, centros de custo, DRE e exportação. Tudo em uma interface rápida, com modo escuro.

![Next.js](https://img.shields.io/badge/Next.js_14-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Zod](https://img.shields.io/badge/Zod-3E67B1?style=flat-square&logo=zod&logoColor=white)

<!-- Depois do deploy, troque o link abaixo pela URL pública -->
**[🔗 Ver demonstração](#como-rodar-localmente)** · [Funcionalidades](#funcionalidades) · [Arquitetura](#arquitetura) · [Rodar localmente](#como-rodar-localmente)

<br />

<img src="docs/dashboard-light.png" alt="Visão geral do FinFlow" width="100%" />

</div>

---

## Sobre o projeto

O FinFlow é um sistema SaaS **multiempresa** de gestão financeira, inspirado na experiência de produtos como Stripe, Mercury e Linear. Fiz como projeto de portfólio para mostrar, na prática, como entrego um produto completo, do banco de dados à interface.

Para testar não precisa criar conta: clique em **"Entrar como visitante"** e você recebe **sua própria cópia** de uma empresa fictícia com 6 meses de movimentações. Pode criar, editar e excluir à vontade, sem afetar outros visitantes.

## Funcionalidades

| Módulo | Destaques |
|---|---|
| 📊 **Visão geral** | Saldo consolidado, receitas, despesas e lucro, com variação contra o período anterior de **mesma duração**; gráfico de fluxo de caixa; despesas por categoria; contas a vencer com baixa em 1 clique |
| 💸 **Transações** | Busca em tempo real, filtros combináveis (tipo, status, categoria, conta, centro de custo, datas), ordenação e paginação; receitas, despesas e transferências; **parcelamento** e **recorrência**; marcar como pago e estornar; duplicar |
| 🏦 **Contas e cartões** | Saldo calculado automaticamente; cartões com limite, fatura atual, fechamento e vencimento; atalho **Pagar fatura** |
| 🏷️ **Categorias** | Cor e ícone personalizáveis, ligação com o grupo do DRE e total movimentado no período |
| 📁 **Centros de custo** | Rentabilidade por projeto ou departamento, com orçamento e alerta de estouro |
| 📑 **Relatórios** | DRE simplificada mês a mês (regime de competência), com margens e detalhamento por categoria |
| ⬇️ **Exportação** | Transações filtradas e DRE em **Excel (.xlsx)**, **CSV** (padrão Excel BR) e **PDF** |
| 🏢 **Multiempresa** | Criar e alternar entre empresas com dados isolados |
| ⚙️ **Configurações** | Dados da empresa (CNPJ com máscara), perfil e restauração dos dados de demonstração |

**Detalhes de experiência:** modo claro e escuro, menu lateral recolhível, layout responsivo (desktop, tablet e celular), skeletons durante o carregamento, notificações de sucesso e erro, validação de formulários no navegador **e** no servidor, e gráficos com paleta testada para daltonismo.

## Capturas de tela

<table>
  <tr>
    <td width="50%"><img src="docs/transacoes.png" alt="Transações" /><p align="center"><sub>Transações com filtros e baixa rápida</sub></p></td>
    <td width="50%"><img src="docs/nova-transacao.png" alt="Novo lançamento" /><p align="center"><sub>Lançamento com parcelamento e recorrência</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/contas.png" alt="Contas e cartões" /><p align="center"><sub>Contas e cartões de crédito</sub></p></td>
    <td><img src="docs/relatorios.png" alt="DRE" /><p align="center"><sub>DRE mês a mês</sub></p></td>
  </tr>
  <tr>
    <td><img src="docs/dashboard-dark.png" alt="Modo escuro" /><p align="center"><sub>Modo escuro</sub></p></td>
    <td><img src="docs/centros-de-custo.png" alt="Centros de custo" /><p align="center"><sub>Centros de custo e orçamento</sub></p></td>
  </tr>
</table>

## Tecnologias

| Camada | Ferramentas |
|---|---|
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, componentes no padrão shadcn/ui (Radix UI), Lucide, Recharts |
| **Backend** | Server Components, Server Actions e Route Handlers |
| **Dados** | Prisma ORM + PostgreSQL (Neon ou Supabase), ou repositório em memória no modo demonstração |
| **Formulários** | React Hook Form + Zod (os mesmos schemas validam no cliente e no servidor) |
| **Exportação** | ExcelJS (.xlsx), PDFKit (.pdf) e CSV |
| **UX** | next-themes, Sonner (toasts), skeletons com `loading.tsx` |

## Arquitetura

A interface nunca acessa o banco diretamente. Ela conversa com **services** (regras de negócio), que dependem de uma **interface de repositório**. Por isso a mesma aplicação roda com PostgreSQL ou com dados em memória, sem mudar uma linha da UI.

```
UI (Server/Client Components)
        │
        ▼
Server Actions ──► Services (regras de negócio puras)
                        │
                        ▼
              FinanceRepository (interface)
               ┌────────┴────────┐
               ▼                 ▼
        PrismaRepository   MockRepository
         (PostgreSQL)     (demo, 1 cópia por visitante)
```

```
prisma/
  schema.prisma          # 16 models, multi-tenant, valores em Decimal(14,2)
  seed.ts                # 6 meses de dados da empresa fictícia
src/
  app/
    (auth)/login/        # login demo e por e-mail
    (app)/               # área logada: dashboard, transacoes, contas,
                         # categorias, centros-de-custo, relatorios, configuracoes
    api/export/          # rotas de exportação CSV / XLSX / PDF
  components/            # ui/ (primitivos) + componentes por módulo
  server/
    actions/             # Server Actions: validação Zod → service → revalidate
    services/            # dashboard, transações, contas, relatórios, exportação
    repositories/        # interface + implementações Prisma e Mock
    store/               # dados em memória por visitante (modo demo)
    session.ts           # contexto da requisição: usuário, repo e empresa ativa
  lib/                   # validação, datas, períodos, paleta de gráficos
  types/                 # tipos de domínio e DTOs (independentes do ORM)
  middleware.ts          # protege a área logada
```

### Decisões que valem destacar

- **Multi-tenant por linha:** toda tabela de negócio tem `organizationId`, e o acesso passa por `Membership` com papéis (`OWNER`, `ADMIN`, `FINANCE`, `VIEWER`).
- **Dinheiro em `Decimal`**, nunca em `Float`.
- **Três datas por lançamento:** competência (DRE), vencimento e pagamento (fluxo de caixa).
- **"Atrasado" é calculado, não gravado**, então nunca fica desatualizado.
- **Comparação justa de períodos:** "este mês" até o dia 18 é comparado com o dia 1 a 18 do mês anterior, e não com o mês inteiro.
- **Datas de calendário trafegam como `yyyy-MM-dd`**, evitando erros de fuso entre o servidor e o navegador.

## Como rodar localmente

**Pré-requisito:** [Node.js](https://nodejs.org) 18.17 ou mais recente.

```bash
git clone https://github.com/matheusaribeirodev/finflow-erp.git
cd finflow-erp
npm install
npm run dev
```

Acesse **http://localhost:3000** e clique em **"Entrar como visitante (demo)"**. Não precisa de banco de dados.

> **Windows:** se o PowerShell bloquear o `npm` ("running scripts is disabled"), rode uma vez
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` ou use o Prompt de Comando.

### Usando PostgreSQL (opcional)

```bash
cp .env.example .env      # preencha DATABASE_URL e DIRECT_URL (Neon / Supabase)
npm run db:push           # cria as tabelas
npm run db:seed           # popula com os dados de demonstração
DATA_SOURCE=prisma npm run dev
```

### Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` / `npm start` | Build e servidor de produção |
| `npm run typecheck` | Checagem de tipos |
| `npm run db:push` / `db:seed` / `db:studio` | Banco de dados (Prisma) |

## Deploy

No modo demonstração os dados ficam na memória do servidor. Por isso, use uma plataforma com **servidor Node contínuo**, como **Render**, Railway ou Fly.io:

- **Build command:** `npm install && npm run build`
- **Start command:** `npm start`

Em plataformas serverless, como a Vercel, cada instância tem a própria memória. Nesse caso configure um PostgreSQL e use `DATA_SOURCE=prisma`.

## Próximos passos

- [ ] Autenticação real com Auth.js (magic link + provider de demonstração)
- [ ] Conciliação bancária com importação de OFX
- [ ] Anexos de nota fiscal e boleto por lançamento
- [ ] Testes automatizados (Vitest nos services, Playwright nos fluxos)

## Autor

**Matheus Augusto Ribeiro** · Desenvolvedor Full Stack & UI Designer

[![GitHub](https://img.shields.io/badge/GitHub-matheusaribeirodev-181717?style=flat-square&logo=github)](https://github.com/matheusaribeirodev)
[![Instagram](https://img.shields.io/badge/Instagram-@ribeiir0x-E4405F?style=flat-square&logo=instagram&logoColor=white)](https://instagram.com/ribeiir0x)
[![E-mail](https://img.shields.io/badge/E--mail-matheus.a.ribeiroo@gmail.com-EA4335?style=flat-square&logo=gmail&logoColor=white)](mailto:matheus.a.ribeiroo@gmail.com)

> Precisa de um sistema sob medida para a sua empresa? Entre em contato.

<sub>Todos os dados exibidos (empresas, clientes e valores) são fictícios.</sub>
