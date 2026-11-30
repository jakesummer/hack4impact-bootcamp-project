# Winter Wishlist Assoc.

Run `npm run dev` to start the app. The app uses the Firebase project configured
through the `VITE_FIREBASE_*` environment variables.

## Event permissions in Firestore

The Events page uses `users/{uid}.accountType` for roles and
`events/{eventId}.participantIds` for volunteer assignments. Admins manage events
and can view signup names. Admins and volunteers can sign up or cancel for themselves.

Merge the following helpers and matches into the existing
`match /databases/{database}/documents` block of the project's
[Firestore Security Rules](https://firebase.google.com/docs/firestore/security/rules-structure),
using rules version 2. Keep the existing rules for other collections and replace
any overlapping grants that would allow broader event writes or user role changes.
Firestore grants access when any matching rule allows the request.

```text
function eventAccountType() {
  return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.accountType;
}

function isEventAdmin() {
  return request.auth != null && eventAccountType() == "admin";
}

function isEventVolunteer() {
  return request.auth != null && eventAccountType() == "volunteer";
}

function changesOwnSignup() {
  let before = resource.data.get("participantIds", []);
  let after = request.resource.data.participantIds;
  let ownId = [request.auth.uid];
  return request.resource.data.diff(resource.data).affectedKeys().hasOnly(["participantIds"])
    && (after == before
      || after == before.removeAll(ownId)
      || after == before.removeAll(ownId).concat(ownId));
}

match /events/{eventId} {
  allow read: if isEventAdmin() || isEventVolunteer();
  allow create: if isEventAdmin() && request.resource.data.participantIds == [];
  allow delete: if isEventAdmin();
  allow update: if (isEventAdmin()
    && !request.resource.data.diff(resource.data).affectedKeys().hasAny(["participantIds"]))
    || ((isEventAdmin() || isEventVolunteer()) && changesOwnSignup());
}

match /users/{uid} {
  allow read: if request.auth != null && (
    request.auth.uid == uid
    || isEventAdmin()
    || isEventVolunteer()
  );
  allow create: if request.auth != null && request.auth.uid == uid
    && request.resource.data.accountType in ["participant", "volunteer"];
  allow update: if request.auth != null && request.auth.uid == uid
    && (request.resource.data.accountType == resource.data.accountType
      || (resource.data.accountType in ["participant", "volunteer"]
        && request.resource.data.accountType in ["participant", "volunteer"]));
  allow delete: if request.auth != null && request.auth.uid == uid;
}
```

Assign the `admin` account type through a trusted Firebase console or Admin SDK
operation. Publish the merged rules to enforce these permissions on Firestore writes.
