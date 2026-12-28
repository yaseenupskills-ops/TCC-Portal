export function formatAuthError(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "Something went wrong. Please try again.";

  const lower = message.toLowerCase();

  if (lower.includes("invalid login credentials")) {
    return "Incorrect email or password. Please check your details and try again.";
  }
  if (lower.includes("email not confirmed")) {
    return "Please confirm your email address using the link we sent before logging in.";
  }
  if (
    lower.includes("user already registered") ||
    lower.includes("already been registered")
  ) {
    return "An account with this email already exists. Try logging in instead.";
  }
  if (lower.includes("password should be at least")) {
    return "Password must be at least 6 characters long.";
  }
  if (lower.includes("rate limit") || lower.includes("too many requests")) {
    return "Too many attempts. Please wait a minute and try again.";
  }
  if (lower.includes("failed to fetch") || lower.includes("networkerror")) {
    return "Network error. Check your internet connection and Supabase URL, then try again.";
  }
  if (lower.includes("invalid api key")) {
    return "Invalid Supabase publishable key. Check NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local.";
  }

  return message;
}

export function formatPasswordChangeError(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "Could not update your password. Please try again.";

  const lower = message.toLowerCase();

  if (
    lower.includes("same_password") ||
    lower.includes("should be different from the old password") ||
    lower.includes("same as the old password")
  ) {
    return "New password must be different from your current password.";
  }
  if (
    lower.includes("weak_password") ||
    lower.includes("password is known to be weak") ||
    lower.includes("password should be at least")
  ) {
    return "This password is too weak. Try a longer password with a mix of letters, numbers, and symbols.";
  }
  if (lower.includes("rate limit") || lower.includes("too many requests")) {
    return "Too many attempts. Please wait a minute and try again.";
  }
  if (lower.includes("failed to fetch") || lower.includes("networkerror")) {
    return "Network error. Check your internet connection and try again.";
  }

  return formatAuthError(error);
}

export function evaluatePasswordStrength(password: string): {
  label: "Weak" | "Fair" | "Strong";
  score: number;
  hint: string;
} {
  if (!password) {
    return {
      label: "Weak",
      score: 0,
      hint: "Use at least 8 characters.",
    };
  }

  let points = 0;
  if (password.length >= 8) points += 1;
  if (password.length >= 12) points += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points += 1;
  if (/\d/.test(password)) points += 1;
  if (/[^a-zA-Z0-9]/.test(password)) points += 1;

  if (password.length < 8 || points <= 1) {
    return {
      label: "Weak",
      score: 33,
      hint: "Add length, uppercase letters, numbers, or symbols.",
    };
  }
  if (points <= 3) {
    return {
      label: "Fair",
      score: 66,
      hint: "Good start — adding a symbol or extra length makes it stronger.",
    };
  }
  return {
    label: "Strong",
    score: 100,
    hint: "Strong password.",
  };
}
