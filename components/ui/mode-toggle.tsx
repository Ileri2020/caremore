"use client"

import * as React from "react"
import { Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export function ModeToggle() {
  const { resolvedTheme, setTheme, themes } = useTheme()
  const selectableThemes = themes.filter((theme) => theme !== "system")

  if (selectableThemes.length > 2) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Select theme"
            className="focus-visible:ring-0 focus-visible:ring-transparent focus-visible:ring-offset-transparent"
          >
            <Sun className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {selectableThemes.map((theme) => (
            <DropdownMenuItem key={theme} onClick={() => setTheme(theme)}>
              {theme.charAt(0).toUpperCase() + theme.slice(1)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`}
      onClick={() => {
        const nextTheme =
          selectableThemes.find((theme) => theme !== resolvedTheme) ??
          (resolvedTheme === "dark" ? "light" : "dark")
        setTheme(nextTheme)
      }}
      className="focus-visible:ring-0 focus-visible:ring-transparent focus-visible:ring-offset-transparent"
    >
      <Sun className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
      <span className="sr-only">Toggle theme</span>
    </Button>
  )
}
