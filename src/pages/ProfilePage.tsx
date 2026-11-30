import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import {
  EmailAuthProvider,
  deleteUser,
  reauthenticateWithCredential,
  signOut,
  verifyBeforeUpdateEmail,
} from "firebase/auth";
import { FirebaseError } from "firebase/app";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "../firebase/firebase.ts";
import useAuth from "../hooks/useAuth.tsx";
import type { AccountType } from "../types.ts";
import AuthContainer from "../components/AuthContainer.tsx";
import LabeledInput from "../components/LabeledInput.tsx";
import PrimaryButton from "../components/PrimaryButton.tsx";

type SelectableAccountTypes = Exclude<AccountType, "admin">; // admin can't be selected, same as sign up

interface Profile {
  name: string;
  accountType: AccountType;
}

interface ProfileRowProps {
  label: string;
  children: ReactNode;
}

interface SecondaryButtonProps {
  children: ReactNode;
  onClick: () => void;
  danger?: boolean;
}

const ACCOUNT_TYPE_OPTIONS: { value: SelectableAccountTypes; label: string }[] =
  [
    { value: "participant", label: "Participant" },
    { value: "volunteer", label: "Volunteer" },
  ];

// "participant" -> "Participant"
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function getErrorMessage(error: string) {
  switch (error) {
    case "auth/invalid-email":
      return "Please enter a valid email address.";

    case "auth/email-already-in-use":
      return "This email is already in use.";

    case "auth/invalid-credential":
      return "Incorrect password.";

    case "auth/too-many-requests":
      return "Too many failed attempts. Please try again later.";

    case "auth/requires-recent-login":
      return "For security, please log out and sign back in, then try again.";

    default:
      return "Something went wrong. Please try again.";
  }
}

// flexbox for account info
function ProfileRow({ label, children }: ProfileRowProps) {
  return (
    <div className="w-full flex items-center justify-between gap-4 py-3.5 border-b border-grayscale-5">
      <span className="text-grayscale-1">{label}</span>
      {children}
    </div>
  );
}

