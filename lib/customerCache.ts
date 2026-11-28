export interface CustomerProfile {
  name: string;
  phone: string;
  birthday: string;
  isSubscribed?: boolean;
}

const STORAGE_KEY = "brbi_customer_profile";

const EMPTY_PROFILE: CustomerProfile = {
  name: "",
  phone: "",
  birthday: "",
  isSubscribed: false,
};

let cachedRaw: string | null | undefined = undefined;
let cachedSnapshot: CustomerProfile = EMPTY_PROFILE;
const listeners = new Set<() => void>();

function parseProfileJson(raw: string | null): CustomerProfile {
  if (!raw) return EMPTY_PROFILE;
  try {
    const parsed = JSON.parse(raw);
    const hasValidIdentity = Boolean(parsed?.phone && parsed?.name);
    return {
      name: typeof parsed?.name === "string" ? parsed.name : "",
      phone: typeof parsed?.phone === "string" ? parsed.phone : "",
      birthday: typeof parsed?.birthday === "string" ? parsed.birthday : "",
      isSubscribed:
        typeof parsed?.isSubscribed === "boolean"
          ? parsed.isSubscribed
          : hasValidIdentity,
    };
  } catch {
    return EMPTY_PROFILE;
  }
}

export function getSavedCustomerProfile(): CustomerProfile {
  if (typeof window === "undefined") {
    return EMPTY_PROFILE;
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedSnapshot;
    }
    cachedRaw = raw;
    cachedSnapshot = parseProfileJson(raw);
    return cachedSnapshot;
  } catch {
    return EMPTY_PROFILE;
  }
}

export function getCustomerProfileServerSnapshot(): CustomerProfile {
  return EMPTY_PROFILE;
}

export function subscribeCustomerProfile(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) {
      cachedRaw = undefined;
      onStoreChange();
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }

  return () => {
    listeners.delete(onStoreChange);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

export function saveCustomerProfile(profile: Partial<CustomerProfile>): void {
  if (typeof window === "undefined") return;

  try {
    const current = getSavedCustomerProfile();
    const updatedName = profile.name !== undefined ? profile.name.trim() : current.name;
    const updatedPhone = profile.phone !== undefined ? profile.phone.trim() : current.phone;
    const updatedBirthday = profile.birthday !== undefined ? profile.birthday.trim() : current.birthday;
    const hasValidIdentity = Boolean(updatedPhone && updatedName);

    const updated: CustomerProfile = {
      name: updatedName,
      phone: updatedPhone,
      birthday: updatedBirthday,
      isSubscribed: profile.isSubscribed !== undefined ? profile.isSubscribed : (current.isSubscribed || hasValidIdentity),
    };
    const serialized = JSON.stringify(updated);
    localStorage.setItem(STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedSnapshot = updated;
    for (const listener of listeners) {
      listener();
    }
  } catch {
    // Ignore storage errors in private browsing
  }
}
