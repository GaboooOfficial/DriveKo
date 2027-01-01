import { createContext, useContext } from "react";
import type { User } from "./api";

export const UserContext = createContext<User | null>(null);

/** The logged-in user, or null. */
export const useUser = () => useContext(UserContext);
