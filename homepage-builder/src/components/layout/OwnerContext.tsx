"use client";
import { createContext, useContext } from "react";
const Ctx = createContext("");
export const OwnerProvider = Ctx.Provider;
export const useOwner = () => useContext(Ctx);
