# Winter Wishlist Association

Winter Wishlist Association is a made up non profit organization made for the Hack4Impact bootcamp project simulation. The goal of the NPO is to help families request holiday gifts and gives volunteers a place to log donations, match them to wishes, and sign up for events.

## What you can do

| Role | Features |
| --- | --- |
| Participant | Add, edit, or remove items on your family's wishlist and see which wishes have been matched. |
| Volunteer | Review family wishlists and fulfillment progress, manage donation records, match donations to wishes, and sign up for leave events. |
| Admin | All features as volunteers plus: create, edit, and delete events, view volunteers signed up for events, and promote volunteers to admin. |

All users can sign in with email and password, reset their password, and manage their profile. The app is built with React, TypeScript, React Router, Vite, and Tailwind CSS. Firebase Authentication handles accounts, and Firestore stores application data.

## Local setup

### 1. Install dependencies

From the repository root, run:

```
npm install
```

### 2. Configure Firebase

Create a development project in the Firebase console:

1. Register a web app in **Project settings** and copy its Firebase configuration.
2. In **Authentication → Sign-in method**, enable **Email/Password**.
3. Create a **Firestore** database

Create a `.env` file in the root of the repository and fill in the values from the Firebase web app configuration:

```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

### 3. Start the app

```
npm run dev
```

Open the local URL printed by Vite (`http://localhost:5173`). Choose **Create Account** and register as a participant or volunteer. Participant signup creates an empty wishlist. You can add donations, wishes, and events through the app as the appropriate roles.

To set up the first admin in a development project you control, sign up as a volunteer, find that account's UID in **Firebase Authentication**, and change `accountType` to `admin` on its existing `users/{uid}` document in Firestore. That admin can then promote other volunteers from **Manage Volunteers**.

## Verify the main workflow

1. As a participant, add a wish to your wishlist.
2. As a volunteer, log a donation and select the donation and wish on the **Matching** page.
3. Open the family wishlist and confirm that it shows the wish as matched.
4. As an admin, create an event. Sign up for it as a volunteer, then confirm the signup appears in the admin roster.

## npm scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server. |
| `npm run lint` | Check the source with ESLint. |
| `npm run build` | Run the TypeScript build and write the production bundle to `dist/`. |
| `npm run preview` | Preview the production bundle locally after building. |

## Code and data

| Path | Contents |
| --- | --- |
| `src/App.tsx` | Routes and role-based page access. |
| `src/pages/` | Sign-in, profile, wishlist, donation, matching, event, and volunteer management screens. |
| `src/components/` | Shared navigation, layouts, form controls, and the event editor. |
| `src/context/` and `src/hooks/` | Firebase auth state, Firestore profile subscription, and the `useAuth` hook. |
| `src/firebase/firebase.ts` | Firebase initialization and exported Auth and Firestore clients. |
| `src/types.ts` | Shared application types and Firestore document shapes. |
| `src/App.css` | Defines the app’s color and font tokens in Tailwind’s `@theme` block. Use utilities like bg-green-medium, text-cream-light, and font-cinzel to keep the UI consistent. |

The Firestore database uses four collections:

| Collection | Contents |
| --- | --- |
| `users` | Names and account types, keyed by Firebase Authentication UID. |
| `wishlists` | Participant UID and an array of wishes with match status and donation references. |
| `donations` | Item name, optional description, category, logged timestamp, and match status. |
| `events` | Title, date, start and end times, location, and signup UIDs. |

## Team

| Name | Role |
| --- | --- |
| Jake Summer | Tech Lead |
| Gisele Mathew | Product Manager |
| Aya Shrestha | Designer |
| Nicholas Whiteree | Engineer |
| Saanvi Goel | Engineer |
| Katherine Andrade | Engineer |
