import { publishableKeyFromHost } from "@clerk/react/internal";
import type { Message } from "./translations";

// Shared by the owner routes and the in-game owner controls, so both use the
// same Clerk instance, proxy and sign-in routes.
export const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

export const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

export const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

export const clerkAppearance = {
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "hsl(220 16% 9%)",
    colorForeground: "hsl(220 16% 9%)",
    colorMutedForeground: "hsl(220 8% 40%)",
    colorDanger: "hsl(0 68% 48%)",
    colorBackground: "hsl(0 0% 100%)",
    colorInput: "hsl(210 20% 99%)",
    colorInputForeground: "hsl(220 16% 9%)",
    colorNeutral: "hsl(220 16% 9%)",
    fontFamily: "'Roboto', system-ui, sans-serif",
    borderRadius: "0.75rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-white rounded-3xl w-[420px] max-w-full overflow-hidden border border-[hsl(220_13%_91%)] shadow-[0_30px_80px_-40px_hsl(220_30%_20%/0.3)]",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-[hsl(220_16%_9%)] text-2xl font-medium tracking-tight",
    headerSubtitle: "text-[hsl(220_8%_40%)]",
    socialButtonsBlockButtonText: "text-[hsl(220_16%_9%)] font-medium",
    formFieldLabel: "text-[hsl(220_16%_12%)] font-medium",
    footerActionLink: "text-[hsl(152_62%_28%)] font-medium",
    footerActionText: "text-[hsl(220_8%_40%)]",
    dividerText: "text-[hsl(220_8%_45%)]",
    identityPreviewEditButton: "text-[hsl(152_62%_28%)]",
    formFieldSuccessText: "text-[hsl(152_62%_28%)]",
    alertText: "text-[hsl(220_16%_12%)]",
    logoBox: "justify-center",
    logoImage: "h-10 w-10",
    socialButtonsBlockButton: "border border-[hsl(220_13%_88%)] rounded-full hover:bg-[hsl(220_14%_96%)]",
    formButtonPrimary: "bg-[hsl(220_16%_9%)] text-[hsl(210_20%_99%)] rounded-full py-2.5 shadow-none",
    formFieldInput: "rounded-xl border border-[hsl(220_13%_88%)] bg-[hsl(210_20%_99%)]",
    footerAction: "justify-center",
    dividerLine: "bg-[hsl(220_13%_91%)]",
    alert: "rounded-xl border border-[hsl(220_13%_91%)]",
    otpCodeFieldInput: "border border-[hsl(220_13%_88%)] rounded-lg",
    formFieldRow: "gap-3",
    main: "gap-5",
  },
};

export function clerkLocalization(t: (message: Message) => string) {
  return {
    formButtonPrimary: t("Continue"),
    formFieldLabel__emailAddress: t("Email"),
    formFieldLabel__password: t("Password"),
    formFieldLabel__firstName: t("First name"),
    formFieldLabel__lastName: t("Last name"),
    formFieldLabel__emailAddress_username: t("Email or username"),
    dividerText: t("or"),
    socialButtonsBlockButton: t("Continue with {{provider|titleize}}"),
    signIn: { start: { title: t("Owner sign-in"), subtitle: t("Manage projects, writing, and profile"), actionText: t("New here?"), actionLink: t("Create account") } },
    signUp: { start: { title: t("Create an account"), subtitle: t("Only the configured owner can edit content"), actionText: t("Already have an account?"), actionLink: t("Sign in") } },
  };
}
