import { useAuth } from "./useAuth";
import { isAdmin, personTypeOf } from "../utils/navLinks";

export function useRole() {
  const { user, isLoading } = useAuth();
  const personType = personTypeOf(user);
  return { user, personType, isAdmin: isAdmin(personType), isLoading };
}
