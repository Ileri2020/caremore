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
import { Eye, EyeOff } from "lucide-react"
import axios from "axios"
import { FcGoogle } from "react-icons/fc"
import { googleSignIn } from "./googlesignin"
import Login, { LoginForm } from "./login"
import { name } from "@/data/env"
import { toast } from "sonner"

interface SignupProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  hideTrigger?: boolean
  onLoginClick?: () => void
}

export const SignupForm = ({
  onLoginClick,
  standalone = false,
}: {
  onLoginClick?: () => void
  standalone?: boolean
}) => {
  const [formData, setFormData] = useState({
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    name: "",
  })
  const [verificationCode, setVerificationCode] = useState("")
  const [step, setStep] = useState<"form" | "verify" | "complete">("form")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (formData.password !== formData.confirmPassword) {
      toast.error("Passwords do not match.")
      return
    }
    setIsSubmitting(true)
    try {
      const { data } = await axios.post("/api/auth/register", formData)
      if (data.requiresEmailVerification) {
        setStep("verify")
        toast.success("A verification code has been sent to your email.")
      } else {
        setStep("complete")
        toast.success("Your account was created. You can now sign in with your phone number.")
      }
    } catch (error) {
      const message = axios.isAxiosError(error)
        ? error.response?.data?.error || "Could not create your account. Please try again."
        : "Could not create your account. Please try again."
      toast.error(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const verifyEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsSubmitting(true)
    try {
      await axios.post("/api/auth/verify-email", { email: formData.email, code: verificationCode })
      setStep("complete")
      toast.success("Email verified. Your account is ready.")
    } catch (error) {
      const message = axios.isAxiosError(error)
        ? error.response?.data?.error || "Unable to verify your email."
        : "Unable to verify your email."
      toast.error(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const backToSignup = () => {
    setStep("form")
    setVerificationCode("")
  }

  const loginAction = onLoginClick
    ? <Button type="button" variant="link" onClick={onLoginClick} className="font-bold text-primary">Continue to login</Button>
    : <div className="mx-auto w-full max-w-[300px]"><Login /></div>

  const title =
    step === "verify"
      ? "Verify your email"
      : step === "complete"
        ? "Account ready"
        : <>Create an account with <span className="text-primary">{name}</span></>
  const description =
    step === "form"
      ? "Sign up using your email address or phone number."
      : step === "verify"
        ? `Enter the six-digit code sent to ${formData.email}. If you don't see it in your inbox, check your Spam or Junk folder.`
        : "Your account has been created successfully."

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col items-center justify-center py-5">
      {standalone ? (
        <div className="mb-4 w-full text-center">
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        </div>
      ) : (
        <DrawerHeader>
          <DrawerTitle className="w-full text-center">{title}</DrawerTitle>
          <DrawerDescription>{description}</DrawerDescription>
        </DrawerHeader>
      )}

      {step === "form" && (
        <form onSubmit={handleSubmit} className="flex w-full max-w-xl flex-col gap-4 rounded-xl bg-secondary p-6">
          <Input type="text" autoComplete="name" placeholder="Full name" value={formData.name} onChange={(event) => setFormData({ ...formData, name: event.target.value })} required />
          <Input type="email" autoComplete="email" placeholder="Email address (optional)" value={formData.email} onChange={(event) => setFormData({ ...formData, email: event.target.value })} />
          <Input type="tel" autoComplete="tel" placeholder="Phone number (optional)" value={formData.phone} onChange={(event) => setFormData({ ...formData, phone: event.target.value })} />
          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Password (at least 8 characters)"
              value={formData.password}
              onChange={(event) => setFormData({ ...formData, password: event.target.value })}
              className="pr-10"
              minLength={8}
              required
            />
            <button
              type="button"
              className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((visible) => !visible)}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <div className="relative">
            <Input
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Confirm password"
              value={formData.confirmPassword}
              onChange={(event) => setFormData({ ...formData, confirmPassword: event.target.value })}
              className="pr-10"
              minLength={8}
              required
            />
            <button
              type="button"
              className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
              aria-label={showConfirmPassword ? "Hide confirmation password" : "Show confirmation password"}
              onClick={() => setShowConfirmPassword((visible) => !visible)}
            >
              {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <p className="text-xs text-muted-foreground">Provide at least one contact method. Email signups must be verified before signing in.</p>
          <DrawerFooter className="mt-2 flex w-full flex-row gap-2 px-0">
            <Button type="submit" className="w-full flex-1" disabled={isSubmitting}>{isSubmitting ? "Please wait..." : "Sign up →"}</Button>
          </DrawerFooter>
        </form>
      )}

      {step === "verify" && (
        <form onSubmit={verifyEmail} className="flex w-full max-w-xl flex-col gap-4 rounded-xl bg-secondary p-6">
          <Input aria-label="Email verification code" inputMode="numeric" autoComplete="one-time-code" placeholder="6-digit verification code" value={verificationCode} onChange={(event) => setVerificationCode(event.target.value.replace(/\D/g, "").slice(0, 6))} minLength={6} maxLength={6} required />
          <p className="text-sm text-muted-foreground">
            If the email is in Spam or Junk, mark it as “Not spam” to move it to your inbox.
          </p>
          <DrawerFooter className="flex w-full flex-row gap-2 px-0">
            <Button type="button" variant="outline" className="flex-1" onClick={backToSignup} disabled={isSubmitting}>Back</Button>
            <Button type="submit" className="flex-1" disabled={isSubmitting || verificationCode.length !== 6}>{isSubmitting ? "Verifying..." : "Verify email"}</Button>
          </DrawerFooter>
        </form>
      )}

      {step === "complete" && <div className="my-4 flex w-full justify-center">{loginAction}</div>}

      {step === "form" && (
        <div className="my-4 flex w-full flex-col gap-2">
          <form action={googleSignIn}>
            <Button className="mx-auto flex h-10 w-full max-w-[300px] items-center justify-center gap-2 border-2 border-primary" type="submit" variant="outline">
              <FcGoogle className="h-4 w-4" /><span className="text-sm">Continue with Google</span>
            </Button>
          </form>
          {onLoginClick ? (
            <div className="mt-2 flex justify-center">
              <Button type="button" variant="link" onClick={onLoginClick} className="font-bold text-primary">Already have an account? Login</Button>
            </div>
          ) : (
            <div className="mx-auto my-2 w-full max-w-[300px]"><Login /></div>
          )}
        </div>
      )}
    </div>
  )
}

const Signup = ({ open: controlledOpen, onOpenChange: setControlledOpen, hideTrigger }: SignupProps) => {
  const [internalOpen, setInternalOpen] = useState(false)
  const [mode, setMode] = useState<"login" | "signup">("signup")
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen
  const setIsOpen = setControlledOpen !== undefined ? setControlledOpen : setInternalOpen

  return (
    <div className="inline w-full">
      <Drawer open={isOpen} onOpenChange={setIsOpen} repositionInputs={false}>
        {!hideTrigger && <DrawerTrigger asChild><Button variant="outline" className="w-full">Sign up</Button></DrawerTrigger>}
        <DrawerContent className="max-h-[90vh] overflow-y-auto bg-background">
          <div className="px-4 pb-8">
            {mode === "signup"
              ? <SignupForm onLoginClick={() => setMode("login")} />
              : <LoginForm onSignupClick={() => setMode("signup")} />}
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  )
}

export default Signup
