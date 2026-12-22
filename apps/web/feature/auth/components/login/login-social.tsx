import { GoogleButton, OrDivider } from "../shared";

export function LoginSocial({
  googleLoading,
  onGoogle,
  label = "Continue with Google",
}: {
  googleLoading?: boolean;
  onGoogle: () => void;
  label?: string;
}) {
  return (
    <>
      <GoogleButton label={label} loading={googleLoading} onClick={onGoogle} />
      <OrDivider />
    </>
  );
}
