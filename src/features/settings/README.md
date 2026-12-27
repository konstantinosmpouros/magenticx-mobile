# settings

What the person chooses, and what the platform keeps for them. Whatever needs a large screen stays on the platform.

- `components/SettingsSheet.tsx` is the panel and the way through its pages (`components/pages.ts`). Each page is a component of its own, made of `components/parts.tsx`.
- **Theme and language belong to the phone** (`shared/preferences`) and take effect at once. Everything else is the platform's and follows the person to every device.
- `held.ts` keeps what the platform said for a page: shown as last known, asked again each time the page opens or the app comes back to the front.
- **Long lists come by month.** `monthList.ts` keeps the archive and the shared links: how many each month holds, and the rows of the open months, twenty at a time. It lives outside the page, so whoever opens a row and comes back finds the page as it was. `Months` draws it.
- **Preferences are one document.** The platform replaces all of it on each write, so `preferences.ts` reads it again, changes one thing and writes, one change at a time. A refused change is taken back.
- **What needs a fresh sign-in opens the platform in the browser:** adding, replacing or removing a provider's key, linking another way to sign in, deleting the account. The platform ties a fresh sign-in to its cookies, which the app does not have. Keys are never typed or shown here.
- **Help** leads to the guide (`/docs`), the terms and the privacy policy, all pages of the platform (`shared/pages.ts`). The sign-in screen links the last two.
- Signing out everywhere ends every session the platform gave this person, this phone's too.
