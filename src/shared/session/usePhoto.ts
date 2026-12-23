/** The person's own photo, as an address an image can show. `null` when there is none, or until it is here. */
import { useEffect, useState } from "react";

import { avatarPathFor } from "@/core";

import { asAddress } from "./address";
import { authorized, useSession } from "./useSession";

type Photo = { path: string; address: string };

/** The one that came last. Its path changes with every new photo and every other person. */
let last: Photo | null = null;

/** A plain image address would be refused: the photo needs the token, so the app brings it itself. */
async function bring(path: string): Promise<Photo> {
  last = { path, address: await asAddress(await authorized(path)) };
  return last;
}

export function usePhoto(): string | null {
  const user = useSession((session) => session.user);
  const path = user ? avatarPathFor(user.id, user.avatarUpdatedAt) : null;
  const [photo, setPhoto] = useState(last);
  useEffect(() => {
    if (!path || photo?.path === path) return;
    let here = true;
    // Without it the initials stay.
    bring(path).then(
      (next) => here && setPhoto(next),
      () => undefined,
    );
    return () => {
      here = false;
    };
  }, [path, photo]);
  return photo && photo.path === path ? photo.address : null;
}
