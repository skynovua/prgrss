import { supabase } from "@/shared/api";

const AVATAR_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const AVATAR_EXTENSIONS = Object.values(AVATAR_MIME_TO_EXT);

export async function updateProfile(data: { name?: string; auto_rest_timer?: boolean }) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error("Не авторизовано");

  const update: { name?: string; auto_rest_timer?: boolean } = {};
  if (data.name !== undefined) {
    const trimmed = data.name.trim();
    if (!trimmed) throw new Error("Укажи ім’я");
    update.name = trimmed;
  }
  if (data.auto_rest_timer !== undefined) update.auto_rest_timer = data.auto_rest_timer;

  const { error } = await supabase.from("users").update(update).eq("id", session.user.id);

  if (error) throw new Error("Не вдалося оновити профіль");
}

export async function uploadAvatar(file: File) {
  if (file.size > 2 * 1024 * 1024) {
    throw new Error("Максимальний розмір — 2 МБ");
  }

  const ext = AVATAR_MIME_TO_EXT[file.type];
  if (!ext) {
    throw new Error("Дозволені формати: JPEG, PNG, WebP");
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error("Не авторизовано");

  const userId = session.user.id;
  const filePath = `${userId}/avatar.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(filePath, file, { upsert: true });

  if (uploadError) throw new Error("Не вдалося завантажити фото");

  const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(filePath);
  const avatarUrl = `${urlData.publicUrl}?t=${Date.now()}`;

  const { error: updateError } = await supabase
    .from("users")
    .update({ avatar_url: avatarUrl })
    .eq("id", userId);

  if (updateError) throw new Error("Не вдалося оновити профіль");

  const stalePaths = AVATAR_EXTENSIONS.filter((candidate) => candidate !== ext).map(
    (candidate) => `${userId}/avatar.${candidate}`
  );
  if (stalePaths.length > 0) {
    void supabase.storage.from("avatars").remove(stalePaths);
  }

  return avatarUrl;
}

export async function fetchProfile(signal?: AbortSignal) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return null;

  const user = session.user;
  let query = supabase.from("users").select("name, avatar_url, auto_rest_timer").eq("id", user.id);
  if (signal) query = query.abortSignal(signal);
  const { data: profile, error } = await query.single();

  if (error) throw error;
  return {
    name: profile?.name ?? user.user_metadata?.name ?? "",
    email: user.email ?? "",
    avatarUrl: profile?.avatar_url ?? user.user_metadata?.avatar_url ?? null,
    autoRestTimer: profile?.auto_rest_timer ?? true,
  };
}