// white outlined button for Log Out, Cancel, Delete Account
// will use PrimaryButton for the filled green one for Edit Profile
function SecondaryButton({ children, onClick, danger }: SecondaryButtonProps) {
  const color = danger
    ? "border-red-medium text-red-medium"
    : "border-black text-black";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex justify-center py-3 text-lg rounded-lg border bg-white hover:bg-grayscale-6 cursor-pointer ${color}`}
    >
      {children}
    </button>
  );
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const { currentUser, userData } = useAuth();

  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [name, setName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [accountType, setAccountType] = useState<AccountType>("participant");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [notice, setNotice] = useState<string>("");

  /*
    updating the firebase
  */
  const [saved, setSaved] = useState<Profile | null>(null);
  const profile: Profile | null =
    saved ??
    (userData
      ? { name: userData.name ?? "", accountType: userData.accountType }
      : null);

  // delete account popup
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const [deletePassword, setDeletePassword] = useState<string>("");
  const [deleteError, setDeleteError] = useState<string>("");

  if (!currentUser || !profile) return null;

  const startEditing = () => {
    setName(profile.name);
    setEmail(currentUser.email ?? "");
    setAccountType(profile.accountType);
    setErrorMessage("");
    setNotice("");
    setIsEditing(true);
  };

  const handleSave = async (e: React.MouseEvent<HTMLButtonElement>) => {
    setErrorMessage("");
    setNotice("");
    e.preventDefault();
    const form = e.currentTarget.form;
    if (form && !form.reportValidity()) return;

    const newName = name.trim();
    const newEmail = email.trim();

    try {
      /*
        email should go first so it can be verified
      */
      if (newEmail !== currentUser.email) {
        await verifyBeforeUpdateEmail(currentUser, newEmail);
        setNotice(
          "We sent a confirmation link to your new email. It will update once you click it.",
        );
      }

      if (newName !== profile.name || accountType !== profile.accountType) {
        await updateDoc(doc(db, "users", currentUser.uid), {
          name: newName,
          accountType,
        });

        // sign up makes every participant a wishlist, so do the same if they switch to participant
        if (accountType === "participant" && profile.accountType !== "participant") {
          const existing = await getDocs(
            query(
              collection(db, "wishlists"),
              where("participantId", "==", currentUser.uid),
            ),
          );
          if (existing.empty) {
            await addDoc(collection(db, "wishlists"), {
              items: [],
              participantId: currentUser.uid,
            });
          }
        }
        setSaved({ name: newName, accountType });
      }

      setIsEditing(false);
    } catch (error) {
      setErrorMessage(
        getErrorMessage(error instanceof FirebaseError ? error.code : ""),
      );
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    navigate("/signin");
  };

  const openDeleteDialog = () => {
    setDeletePassword("");
    setDeleteError("");
    deleteDialogRef.current?.showModal();
  };

  const closeDeleteDialog = () => {
    deleteDialogRef.current?.close();
  };

  /*
    make them re-enter their password first before deleting an account
  */
  const handleDeleteAccount = async () => {
    if (!currentUser.email) return;
    setDeleteError("");

    try {
      const credential = EmailAuthProvider.credential(
        currentUser.email,
        deletePassword,
      );
      await reauthenticateWithCredential(currentUser, credential);

      const wishlists = await getDocs(
        query(
          collection(db, "wishlists"),
          where("participantId", "==", currentUser.uid),
        ),
      );
      await Promise.all(wishlists.docs.map((d) => deleteDoc(d.ref)));
      await deleteDoc(doc(db, "users", currentUser.uid));
      await deleteUser(currentUser);

      closeDeleteDialog();
      navigate("/signin");
    } catch (error) {
      setDeleteError(
        getErrorMessage(error instanceof FirebaseError ? error.code : ""),
      );
    }
  };

  return (
    <AuthContainer>
      <div className="w-25 h-25 bg-grayscale-5 rounded-full"></div>

      <h1 className="text-[2.1rem]/[2.4rem] my-5 font-cinzel text-center">
        {isEditing ? "Edit Profile" : "Your Profile"}
      </h1>

      {isEditing ? (
        <>
          <form
            className="w-full flex flex-col gap-5"
            id="profile-form"
          >
            <LabeledInput
              labelText="Name"
              inputName="name"
              required={true}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <LabeledInput
              labelText="Email"
              inputType="email"
              inputName="email"
              required={true}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {/* admins can't change their own account type from here */}
            {accountType !== "admin" && (
              <label className="w-full flex flex-col">
                <span className="mb-1.5">Account type</span>
                <select
                  className="w-full border border-black rounded-lg bg-white px-4 py-3"
                  value={accountType}
                  onChange={(e) =>
                    setAccountType(e.target.value as SelectableAccountTypes)
                  }
                >
                  {ACCOUNT_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </form>

          {errorMessage && (
            <p className="self-center text-red-400">{errorMessage}</p>
          )}

          <div className="w-full flex gap-4">
            <SecondaryButton
              onClick={() => {
                setErrorMessage("");
                setIsEditing(false);
              }}
            >
              Cancel
            </SecondaryButton>
            <div className="w-full">
              <PrimaryButton
                text="Save Changes"
                form="profile-form"
                onClick={(e) => handleSave(e)}
              />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="w-full flex flex-col">
            <ProfileRow label="Name">
              <span className="text-lg text-right">{profile.name}</span>
            </ProfileRow>
            <ProfileRow label="Email">
              <span className="text-lg text-right break-all">
                {currentUser.email}
              </span>
            </ProfileRow>
            <ProfileRow label="Account type">
              <span className="px-4 py-0.5 rounded-full border border-black bg-green-light/50 text-lg">
                {capitalize(profile.accountType)}
              </span>
            </ProfileRow>
          </div>

          {notice && <p className="self-center text-green-medium">{notice}</p>}
          {errorMessage && (
            <p className="self-center text-red-400">{errorMessage}</p>
          )}

          <PrimaryButton text="Edit Profile" onClick={startEditing} />

          <div className="w-full border-t border-grayscale-5" />

          <div className="w-full flex gap-4">
            <SecondaryButton onClick={handleLogout}>Log Out</SecondaryButton>
            <SecondaryButton danger onClick={openDeleteDialog}>
              Delete Account
            </SecondaryButton>
          </div>
        </>
      )}

      <dialog
        ref={deleteDialogRef}
        className="m-auto p-8 rounded-lg bg-white shadow-xl w-[28rem] max-w-[90vw]"
      >
        <div className="flex flex-col gap-5">
          <h2 className="text-2xl font-cinzel text-center">Delete Account</h2>
          <p>
            This permanently deletes your account and can't be undone. Enter
            your password to confirm.
          </p>
          <LabeledInput
            labelText="Password"
            inputType="password"
            inputName="deletePassword"
            required={true}
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
          />
          {deleteError && (
            <p className="self-center text-red-400">{deleteError}</p>
          )}
          <div className="w-full flex gap-4">
            <SecondaryButton onClick={closeDeleteDialog}>Cancel</SecondaryButton>
            <SecondaryButton danger onClick={handleDeleteAccount}>
              Delete
            </SecondaryButton>
          </div>
        </div>
      </dialog>
    </AuthContainer>
  );
}

