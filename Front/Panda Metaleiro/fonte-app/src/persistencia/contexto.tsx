import { createContext, useContext } from "react";
import type { Repositorio } from "./contratos";
import { repositorioLocal } from "./indexed-db";

export const ContextoPersistencia = createContext<Repositorio>(repositorioLocal);
export function useRepositorio() { return useContext(ContextoPersistencia); }
