/**
 * Paleta categórica validada (CVD + contraste) em claro e escuro.
 * A ordem dos slots é o mecanismo de segurança para daltonismo — não reordenar.
 * Categorias guardam a cor do modo claro; no escuro usamos o passo equivalente.
 */
export const CATEGORICAL_LIGHT = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"] as const;
export const CATEGORICAL_DARK = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"] as const;

const LIGHT_TO_DARK = new Map<string, string>(CATEGORICAL_LIGHT.map((c, i) => [c, CATEGORICAL_DARK[i]]));

/** Cor neutra para o agrupamento "Outros" */
export const OTHER_COLOR = { light: "#a3a3a3", dark: "#6b6b6b" };

export function seriesColor(hex: string, theme: "light" | "dark" | undefined) {
  if (theme !== "dark") return hex;
  return LIGHT_TO_DARK.get(hex.toLowerCase()) ?? hex;
}

/** Séries do gráfico de fluxo de caixa (slots 1 e 2 da paleta) */
export const FLOW_COLORS = {
  income: { light: CATEGORICAL_LIGHT[0], dark: CATEGORICAL_DARK[0] },
  expense: { light: CATEGORICAL_LIGHT[1], dark: CATEGORICAL_DARK[1] },
};
