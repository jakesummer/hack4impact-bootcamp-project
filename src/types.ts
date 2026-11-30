import type { User } from "firebase/auth";

export type AccountType = "participant" | "admin" | "volunteer";

export interface UserData {
  uid: string;
  name: string;
  accountType: AccountType;
}

export interface AuthContextType {
  currentUser: User | null;
  userData: UserData | null;
  loading: boolean;
}

export interface Wish {
  itemName: string | undefined;
  matched: boolean | undefined;
  matchedDonationId: string | undefined;
}

export interface Wishlist {
  items: Wish[];
  participantId: string;
}

export interface WishlistWithName extends Wishlist {
  associatedName: string;
}

<<<<<<< HEAD
import type { Timestamp } from "firebase/firestore";

/* this type holds critical metadata about the various events 
available for volunteers to participate in that will show up 
on the events dashboard */
export type EventData = {
  id: string;
  title: string;
  date: Timestamp;
  startTime: string; // e.g. "2:00 PM"
  endTime: string;
  location: string;
  imageUrl?: string;
  participantIds?: string[];
};
=======
export interface Donation {
  donorId: string;
  itemName: string;
  matched: boolean;
}
>>>>>>> b383e5e022bc70f582c8ee2bfaab46df66908bf7
