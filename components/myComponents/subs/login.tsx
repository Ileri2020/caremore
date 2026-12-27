"use client"

import { useState, type FormEvent } from "react"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAppContext } from "@/hooks/useAppContext"
import { FaFacebook } from "react-icons/fa"
import { FcGoogle } from "react-icons/fc"
import { facebookSignIn, googleSignIn } from "./googlesignin"
import Signup, { SignupForm } from "./signup"
import { getSession, signIn } from "next-auth/react"
import { Loader2, Lock, UserRound } from "lucide-react"
import { name } from "@/data/env"
import { toast } from "sonner"

export const LoginForm = ({ onSignupClick }: { onSignupClick?: () => void }) => {
  const { setUser } = useAppContext()
  const [identifier, setIdentifier] = useState("")
  const [password, setPassword] = useState("")
  const [errorMessage, setErrorMessage] = useState("")
  const [verificationCode, setVerificationCode] = useState("")
  const [verificationRequested, setVerificationRequested] = useState(false)
  const [passwordResetRequested, setPasswordResetRequested] = useState(false)
  const [passwordResetCode, setPasswordResetCode] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmNewPassword, setConfirmNewPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage("")
    setIsLoading(true)

    try {
      const result = await signIn("credentials", { identifier, password, redirect: false })
      if (result?.error) throw new Error("Unable to sign in. Check your email or phone number and password. Email accounts must be verified.")

      const session = await getSession()
      if (!session?.user?.id) throw new Error("Login succeeded, but your session could not be loaded. Please try again.")

      setUser({ ...session.user, avatarUrl: session.user.avatarUrl || session.user.image })
      setIdentifier("")
      setPassword("")
      setVerificationCode("")
      setVerificationRequested(false)
      toast.success("Login successful.")
    } catch (error) {
      const message = error instanceof Error ? error.message : "Login failed. Please try again."
      setErrorMessage(message)
      toast.error(message)
    } finally {
      setIsLoading(false)
    }
  }

  const requestEmailVerification = async () => {
    setErrorMessage("")
    setIsLoading(true)
    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: identifier }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Unable to request a verification code.")
      setVerificationRequested(true)
      toast.success(result.message || "Check your email for a verification code.")
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to request a verification code."
      setErrorMessage(message)
      toast.error(message)
    } finally {
      setIsLoading(false)
    }
  }

  const requestPasswordReset = async () => {
    setErrorMessage("")
    setIsLoading(true)
    try {
      const response = await fetch("/api/auth/request-password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: identifier }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Unable to request a password reset.")
      setPasswordResetRequested(true)
      toast.success(result.message || "If an eligible account exists, a reset code has been emailed.")
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to request a password reset."
      setErrorMessage(message)
      toast.error(message)
    } finally {
      setIsLoading(false)
    }
  }

  const resetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage("")
    if (newPassword !== confirmNewPassword) {
      const message = "The new passwords do not match."
      setErrorMessage(message)
      toast.error(message)
      return
    }

    setIsLoading(true)
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: identifier,
          code: passwordResetCode,
          password: newPassword,
          confirmPassword: confirmNewPassword,
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Unable to reset your password.")

      setPasswordResetRequested(false)
      setPasswordResetCode("")
      setNewPassword("")
      setConfirmNewPassword("")
      setPassword("")
      toast.success(result.message || "Password reset. You can now sign in.")
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to reset your password."
      setErrorMessage(message)
      toast.error(message)
    } finally {
      setIsLoading(false)
    }
  }

  const cancelPasswordReset = () => {
    setPasswordResetRequested(false)
    setPasswordResetCode("")
    setNewPassword("")
    setConfirmNewPassword("")
    setErrorMessage("")
  }

  const verifyEmail = async () => {
    setErrorMessage("")
    setIsLoading(true)
    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: identifier, code: verificationCode }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Unable to verify this email.")

      const loginResult = await signIn("credentials", { identifier, password, redirect: false })
      if (loginResult?.error) throw new Error("Email verified. Sign in with your password to continue.")

      const session = await getSession()
      if (!session?.user?.id) throw new Error("Email verified, but your session could not be loaded. Please sign in.")
      setUser({ ...session.user, avatarUrl: session.user.avatarUrl || session.user.image })
      setVerificationRequested(false)
      setVerificationCode("")
      setIdentifier("")
      setPassword("")
      toast.success("Email verified and signed in.")
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to verify this email."
      setErrorMessage(message)
      toast.error(message)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center justify-center py-5">
      <DrawerHeader>
        <DrawerTitle className="w-full text-center">Login to <span className="text-primary">{name}</span></DrawerTitle>
        <DrawerDescription>
          {verificationRequested
            ? "Enter the code sent to your email address."
            : passwordResetRequested
              ? `Enter the reset code sent to ${identifier} and choose a new password. Check Spam or Junk if it is not in your inbox.`
              : "Sign in with your email address or phone number."}
        </DrawerDescription>
      </DrawerHeader>

      {errorMessage && <p role="alert" className="mb-3 w-full rounded-md bg-destructive/10 p-3 text-sm text-destructive">{errorMessage}</p>}

      <form onSubmit={passwordResetRequested ? resetPassword : handleSubmit} className="flex w-full flex-col gap-4 rounded-xl bg-secondary p-6">
        <div className="space-y-2">
          <Label htmlFor="login-identifier" className="font-bold">Email or phone number</Label>
          <div className="relative">
            <UserRound className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input id="login-identifier" autoComplete="username" placeholder="Email address or phone number" value={identifier} onChange={(event) => setIdentifier(event.target.value)} className="pl-10" required disabled={passwordResetRequested} />
          </div>
        </div>
        {passwordResetRequested ? (
          <>
            <div className="space-y-2">
              <Label htmlFor="password-reset-code">Password reset code</Label>
              <Input
                id="password-reset-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="6-digit code"
                value={passwordResetCode}
                onChange={(event) => setPasswordResetCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                maxLength={6}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-password">New password</Label>
              <Input id="new-password" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={8} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-new-password">Confirm new password</Label>
              <Input id="confirm-new-password" type="password" autoComplete="new-password" placeholder="Re-enter new password" value={confirmNewPassword} onChange={(event) => setConfirmNewPassword(event.target.value)} minLength={8} required />
            </div>
          </>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="login-password" className="font-bold">Password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input id="login-password" type="password" autoComplete="current-password" placeholder="Password" value={password} onChange={(event) => setPassword(event.target.value)} className="pl-10" required />
            </div>
            {!verificationRequested && identifier.includes("@") && (
              <Button type="button" variant="link" className="h-auto p-0 text-sm" disabled={isLoading} onClick={() => void requestPasswordReset()}>
                Forgot your password?
              </Button>
            )}
          </div>
        )}
        {verificationRequested && (
          <div className="space-y-2">
            <Label htmlFor="login-verification-code">Email verification code</Label>
            <Input
              id="login-verification-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="6-digit code"
              value={verificationCode}
              onChange={(event) => setVerificationCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              maxLength={6}
              required
            />
          </div>
        )}
        <DrawerFooter className="mt-2 flex w-full flex-row gap-2 px-0">
          {passwordResetRequested ? (
            <>
              <Button type="button" variant="outline" className="flex-1" disabled={isLoading} onClick={cancelPasswordReset}>Back to sign in</Button>
              <Button type="submit" className="flex-1" disabled={isLoading || passwordResetCode.length !== 6}>
                {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Resetting...</> : "Reset password"}
              </Button>
            </>
          ) : verificationRequested ? (
            <Button type="button" className="w-full flex-1" disabled={isLoading || verificationCode.length !== 6} onClick={() => void verifyEmail()}>
              {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Verifying...</> : "Verify email"}
            </Button>
          ) : (
            <>
              <Button type="submit" className="w-full flex-1" disabled={isLoading}>
                {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Logging in...</> : "Login →"}
              </Button>
              {identifier.includes("@") && (
                <Button type="button" variant="outline" disabled={isLoading} onClick={() => void requestEmailVerification()}>
                  Resend verification
                </Button>
              )}
            </>
          )}
        </DrawerFooter>
      </form>

      <div className="my-4 flex w-full flex-col gap-2">
        <form action={googleSignIn}>
          <Button className="mx-auto flex h-10 w-full max-w-[300px] items-center justify-center gap-2 border-2 border-primary" type="submit" variant="outline">
            <FcGoogle className="h-4 w-4" /><span className="text-sm">Continue with Google</span>
          </Button>
        </form>
        <form action={facebookSignIn}>
          <Button className="mx-auto mt-2 flex h-10 w-full max-w-[300px] items-center justify-center gap-2 border-2 border-sky-600 bg-sky-600 text-white hover:bg-sky-700" type="submit">
            <FaFacebook className="h-4 w-4 scale-110" /><span className="text-sm">Continue with Facebook</span>
          </Button>
        </form>
        {onSignupClick ? (
          <div className="mt-2 flex justify-center">
            <Button type="button" variant="link" onClick={onSignupClick} className="font-bold text-primary">Don&apos;t have an account? Sign up</Button>
          </div>
        ) : (
          <div className="mx-auto my-2 w-full max-w-[300px]"><Signup /></div>
        )}
      </div>
    </div>
  )
}

interface LoginProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  hideTrigger?: boolean
}

const Login = ({ open: controlledOpen, onOpenChange: setControlledOpen, hideTrigger }: LoginProps) => {
  const [internalOpen, setInternalOpen] = useState(false)
  const [mode, setMode] = useState<"login" | "signup">("login")
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen
  const setIsOpen = setControlledOpen !== undefined ? setControlledOpen : setInternalOpen

  return (
    <div className="inline w-full">
      <Drawer open={isOpen} onOpenChange={setIsOpen} repositionInputs={false}>
        {!hideTrigger && <DrawerTrigger asChild><Button variant="outline" className="w-full">Login</Button></DrawerTrigger>}
        <DrawerContent className="max-h-[90vh] overflow-y-auto bg-background">
          <div className="px-4 pb-8">
            {mode === "login"
              ? <LoginForm onSignupClick={() => setMode("signup")} />
              : <SignupForm onLoginClick={() => setMode("login")} />}
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  )
}

export default Login
