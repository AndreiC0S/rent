"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { kindLabels, kindPlural, type ResourceKind } from "@/shared/api";
import { getCompanyFeatures } from "./api";
import type { CompanyFeatures } from "./types";

const DEFAULT: CompanyFeatures = { enabledKinds: ["vehicle"], efacturaEnabled: true };

type Value = CompanyFeatures & {
  /** true după primul răspuns de la server (până atunci valorile sunt cele implicite). */
  loaded: boolean;
  /** Firma lucrează cu mai multe tipuri de resurse: doar atunci arătăm selectoarele de tip. */
  multiKind: boolean;
  /** [tip, etichetă la plural] pentru filtre și taburi. */
  kindOptions: [ResourceKind, string][];
  /** [tip, etichetă la singular] pentru formulare. */
  kindSingular: [ResourceKind, string][];
  update: (next: CompanyFeatures) => void;
};

const Ctx = createContext<Value | null>(null);

function build(features: CompanyFeatures, loaded: boolean, update: Value["update"]): Value {
  const kinds = features.enabledKinds.length ? features.enabledKinds : DEFAULT.enabledKinds;
  return {
    ...features,
    enabledKinds: kinds,
    loaded,
    multiKind: kinds.length > 1,
    kindOptions: kinds.map((k) => [k, kindPlural[k]]),
    kindSingular: kinds.map((k) => [k, kindLabels[k]]),
    update,
  };
}

/** Opțiunile firmei (ce închiriază, dacă folosește eFactura), încărcate o dată pentru toată aplicația. */
export function CompanyFeaturesProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ features: CompanyFeatures; loaded: boolean }>({
    features: DEFAULT,
    loaded: false,
  });
  useEffect(() => {
    let live = true;
    getCompanyFeatures()
      .then(
        (f) =>
          live &&
          setState({
            features: {
              enabledKinds: f?.enabledKinds?.length ? f.enabledKinds : DEFAULT.enabledKinds,
              efacturaEnabled: f?.efacturaEnabled ?? DEFAULT.efacturaEnabled,
            },
            loaded: true,
          }),
      )
      .catch(() => live && setState((s) => ({ ...s, loaded: true })));
    return () => {
      live = false;
    };
  }, []);
  const update = (features: CompanyFeatures) => setState({ features, loaded: true });
  return <Ctx.Provider value={build(state.features, state.loaded, update)}>{children}</Ctx.Provider>;
}

export function useCompanyFeatures(): Value {
  return useContext(Ctx) ?? build(DEFAULT, false, () => {});
}
