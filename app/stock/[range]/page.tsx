"use client"

import { use, useEffect, useMemo, useState } from "react"
import { useSession } from "next-auth/react"
import { format } from "date-fns"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Check, Loader2, Trash2 } from "lucide-react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

type Stock = Record<string, string | number | boolean | null | undefined> & { date?: string; rangeFrom?: string; rangeTo?: string; approvalStatus?: string }

export default function StockHistoryPage({ params }: { params: Promise<{ range: string }> }) {
  const { data: session } = useSession()
  const isAdmin = session?.user?.role === "admin"
  const [stocks, setStocks] = useState<Stock[]>([])
  const [loading, setLoading] = useState(true)
  const [approvingId, setApprovingId] = useState<string | null>(null)
  const token = use(params).range
  const [from, to] = token === "all" ? ["", ""] : token.includes("_to_") ? token.split("_to_") : [token, token]

  useEffect(() => {
    fetch(`/api/inventory/stock?history=true${from ? `&from=${from}&to=${to}` : ""}`)
      .then((response) => response.json())
      .then((data) => setStocks(Array.isArray(data) ? data : []))
      .finally(() => setLoading(false))
  }, [from, to])

  const totalStock = useMemo(() =>
    stocks.reduce((sum, stock) => sum + (stock.approvalStatus === "pending" ? 0 : Number(stock.total || 0)), 0),
    [stocks],
  )

  const deletePurchase = async (id: string) => {
    if (!isAdmin) return
    if (!window.confirm("Delete this saved stock purchase?")) return
    const response = await fetch(`/api/inventory/stock/${id}`, { method: "DELETE" })
    if (!response.ok) {
      window.alert("Unable to delete this stock purchase.")
      return
    }
    setStocks((current) => current.filter((stock) => String(stock.id) !== id))
  }

  const approvePurchase = async (id: string) => {
    if (!isAdmin || approvingId) return
    setApprovingId(id)
    try {
      const response = await fetch(`/api/inventory/stock/${id}/approve`, { method: "POST" })
      const result = await response.json()
      if (!response.ok) throw new Error(result?.error || "Unable to approve stock purchase")
      setStocks((current) => current.map((stock) =>
        String(stock.id) === id ? { ...stock, approvalStatus: "approved" } : stock
      ))
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Unable to approve stock purchase.")
    } finally {
      setApprovingId(null)
    }
  }

  const heading = token === "all"
    ? "All stock purchases"
    : from === to
    ? format(new Date(`${from}T00:00:00`), "PPP")
    : `${format(new Date(`${from}T00:00:00`), "PPP")} - ${format(new Date(`${to}T00:00:00`), "PPP")}`

  return (
    <main className="space-y-6 p-6">
      <div className="flex items-center justify-between gap-4">
        <div><p className="text-sm text-muted-foreground">Saved stock purchases</p><h1 className="text-3xl font-bold">{heading}</h1></div>
        <Button variant="outline" onClick={() => window.location.href = "/stock"}>Back to stock</Button>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader><TableRow><TableHead><div className="flex items-center justify-center text-center">Date</div></TableHead><TableHead className="min-w-[200px]"><div className="flex items-center justify-center text-center">Company name</div></TableHead><TableHead className="min-w-[200px]"><div className="flex items-center justify-center text-center">Rep name</div></TableHead><TableHead><div className="flex items-center justify-center text-center">Total</div></TableHead><TableHead><div className="flex items-center justify-center text-center">Amount paid</div></TableHead><TableHead><div className="flex items-center justify-center text-center">Balance</div></TableHead><TableHead><div className="flex items-center justify-center text-center">Approval</div></TableHead>{isAdmin ? <TableHead><div className="flex items-center justify-center text-center">Actions</div></TableHead> : null}</TableRow></TableHeader>
          <TableBody>
            {loading ? <TableRow><TableCell colSpan={isAdmin ? 8 : 7}>Loading stocks...</TableCell></TableRow> : stocks.length === 0 ? <TableRow><TableCell colSpan={isAdmin ? 8 : 7}>No stock purchases found.</TableCell></TableRow> : stocks.map((stock, index) => {
              const id = String(stock.id)
              const isPending = stock.approvalStatus === "pending"
              return <TableRow key={`${id}-${index}`} className="hover:bg-muted/50">
                <TableCell><Link className="block py-1" href={`/stock/purchase/${id}`}>{stock.date ? format(new Date(stock.date), "PPP") : "-"}</Link></TableCell>
                <TableCell className="min-w-[200px]"><Link className="block py-1" href={`/stock/purchase/${id}`}>{stock.companyName || "-"}</Link></TableCell>
                <TableCell className="min-w-[200px]"><Link className="block py-1" href={`/stock/purchase/${id}`}>{stock.repName || "-"}</Link></TableCell>
                <TableCell><Link className="block py-1" href={`/stock/purchase/${id}`}>₦{Number(stock.total || 0).toLocaleString()}</Link></TableCell>
                <TableCell><Link className="block py-1" href={`/stock/purchase/${id}`}>₦{Number(stock.amountPaid || 0).toLocaleString()}</Link></TableCell>
                <TableCell><Link className="block py-1" href={`/stock/purchase/${id}`}>{Number(stock.amountPaid || 0) >= Number(stock.total || 0) ? "✓" : `₦${Number(stock.balance || 0).toLocaleString()}`}</Link></TableCell>
                <TableCell><span className={isPending ? "rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900" : "rounded-full bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-900"}>{isPending ? "Pending approval" : "Approved"}</span></TableCell>
                {isAdmin ? <TableCell><div className="flex items-center justify-center gap-1">{isPending ? <Button type="button" size="sm" disabled={approvingId !== null} onClick={() => void approvePurchase(id)}>{approvingId === id ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Check className="mr-1 h-4 w-4" />}Approve</Button> : null}<button type="button" title="Delete stock purchase" className="rounded p-2 text-destructive hover:bg-destructive/10" onClick={() => deletePurchase(id)}><Trash2 className="h-4 w-4" /></button></div></TableCell> : null}
              </TableRow>
            })}
          </TableBody>
        </Table>
      </div>
      {!loading && stocks.length > 0 && (
        <div className="flex justify-end">
          <div className="rounded-lg border bg-muted/30 px-4 py-3 text-right">
            <p className="text-sm text-muted-foreground">Approved stock total for this range</p>
            <p className="text-xl font-semibold">₦{totalStock.toLocaleString()}</p>
          </div>
        </div>
      )}
    </main>
  )
}
