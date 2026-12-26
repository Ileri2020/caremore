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
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage("")
    setIsLoading(true)

    try {
      const result = await signIn("credentials", { identifier, password, redirect: false })
      if (result?.error) throw new Error("Invalid email or phone number, or your email is not verified.")

      const session = await getSession()
      if (!session?.user?.id) throw new Error("Login succeeded, but your session could not be loaded. Please try again.")

      setUser({ ...session.user, avatarUrl: session.user.avatarUrl || session.user.image })
      setIdentifier("")
      setPassword("")
      toast.success("Login successful.")
    } catch (error) {
      const message = error instanceof Error ? error.message : "Login failed. Please try again."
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
        <DrawerDescription>Sign in with your email address or phone number.</DrawerDescription>
      </DrawerHeader>

      {errorMessage && <p role="alert" className="mb-3 w-full rounded-md bg-destructive/10 p-3 text-sm text-destructive">{errorMessage}</p>}

      <form onSubmit={handleSubmit} className="flex w-full flex-col gap-4 rounded-xl bg-secondary p-6">
        <div className="space-y-2">
          <Label htmlFor="login-identifier" className="font-bold">Email or phone number</Label>
          <div className="relative">
            <UserRound className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input id="login-identifier" autoComplete="username" placeholder="Email address or phone number" value={identifier} onChange={(event) => setIdentifier(event.target.value)} className="pl-10" required />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="login-password" className="font-bold">Password</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input id="login-password" type="password" autoComplete="current-password" placeholder="Password" value={password} onChange={(event) => setPassword(event.target.value)} className="pl-10" required />
          </div>
        </div>
        <DrawerFooter className="mt-2 flex w-full flex-row gap-2 px-0">
          <Button type="submit" className="w-full flex-1" disabled={isLoading}>
            {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Logging in...</> : "Login →"}
          </Button>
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
