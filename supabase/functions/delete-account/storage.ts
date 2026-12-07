type StorageEntry = { id: string | null; name: string };
type AvatarBucket = {
  list: (
    path: string,
    options: { limit: number }
  ) => Promise<{
    data: StorageEntry[] | null;
    error: unknown;
  }>;
  remove: (paths: string[]) => Promise<{ error: unknown }>;
};

const MAX_LIST_PAGES = 100;

export async function deleteAvatarFolder(
  bucket: AvatarBucket,
  path: string,
  maxPages = MAX_LIST_PAGES
): Promise<number> {
  let totalRemoved = 0;

  for (let page = 0; page < maxPages; page += 1) {
    const { data, error } = await bucket.list(path, { limit: 1000 });
    if (error) throw error;
    if (!data) throw new Error("Storage listing unavailable");
    if (!data.length) return totalRemoved;

    const files: string[] = [];
    let removedInSubfolders = 0;

    for (const item of data) {
      const itemPath = `${path}/${item.name}`;
      if (item.id) files.push(itemPath);
      else removedInSubfolders += await deleteAvatarFolder(bucket, itemPath, maxPages);
    }

    if (files.length) {
      const { error: removeError } = await bucket.remove(files);
      if (removeError) throw removeError;
    }

    const removedThisPass = files.length + removedInSubfolders;
    if (removedThisPass === 0) {
      throw new Error(`Storage folder could not be emptied: ${path}`);
    }
    totalRemoved += removedThisPass;
  }

  throw new Error(`Exceeded maximum storage listing pages for: ${path}`);
}
