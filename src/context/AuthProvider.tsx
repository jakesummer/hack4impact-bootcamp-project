import { onAuthStateChanged, type User } from "firebase/auth";
import { useEffect, useState } from "react";
import { auth, db } from "../firebase/firebase.ts";
import { AuthContext } from "./AuthContext.tsx";
import type { UserData } from "../types.ts";
import { doc, onSnapshot } from "firebase/firestore";

interface AuthProviderProps {
  children: React.ReactElement;
}

export default function AuthProvider({ children }: AuthProviderProps) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let stopProfile: (() => void) | undefined;
    const stopAuth = onAuthStateChanged(auth, (user) => {
      stopProfile?.();
      setCurrentUser(user);
      setUserData(null);

      if (!user) {
        setLoading(false);
        return;
      }

      stopProfile = onSnapshot(
        doc(db, "users", user.uid),
        (snapshot) => {
          setUserData(snapshot.exists() ? { ...(snapshot.data() as UserData), uid: user.uid } : null);
          setLoading(false);
        },
        (error) => {
          console.error(error);
          setLoading(false);
        },
      );
    });

    return () => {
      stopAuth();
      stopProfile?.();
    };
  }, []);

  const value = { currentUser, userData, loading };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}
