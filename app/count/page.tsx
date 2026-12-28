"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useSession } from "next-auth/react"
import Link from "next/link"
import { format } from "date-fns"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Check, Calendar as CalendarIcon, Loader2, Plus, Search, Layers, X, GitMerge, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { StockProductImageDialog } from "@/components/myComponents/subs/StockProductImageDialog"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

const ADD_TO_SHELF_OPTION = "__add_to_shelf__"
const ALL_PRODUCTS_OPTION = "__all_products__"
const COUNT_STOCK_ENABLED = true

type CountStockDraft = {
  productName: string
  isNewProduct: boolean
  carton: boolean
  cartonQty: string
  packsPerCarton: string
  pack: boolean
  packQty: string
  pcsCount: string
  pcsQty: string
  costPrice: string
  wholesale: boolean
  cartonSalesPrice: string
  packSalesPrice: string
  pcsSalesPrice: string
  expiry: string
}

const createCountStockDraft = (productName = "", isNewProduct = false): CountStockDraft => ({
  productName,
  isNewProduct,
  carton: false,
  cartonQty: "",
  packsPerCarton: "",
  pack: false,
  packQty: "",
  pcsCount: "",
  pcsQty: "",
  costPrice: "",
  wholesale: false,
  cartonSalesPrice: "",
  packSalesPrice: "",
  pcsSalesPrice: "",
  expiry: "",
})

type CountStockLine = Omit<CountStockDraft, "isNewProduct">

const countStockPieces = (line: CountStockLine) =>
  (line.carton ? Number(line.cartonQty) * Number(line.packsPerCarton) * Number(line.pcsCount) : 0)
  + (line.pack ? Number(line.packQty) * Number(line.pcsCount) : 0)
  + Number(line.pcsQty || 0)

type ProductCountItem = {
  productName: string
  availablePieces: number
  shortestExpiry: string | null
  shelfId: string | null
  shelfName: string | null
  packsPerCarton: number
  piecesPerPack: number
  cartonEnabled: boolean
  packEnabled: boolean
  pcsSalesPrice?: number
  packSalesPrice?: number
  cartonSalesPrice?: number
  countOrder?: number | null
  savedCountedPcs?: number | null
  savedCountedPacks?: number | null
  savedExpiry?: string | null
  // Local state fields
  countedPcs?: string | number
  countedPacks?: string | number | null
  expiryInput?: string
}

type ShelfItem = {
  id: string
  name: string
  number?: string
  rowFrom?: number
  rowTo?: number
  columnFrom?: number
  columnTo?: number
}

type CountTableTemplate = {
  id: string
  name: string
  lines: Array<{ productName: string; countOrder: number | null }>
}

type PendingTemplateAction = { type: "load"; id: string } | { type: "new" }

const countProductKey = (name: string) => name.replace(/\s+/g, " ").trim().toLowerCase()

function formatPcsToUnits(pcs: number, ppc: number, pCount: number, cartonEnabled: boolean, packEnabled: boolean): string {
  const absPcs = Math.abs(pcs)
  let remaining = absPcs
  let cartons = 0
  let packs = 0

  if (cartonEnabled && ppc > 0 && pCount > 0) {
    cartons = Math.floor(remaining / (ppc * pCount))
    remaining = remaining % (ppc * pCount)
  }

  if (packEnabled && pCount > 0) {
    packs = Math.floor(remaining / pCount)
    remaining = remaining % pCount
  }

  const pieces = remaining
  const parts: string[] = []

  if (cartonEnabled) parts.push(`${cartons} carton${cartons === 1 ? "" : "s"}`)
  if (packEnabled) parts.push(`${packs} pack${packs === 1 ? "" : "s"}`)
  parts.push(`${pieces} pcs`)

  const prefix = pcs < 0 ? "-" : pcs > 0 ? "+" : ""
  return `${prefix}${parts.join(", ")}`
}

export default function StockCountPage() {
  const { data: session } = useSession()
  const canMergeProducts = session?.user?.role === "admin" || session?.user?.role === "staff"
  const router = useRouter()
  const searchParams = useSearchParams()
  const editId = searchParams.get("edit")
  const [countMode, setCountMode] = useState<"quick" | "multi">("quick")
  const [products, setProducts] = useState<ProductCountItem[]>([])
  const [productImages, setProductImages] = useState<Record<string, string>>({})
  const [shelves, setShelves] = useState<ShelfItem[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle")
  const [dailyCountSaved, setDailyCountSaved] = useState(false)
  const [editingSavedCount, setEditingSavedCount] = useState(false)

  // Header controls state
  const [searchTerm, setSearchTerm] = useState("")
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false)
  const [stockSourceEnabled, setStockSourceEnabled] = useState(false)
  const [unstockedProductNames, setUnstockedProductNames] = useState<string[]>([])
  const [catalogProductNames, setCatalogProductNames] = useState<string[]>([])
  const [loadingUnstockedProducts, setLoadingUnstockedProducts] = useState(false)
  const [stockSearchTerm, setStockSearchTerm] = useState("")
  const [stockSearchDropdownOpen, setStockSearchDropdownOpen] = useState(false)
  const [stockDraft, setStockDraft] = useState<CountStockDraft>(createCountStockDraft())
  const [stockLines, setStockLines] = useState<CountStockLine[]>([])
  const [stockCompanyName, setStockCompanyName] = useState("")
  const [stockRepName, setStockRepName] = useState("")
  const [stockAmountPaid, setStockAmountPaid] = useState("")
  const [savingCountStock, setSavingCountStock] = useState(false)
  const [quickSelectedProductName, setQuickSelectedProductName] = useState<string | null>(null)
  const [quickCountedProductKeys, setQuickCountedProductKeys] = useState<Set<string>>(() => new Set())
  const [quickRemovedProductNames, setQuickRemovedProductNames] = useState<Set<string>>(() => new Set())
  const [savedDailyProductKeys, setSavedDailyProductKeys] = useState<Set<string>>(() => new Set())
  const [quickInsertBefore, setQuickInsertBefore] = useState("")
  const [tableName, setTableName] = useState("")
  const [countTemplates, setCountTemplates] = useState<CountTableTemplate[]>([])
  const [templatesLoading, setTemplatesLoading] = useState(false)
  const [templatePopoverOpen, setTemplatePopoverOpen] = useState(false)
  const [templateAction, setTemplateAction] = useState<PendingTemplateAction | null>(null)
  const [templateActionOpen, setTemplateActionOpen] = useState(false)
  const [loadingTemplate, setLoadingTemplate] = useState(false)
  const [savingTemplate, setSavingTemplate] = useState(false)
  const [selectedShelfFilter, setSelectedShelfFilter] = useState<string>(ALL_PRODUCTS_OPTION)
  const [sortBy, setSortBy] = useState<"countOrder" | "name" | "shelf" | "price" | "expected" | "status" | "expiry">("countOrder")
  const [countDate, setCountDate] = useState<Date>(new Date())
  const [assignShelfOpen, setAssignShelfOpen] = useState(false)
  const [assignProductName, setAssignProductName] = useState<string | null>(null)
  const [assignShelfId, setAssignShelfId] = useState("")

  // Create Shelf Dialog
  const [createShelfOpen, setCreateShelfOpen] = useState(false)
  const [shelfName, setShelfName] = useState("")
  const [shelfNumber, setShelfNumber] = useState("")
  const [shelfRowFrom, setShelfRowFrom] = useState("")
  const [shelfRowTo, setShelfRowTo] = useState("")
  const [shelfColFrom, setShelfColFrom] = useState("")
  const [shelfColTo, setShelfColTo] = useState("")
  const [savingShelf, setSavingShelf] = useState(false)

  // Merge Product Dialog
  const [mergeDialogOpen, setMergeDialogOpen] = useState(false)
  const [mergeSource, setMergeSource] = useState<string | null>(null)
  const [mergeTarget, setMergeTarget] = useState("")
  const [selectedMergeProducts, setSelectedMergeProducts] = useState<string[]>([])
  const [merging, setMerging] = useState(false)

  // View Stock Counts Date/Range Dialog
  const [dateRangeOpen, setDateRangeOpen] = useState(false)
  const [viewDate, setViewDate] = useState<Date>(new Date())
  const [viewRange, setViewRange] = useState<{ from: Date | undefined; to: Date | undefined }>({ from: undefined, to: undefined })
  const [currentPage, setCurrentPage] = useState(1)
  const productsPerPage = 75
  const tableTopRef = useRef<HTMLDivElement>(null)
  const nextCountOrderRef = useRef(0)

  const refreshCountTemplates = useCallback(async () => {
    setTemplatesLoading(true)
    try {
      const response = await fetch("/api/inventory/count/templates")
      const result = await response.json()
      if (!response.ok) throw new Error(result?.error || "Unable to load count table templates")
      if (!Array.isArray(result)) throw new Error("Invalid count table template response")
      setCountTemplates(result)
    } catch (error) {
      console.error("Unable to load count table templates", error)
      toast.error(error instanceof Error ? error.message : "Unable to load count table templates")
    } finally {
      setTemplatesLoading(false)
    }
  }, [])

  useEffect(() => { if (editId) setCountMode("multi") }, [editId])
  useEffect(() => { void loadCountData() }, [editId, countDate, selectedShelfFilter])
  useEffect(() => {
    setQuickCountedProductKeys(new Set())
    setQuickRemovedProductNames(new Set())
    setQuickSelectedProductName(null)
    setQuickInsertBefore("")
    setTableName("")
    setSearchTerm("")
    setSearchDropdownOpen(false)
  }, [countDate, selectedShelfFilter])
  useEffect(() => { void refreshCountTemplates() }, [refreshCountTemplates])
  useEffect(() => {
    if (!stockSourceEnabled) return
    let active = true
    setLoadingUnstockedProducts(true)
    fetch("/api/inventory/products/unstocked-for-count")
      .then(async (response) => {
        const result = await response.json()
        if (!response.ok) throw new Error(result?.error || "Unable to load unstocked products")
        if (!Array.isArray(result)) throw new Error("Invalid unstocked product response")
        if (active) setUnstockedProductNames(result.filter((name): name is string => typeof name === "string"))
      })
      .catch((error) => {
        console.error("Unable to load unstocked products for Count", error)
        if (active) toast.error(error instanceof Error ? error.message : "Unable to load unstocked products")
      })
      .finally(() => {
        if (active) setLoadingUnstockedProducts(false)
      })
    return () => { active = false }
  }, [stockSourceEnabled])
  useEffect(() => {
    let active = true
    fetch("/api/inventory/products?withImages=true")
      .then((response) => {
        if (!response.ok) throw new Error("Unable to load product images")
        return response.json()
      })
      .then((data) => {
        if (!active || !Array.isArray(data)) return
        const images: Record<string, string> = {}
        data.forEach((product: { name?: string; images?: string[]; thumbnailUrls?: string[] }) => {
          if (!product.name) return
          const image = [...(product.thumbnailUrls ?? []), ...(product.images ?? [])].find((item) => typeof item === "string" && item.trim())
          if (image) images[countProductKey(product.name)] = image
        })
        setCatalogProductNames(data
          .map((product: { name?: string }) => product.name)
          .filter((name: unknown): name is string => typeof name === "string"))
        setProductImages(images)
      })
      .catch((error) => {
        console.error("Unable to load count product images", error)
        if (active) toast.error("Unable to load product images")
      })
    return () => { active = false }
  }, [])

  const loadCountData = async () => {
    setLoading(true)
    setDailyCountSaved(false)
    setEditingSavedCount(Boolean(editId))
    try {
      let loadedShelves: ShelfItem[] = []
      const shelvesResponse = await fetch("/api/inventory/shelves")
      if (shelvesResponse.ok) {
        const shelvesData = await shelvesResponse.json()
        loadedShelves = Array.isArray(shelvesData) ? shelvesData : []
        setShelves(loadedShelves)
      }

      if (!selectedShelfFilter.trim() || selectedShelfFilter === ADD_TO_SHELF_OPTION || selectedShelfFilter === ALL_PRODUCTS_OPTION) {
        const response = await fetch(`/api/inventory/count?date=${format(countDate, "yyyy-MM-dd")}`)
        if (!response.ok) throw new Error("Unable to load count data")
        const data = await response.json()
        const savedLines = new Map<string, any>()
        data.savedCount?.lines?.forEach((line: any) => savedLines.set(line.productName.trim().toLowerCase(), line))
        setSavedDailyProductKeys(new Set([...savedLines.keys()].map(countProductKey)))
        let nextProducts = (data.products || []).map((p: ProductCountItem) => ({
          ...p,
          countOrder: savedLines.get(p.productName.trim().toLowerCase())?.countOrder ?? p.countOrder ?? null,
          countedPcs: savedLines.get(p.productName.trim().toLowerCase())?.countedPcs ?? p.savedCountedPcs ?? "",
          countedPacks: savedLines.get(p.productName.trim().toLowerCase())?.countedPacks ?? p.savedCountedPacks ?? null,
          expiryInput: (savedLines.get(p.productName.trim().toLowerCase())?.expiry || p.savedExpiry || p.shortestExpiry)?.split("T")[0] ?? "",
        }))
        if (editId) {
          const savedResponse = await fetch(`/api/inventory/count?id=${editId}`)
          if (savedResponse.ok) {
            const saved = await savedResponse.json()
            const savedDate = new Date(saved.date)
            if (format(countDate, "yyyy-MM-dd") !== format(savedDate, "yyyy-MM-dd")) setCountDate(savedDate)
            const savedShelfName = saved.shelfName || saved.lines?.[0]?.shelfName || ""
            if (savedShelfName) setSelectedShelfFilter(savedShelfName)
            nextProducts = saved.lines
              .filter((line: any) => !savedShelfName || !line.shelfName || line.shelfName === savedShelfName)
              .map((line: any) => ({
                productName: line.productName,
                countOrder: line.countOrder ?? null,
                availablePieces: line.expectedPcs,
                shortestExpiry: line.expiry,
                shelfId: null,
                shelfName: line.shelfName || savedShelfName || null,
                packsPerCarton: line.packsPerCarton || 0,
                piecesPerPack: line.piecesPerPack || 0,
                cartonEnabled: Boolean(line.packsPerCarton),
                packEnabled: Boolean(line.piecesPerPack),
                countedPcs: line.countedPcs == null ? "" : line.countedPcs,
                countedPacks: line.countedPacks ?? null,
                expiryInput: line.expiry ? line.expiry.split("T")[0] : "",
              }))
          }
        }
        const nextShelves = Array.isArray(data.shelves) ? data.shelves : loadedShelves
        setProducts(nextProducts)
        setQuickCountedProductKeys(new Set(nextProducts
          .filter((product: ProductCountItem) => (product.countedPcs !== "" && product.countedPcs != null) || (product.expiryInput || "") !== (product.shortestExpiry ? product.shortestExpiry.split("T")[0] : ""))
          .map((product: ProductCountItem) => countProductKey(product.productName))))
        setShelves(nextShelves)
        setDailyCountSaved(Boolean(data.savedCount))
        nextCountOrderRef.current = Math.max(Number(data.maxCountOrder) || 0, ...nextProducts.map((product: ProductCountItem) => Number(product.countOrder) || 0))
        setLoading(false)
        return
      }

      const query = new URLSearchParams({ date: format(countDate, "yyyy-MM-dd") })
      query.set("shelf", selectedShelfFilter.trim())

      const response = await fetch(`/api/inventory/count?${query.toString()}`)
      if (!response.ok) throw new Error("Unable to load count data")
      const data = await response.json()
      const savedLines = new Map<string, any>()
      data.savedCount?.lines?.forEach((line: any) => savedLines.set(line.productName.trim().toLowerCase(), line))
      setSavedDailyProductKeys(new Set([...savedLines.keys()].map(countProductKey)))
      let nextProducts = (data.products || []).map((p: ProductCountItem) => ({
        ...p,
        countOrder: savedLines.get(p.productName.trim().toLowerCase())?.countOrder ?? p.countOrder ?? null,
        countedPcs: savedLines.get(p.productName.trim().toLowerCase())?.countedPcs ?? p.savedCountedPcs ?? "",
        countedPacks: savedLines.get(p.productName.trim().toLowerCase())?.countedPacks ?? p.savedCountedPacks ?? null,
        expiryInput: (savedLines.get(p.productName.trim().toLowerCase())?.expiry || p.savedExpiry || p.shortestExpiry)?.split("T")[0] ?? "",
      }))
      if (editId) {
        const savedResponse = await fetch(`/api/inventory/count?id=${editId}`)
        if (savedResponse.ok) {
          const saved = await savedResponse.json()
          const savedDate = new Date(saved.date)
          if (format(countDate, "yyyy-MM-dd") !== format(savedDate, "yyyy-MM-dd")) setCountDate(savedDate)
          const savedShelfName = saved.shelfName || saved.lines?.[0]?.shelfName || ""
          if (savedShelfName) setSelectedShelfFilter(savedShelfName)
          nextProducts = saved.lines
            .filter((line: any) => !savedShelfName || !line.shelfName || line.shelfName === savedShelfName)
            .map((line: any) => ({
              productName: line.productName,
              countOrder: line.countOrder ?? null,
              availablePieces: line.expectedPcs,
              shortestExpiry: line.expiry,
              shelfId: null,
              shelfName: line.shelfName || savedShelfName || null,
              packsPerCarton: line.packsPerCarton || 0,
              piecesPerPack: line.piecesPerPack || 0,
              cartonEnabled: Boolean(line.packsPerCarton),
              packEnabled: Boolean(line.piecesPerPack),
              countedPcs: line.countedPcs == null ? "" : line.countedPcs,
              countedPacks: line.countedPacks ?? null,
              expiryInput: line.expiry ? line.expiry.split("T")[0] : "",
            }))
        }
      }
      setProducts(nextProducts)
      setQuickCountedProductKeys(new Set(nextProducts
        .filter((product: ProductCountItem) => (product.countedPcs !== "" && product.countedPcs != null) || (product.expiryInput || "") !== (product.shortestExpiry ? product.shortestExpiry.split("T")[0] : ""))
        .map((product: ProductCountItem) => countProductKey(product.productName))))
      setDailyCountSaved(Boolean(data.savedCount))
      nextCountOrderRef.current = Math.max(Number(data.maxCountOrder) || 0, ...nextProducts.map((product: ProductCountItem) => Number(product.countOrder) || 0))
      const nextShelves = Array.isArray(data.shelves) ? data.shelves : loadedShelves
      setShelves(nextShelves)
    } catch {
      toast.error("Unable to load stock products")
    } finally {
      setLoading(false)
    }
  }

  const handleShelfCreate = async () => {
    if (!shelfName.trim()) return toast.error("Enter a shelf name")
    setSavingShelf(true)
    try {
      const response = await fetch("/api/inventory/shelves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: shelfName,
          number: shelfNumber,
          rowFrom: shelfRowFrom,
          rowTo: shelfRowTo,
          columnFrom: shelfColFrom,
          columnTo: shelfColTo,
        }),
      })
      if (!response.ok) throw new Error()
      const newShelf = await response.json()
      setShelves((prev) => [...prev, newShelf].sort((a, b) => a.name.localeCompare(b.name)))
      setCreateShelfOpen(false)
      setShelfName("")
      setShelfNumber("")
      setShelfRowFrom("")
      setShelfRowTo("")
      setShelfColFrom("")
      setShelfColTo("")
      toast.success("Shelf created successfully")
    } catch {
      toast.error("Unable to create shelf")
    } finally {
      setSavingShelf(false)
    }
  }

  const handleExpiryChange = async (productName: string, dateStr: string) => {
    setSaveState("idle")
    setProducts((prev) =>
      prev.map((p) => (p.productName === productName ? { ...p, expiryInput: dateStr } : p))
    )
    if (dateStr) {
      try {
        await fetch("/api/inventory/stock/expiry", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productName, expiry: dateStr }),
        })
      } catch (err) {
        console.error(err)
      }
    }
  }

  const handleCountChange = (productName: string, val: string, unit: "pcs" | "pack" = "pcs") => {
    setSaveState("idle")
    const currentProduct = products.find((product) => product.productName === productName)
    const countOrder = currentProduct?.countOrder ?? (val !== "" ? ++nextCountOrderRef.current : null)
    setProducts((prev) => prev.map((product) => {
      if (product.productName !== productName) return product
      const piecesPerPack = Number(product.piecesPerPack) || 0
      if (piecesPerPack <= 0) return { ...product, countOrder, countedPcs: val, countedPacks: null }
      const totalCount = product.countedPcs === "" || product.countedPcs == null ? null : Number(product.countedPcs)
      const currentPacks = product.countedPacks == null
        ? (totalCount == null ? "" : String(Math.floor(totalCount / piecesPerPack)))
        : String(product.countedPacks)
      const currentLoosePcs = totalCount == null ? "" : String(totalCount - (Number(currentPacks) || 0) * piecesPerPack)
      const nextPacks = unit === "pack" ? val : currentPacks
      const nextLoosePcs = unit === "pcs" ? val : currentLoosePcs
      const counted = nextPacks === "" && nextLoosePcs === ""
        ? ""
        : (Number(nextPacks) || 0) * piecesPerPack + (Number(nextLoosePcs) || 0)
      return { ...product, countOrder, countedPcs: counted, countedPacks: nextPacks }
    }))
  }

  const removeQuickCountProduct = (productName: string) => {
    const key = countProductKey(productName)
    const remaining = products
      .filter((product) => quickCountedProductKeys.has(countProductKey(product.productName))
        && countProductKey(product.productName) !== key)
      .sort((left, right) => (left.countOrder ?? Number.MAX_SAFE_INTEGER) - (right.countOrder ?? Number.MAX_SAFE_INTEGER))
    const nextOrder = new Map(remaining.map((product, index) => [countProductKey(product.productName), index + 1]))
    setQuickCountedProductKeys((current) => {
      const next = new Set(current)
      next.delete(key)
      return next
    })
    if (savedDailyProductKeys.has(key)) {
      setQuickRemovedProductNames((current) => new Set(current).add(key))
    }
    setProducts((current) => current.map((product) =>
      countProductKey(product.productName) === key
        ? {
            ...product,
            countedPcs: "",
            countedPacks: null,
            countOrder: null,
            expiryInput: product.shortestExpiry ? product.shortestExpiry.split("T")[0] : "",
          }
        : nextOrder.has(countProductKey(product.productName))
          ? { ...product, countOrder: nextOrder.get(countProductKey(product.productName)) }
          : product
    ))
    if (countProductKey(quickSelectedProductName || "") === key) {
      setQuickSelectedProductName(null)
      setQuickInsertBefore("")
      setSearchTerm("")
    }
    setSaveState("idle")
  }

  const hasQuickDraft = () =>
    quickCountedProductKeys.size > 0 || Boolean(tableName.trim()) || Boolean(quickSelectedProductName)

  const clearQuickTableDraft = () => {
    const keysToClear = quickCountedProductKeys
    setProducts((current) => current.map((product) =>
      keysToClear.has(countProductKey(product.productName))
        ? {
            ...product,
            countedPcs: "",
            countedPacks: null,
            countOrder: null,
            expiryInput: product.shortestExpiry ? product.shortestExpiry.split("T")[0] : "",
          }
        : product
    ))
    setQuickCountedProductKeys(new Set())
    setQuickRemovedProductNames(new Set())
    setQuickSelectedProductName(null)
    setQuickInsertBefore("")
    setTableName("")
    setSearchTerm("")
    setSearchDropdownOpen(false)
    setEditingSavedCount(dailyCountSaved)
    setSaveState("idle")
  }

  const loadCountTemplate = async (id: string) => {
    setLoadingTemplate(true)
    try {
      const response = await fetch(`/api/inventory/count/templates?id=${encodeURIComponent(id)}`)
      const result = await response.json()
      if (!response.ok) throw new Error(result?.error || "Unable to load count table template")
      if (!Array.isArray(result.lines)) throw new Error("Invalid count table template")

      const availableByKey = new Map(products.map((product) => [countProductKey(product.productName), product]))
      const orderedLines = [...result.lines].sort((left: CountTableTemplate["lines"][number], right: CountTableTemplate["lines"][number]) =>
        (left.countOrder ?? Number.MAX_SAFE_INTEGER) - (right.countOrder ?? Number.MAX_SAFE_INTEGER)
      )
      const availableLines = orderedLines
        .map((line: CountTableTemplate["lines"][number]) => availableByKey.get(countProductKey(line.productName)))
        .filter((product): product is ProductCountItem => Boolean(product))
      if (availableLines.length === 0) {
        toast.error("None of this template's products are available for the selected date and shelf")
        return
      }

      const orderByKey = new Map(availableLines.map((product, index) => [countProductKey(product.productName), index + 1]))
      const availableKeys = new Set(orderByKey.keys())
      setProducts((current) => current.map((product) => {
        const order = orderByKey.get(countProductKey(product.productName))
        if (order == null) return product
        return {
          ...product,
          countOrder: order,
          countedPcs: "",
          countedPacks: null,
          expiryInput: product.shortestExpiry ? product.shortestExpiry.split("T")[0] : "",
        }
      }))
      setQuickCountedProductKeys(availableKeys)
      setQuickRemovedProductNames(new Set())
      setQuickSelectedProductName(availableLines[0].productName)
      setSearchTerm(availableLines[0].productName)
      setQuickInsertBefore(availableLines[1] ? countProductKey(availableLines[1].productName) : "")
      setTableName(result.name)
      setCountMode("quick")
      setEditingSavedCount(dailyCountSaved || editingSavedCount)
      setTemplatePopoverOpen(false)
      setSaveState("idle")
      const skippedCount = orderedLines.length - availableLines.length
      toast.success(`Loaded "${result.name}" with ${availableLines.length} product(s)${skippedCount ? `; ${skippedCount} unavailable product(s) skipped` : ""}`)
    } catch (error) {
      console.error("Unable to load count table template", error)
      toast.error(error instanceof Error ? error.message : "Unable to load count table template")
    } finally {
      setLoadingTemplate(false)
    }
  }

  const requestTemplateAction = (action: PendingTemplateAction) => {
    setTemplatePopoverOpen(false)
    if (hasQuickDraft()) {
      setTemplateAction(action)
      setTemplateActionOpen(true)
      return
    }
    if (action.type === "load") void loadCountTemplate(action.id)
    else clearQuickTableDraft()
  }

  const confirmTemplateAction = () => {
    if (!templateAction) return
    const action = templateAction
    setTemplateAction(null)
    setTemplateActionOpen(false)
    if (action.type === "load") void loadCountTemplate(action.id)
    else clearQuickTableDraft()
  }

  const saveCountTableTemplate = async () => {
    const name = tableName.trim()
    if (!name) {
      toast.error("Enter a name for this count table")
      return
    }
    const lines = products
      .filter((product) => quickCountedProductKeys.has(countProductKey(product.productName)))
      .sort((left, right) => (left.countOrder ?? Number.MAX_SAFE_INTEGER) - (right.countOrder ?? Number.MAX_SAFE_INTEGER))
    if (!lines.length) {
      toast.error("Add at least one product to the count table")
      return
    }
    const hasCountedLine = lines.some((product) =>
      (product.countedPcs !== "" && product.countedPcs != null)
      || (product.expiryInput || "") !== (product.shortestExpiry ? product.shortestExpiry.split("T")[0] : "")
    )
    if (!hasCountedLine) {
      toast.error("Enter a physical count or update an expiry before saving this table")
      return
    }

    setSavingTemplate(true)
    try {
      const response = await fetch("/api/inventory/count/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          date: format(countDate, "yyyy-MM-dd"),
          lines: lines.map((product) => ({
            productName: product.productName,
            countedPcs: product.countedPcs,
            expiryChanged: (product.expiryInput || "") !== (product.shortestExpiry ? product.shortestExpiry.split("T")[0] : ""),
            countOrder: product.countOrder,
          })),
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result?.error || "Unable to save count table template")
      toast.success(`Count table "${name}" saved`)
      setQuickCountedProductKeys(new Set())
      setQuickSelectedProductName(null)
      setQuickInsertBefore("")
      setTableName("")
      setSearchTerm("")
      setSearchDropdownOpen(false)
      setTemplatePopoverOpen(false)
      await refreshCountTemplates()
    } catch (error) {
      console.error("Unable to save count table template", error)
      toast.error(error instanceof Error ? error.message : "Unable to save count table template")
    } finally {
      setSavingTemplate(false)
    }
  }

  const normalizeProductSearch = (value: string) => value.toLocaleLowerCase().replace(/[^a-z0-9]/g, "")

  const handleShelfAssign = (productName: string, shelfId: string) => {
    const targetShelf = shelves.find((s) => s.id === shelfId)
    setProducts((prev) =>
      prev.map((p) =>
        p.productName === productName
          ? { ...p, shelfId: targetShelf?.id ?? null, shelfName: targetShelf?.name ?? null }
          : p
      )
    )
  }

  const handleAssignShelfToProduct = async () => {
    if (!assignProductName || !assignShelfId.trim()) {
      toast.error("Select a shelf to save the product to")
      return
    }

    const shelf = shelves.find((item) => item.id === assignShelfId)
    if (!shelf) {
      toast.error("Selected shelf was not found")
      return
    }

    try {
      const response = await fetch("/api/inventory/products/shelf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productName: assignProductName, shelfId: assignShelfId }),
      })

      if (!response.ok) {
        const error = await response.json().catch(() => null)
        throw new Error(error?.error || "Unable to assign shelf")
      }

      setProducts((prev) =>
        prev.map((product) =>
          product.productName === assignProductName
            ? { ...product, shelfId: shelf.id, shelfName: shelf.name }
            : product
        )
      )
      setAssignShelfOpen(false)
      setAssignProductName(null)
      setAssignShelfId("")
      toast.success(`${assignProductName} was added to ${shelf.name}`)
      if (selectedShelfFilter === shelf.name) loadCountData()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to assign shelf")
    }
  }

  const handleMergeExecute = async () => {
    if (!preservedTarget) return toast.error("Please tick at least one product with checkbox")
    if (sourcesToMerge.length === 0) return toast.error("Tick other duplicate versions to merge into '" + preservedTarget + "'")
    setMerging(true)
    try {
      const response = await fetch("/api/inventory/products/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceProductNames: sourcesToMerge,
          targetProductName: preservedTarget,
        }),
      })
      if (!response.ok) {
        const error = await response.json().catch(() => null)
        throw new Error(error?.error || "Unable to merge products")
      }
      toast.success(`Merged ${sourcesToMerge.length} product(s) into '${preservedTarget}'`)
      setMergeDialogOpen(false)
      setMergeSource(null)
      setSelectedMergeProducts([])
      setMergeTarget("")
      loadCountData()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to merge products")
    } finally {
      setMerging(false)
    }
  }

  const addCountStockLine = () => {
    const candidate: CountStockLine = {
      productName: stockDraft.productName,
      carton: stockDraft.carton,
      cartonQty: stockDraft.cartonQty,
      packsPerCarton: stockDraft.packsPerCarton,
      pack: stockDraft.pack,
      packQty: stockDraft.packQty,
      pcsCount: stockDraft.pcsCount,
      pcsQty: stockDraft.pcsQty,
      costPrice: stockDraft.costPrice,
      wholesale: stockDraft.wholesale,
      cartonSalesPrice: stockDraft.cartonSalesPrice,
      packSalesPrice: stockDraft.packSalesPrice,
      pcsSalesPrice: stockDraft.pcsSalesPrice,
      expiry: stockDraft.expiry,
    }
    const quantity = countStockPieces(candidate)
    const cost = Number(stockDraft.costPrice)
    const hasSelectedPackaging = stockDraft.carton || stockDraft.pack
    const hasCartonPrice = stockDraft.carton && Number(stockDraft.cartonSalesPrice) > 0
    const hasPackPrice = stockDraft.pack && Number(stockDraft.packSalesPrice) > 0
    const hasPcsPrice = Number(stockDraft.pcsSalesPrice) > 0
    if (!stockDraft.productName) {
      toast.error("Choose a product before adding it to the stock table")
      return
    }
    if (
      !Number.isFinite(quantity) || quantity <= 0
      || (stockDraft.carton && [stockDraft.cartonQty, stockDraft.packsPerCarton, stockDraft.pcsCount].some((value) => !Number.isFinite(Number(value)) || Number(value) <= 0))
      || (stockDraft.pack && [stockDraft.packQty, stockDraft.pcsCount].some((value) => !Number.isFinite(Number(value)) || Number(value) <= 0))
      || (!hasSelectedPackaging && (!Number.isFinite(Number(stockDraft.pcsQty)) || Number(stockDraft.pcsQty) <= 0))
    ) {
      toast.error("Enter a quantity greater than zero")
      return
    }
    if (stockDraft.costPrice === "" || !Number.isFinite(cost) || cost < 0) {
      toast.error("Enter a valid purchase cost")
      return
    }
    if (!hasCartonPrice && !hasPackPrice && !hasPcsPrice) {
      toast.error("Enter at least one sales price for the selected units")
      return
    }
    if (stockLines.some((line) => countProductKey(line.productName) === countProductKey(stockDraft.productName))) {
      toast.error("This product is already in the stock table")
      return
    }

    setStockLines((current) => [...current, candidate])
    setStockDraft(createCountStockDraft())
    setStockSearchTerm("")
    setStockSearchDropdownOpen(false)
  }

  const handleSaveCountStock = async () => {
    if (savingCountStock) return
    if (stockDraft.productName) {
      toast.error("Add the selected product to the stock table before submitting")
      return
    }
    if (stockLines.length === 0) {
      toast.error("Add at least one product to the stock table")
      return
    }

    setSavingCountStock(true)
    try {
      const response = await fetch("/api/inventory/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "count",
          date: { date: format(countDate, "yyyy-MM-dd") },
          companyName: stockCompanyName,
          repName: stockRepName,
          amountPaid: Number(stockAmountPaid) || 0,
          rows: stockLines.map((line) => ({
            ...line,
            cartonQty: line.cartonQty ? Number(line.cartonQty) : "",
            packsPerCarton: line.packsPerCarton ? Number(line.packsPerCarton) : "",
            packQty: line.packQty ? Number(line.packQty) : "",
            pcsCount: line.pcsCount ? Number(line.pcsCount) : "",
            pcsQty: line.pcsQty ? Number(line.pcsQty) : "",
            costPrice: Number(line.costPrice),
            cartonSalesPrice: line.cartonSalesPrice ? Number(line.cartonSalesPrice) : "",
            packSalesPrice: line.packSalesPrice ? Number(line.packSalesPrice) : "",
            pcsSalesPrice: line.pcsSalesPrice ? Number(line.pcsSalesPrice) : "",
            expiry: line.expiry || undefined,
          })),
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result?.error || "Unable to submit stock table")
      setStockLines([])
      setStockCompanyName("")
      setStockRepName("")
      setStockAmountPaid("")
      toast.success(result.approvalStatus === "pending"
        ? "Stock table submitted. It will be available after admin approval."
        : "Stock table saved and approved.")
    } catch (error) {
      console.error("Unable to submit Count stock table", error)
      toast.error(error instanceof Error ? error.message : "Unable to submit stock table")
    } finally {
      setSavingCountStock(false)
    }
  }

  const handleSaveStockCount = async () => {
    if (countMode === "quick" && quickSelectedProductName) {
      toast.error("Add the selected product to the count list before saving")
      return
    }
    setSaving(true)
    setSaveState("saving")
    try {
      const countScopeProducts = countMode === "quick"
        ? products.filter((product) => quickCountedProductKeys.has(countProductKey(product.productName)))
        : products
      const lines = countScopeProducts.filter((p) =>
        p.countedPcs !== "" && p.countedPcs !== undefined && p.countedPcs !== null
        || (p.expiryInput || "") !== (p.shortestExpiry ? p.shortestExpiry.split("T")[0] : "")
      ).map((p) => {
        const countedPcs = p.countedPcs !== "" && p.countedPcs !== undefined && p.countedPcs !== null ? Number(p.countedPcs) : null
        const shelfName = selectedShelfFilter !== ADD_TO_SHELF_OPTION && selectedShelfFilter !== ALL_PRODUCTS_OPTION
          ? selectedShelfFilter
          : p.shelfName || undefined
        return {
          productName: p.productName,
          shelfName,
          shelfId: p.shelfId || undefined,
          expectedPcs: p.availablePieces,
          countedPcs: countedPcs != null && Number.isFinite(countedPcs) ? countedPcs : null,
          countedPacks: p.countedPacks === "" || p.countedPacks == null ? null : Number(p.countedPacks),
          countOrder: p.countOrder,
          expiry: p.expiryInput ? new Date(p.expiryInput).toISOString() : undefined,
          packsPerCarton: p.packsPerCarton || undefined,
          piecesPerPack: p.piecesPerPack || undefined,
        }
      })
      if (!lines.length && quickRemovedProductNames.size === 0) {
        toast.error("Enter a count or change an expiry date before saving")
        setSaveState("idle")
        return
      }

      const shelfName = selectedShelfFilter !== ADD_TO_SHELF_OPTION && selectedShelfFilter !== ALL_PRODUCTS_OPTION ? selectedShelfFilter : undefined
      const shelfId = shelfName ? shelves.find((shelf) => shelf.name === shelfName)?.id : undefined
      const payload = {
        date: format(countDate, "yyyy-MM-dd"),
        shelfName,
        shelfId,
        lines,
        removedProductNames: [...quickRemovedProductNames],
      }
      const response = await fetch("/api/inventory/count", {
        method: editId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editId || undefined, ...payload }),
      })
      if (!response.ok) throw new Error()

      setSaveState("saved")
      const hasRemainingDailyProducts = [...savedDailyProductKeys].some((key) => !quickRemovedProductNames.has(key)) || lines.length > 0
      setDailyCountSaved(hasRemainingDailyProducts)
      setEditingSavedCount(false)
      setSavedDailyProductKeys(new Set([
        ...[...savedDailyProductKeys].filter((key) => !quickRemovedProductNames.has(key)),
        ...lines.map((line) => countProductKey(line.productName)),
      ]))
      setQuickRemovedProductNames(new Set())
      if (!hasRemainingDailyProducts) setSaveState("idle")
      toast.success("Stock count session saved successfully")
      if (editId) router.push(`/count/${format(countDate, "yyyy-MM-dd")}`)
    } catch {
      setSaveState("error")
      toast.error("Unable to save stock count session")
    } finally {
      setSaving(false)
    }
  }

  // Filter & Search suggestions
  const searchSuggestions = useMemo(() => {
    const query = normalizeProductSearch(searchTerm)
    if (query.length < 3) return []
    return products.filter((p) => normalizeProductSearch(p.productName).includes(query)).slice(0, 10)
  }, [searchTerm, products])
  const stockSearchSuggestions = useMemo(() => {
    const query = normalizeProductSearch(stockSearchTerm)
    if (query.length < 2) return []
    return unstockedProductNames
      .filter((name) => normalizeProductSearch(name).includes(query))
      .slice(0, 10)
  }, [stockSearchTerm, unstockedProductNames])
  const canCreateStockProduct = stockSearchTerm.trim().length >= 2
    && !catalogProductNames.some((name) => countProductKey(name) === countProductKey(stockSearchTerm))
  const quickSelectedProduct = quickSelectedProductName
    ? products.find((product) => countProductKey(product.productName) === countProductKey(quickSelectedProductName))
    : undefined

  const mergeTargetSuggestions = useMemo(() => {
    const query = normalizeProductSearch(mergeTarget)
    if (query.length < 2) return []
    return products
      .filter((p) => normalizeProductSearch(p.productName).includes(query))
      .slice(0, 15)
  }, [mergeTarget, products])

  // The last checked product is the preserved target name
  const preservedTarget = selectedMergeProducts.length > 0
    ? selectedMergeProducts[selectedMergeProducts.length - 1]
    : null

  const sourcesToMerge = useMemo(() => {
    if (!preservedTarget) return []
    const set = new Set<string>()
    if (mergeSource && mergeSource.toLowerCase() !== preservedTarget.toLowerCase()) {
      set.add(mergeSource)
    }
    for (const p of selectedMergeProducts) {
      if (p.toLowerCase() !== preservedTarget.toLowerCase()) {
        set.add(p)
      }
    }
    return Array.from(set)
  }, [mergeSource, selectedMergeProducts, preservedTarget])

  const toggleMergeProduct = (name: string) => {
    setSelectedMergeProducts((prev) => {
      const exists = prev.some((p) => p.toLowerCase() === name.toLowerCase())
      if (exists) {
        return prev.filter((p) => p.toLowerCase() !== name.toLowerCase())
      }
      return [...prev.filter((p) => p.toLowerCase() !== name.toLowerCase()), name]
    })
  }

  const setAsPreservedTarget = (name: string) => {
    setSelectedMergeProducts((prev) => [
      ...prev.filter((p) => p.toLowerCase() !== name.toLowerCase()),
      name,
    ])
  }

  // Filtered and Sorted Products
  const filteredProducts = useMemo(() => {
    let list = [...products]

    if (countMode === "quick") {
      list = list.filter((product) => quickCountedProductKeys.has(countProductKey(product.productName)))
    }

    const query = normalizeProductSearch(searchTerm)
    if (countMode === "multi" && query) {
      list = list.filter((p) => normalizeProductSearch(p.productName).includes(query))
    }

    if (selectedShelfFilter && selectedShelfFilter !== ADD_TO_SHELF_OPTION && selectedShelfFilter !== ALL_PRODUCTS_OPTION) {
      list = list.filter((p) => (p.shelfName || "Unassigned") === selectedShelfFilter)
    }

    // Sort items:
    // 1. Uncounted items stay on top; counted items move to the bottom.
    // 2. Secondary sort based on `sortBy`.
    list.sort((a, b) => {
      const aHasCount = a.countedPcs !== "" && a.countedPcs !== undefined && a.countedPcs !== null
      const bHasCount = b.countedPcs !== "" && b.countedPcs !== undefined && b.countedPcs !== null

      if (sortBy === "countOrder") {
        const aOrder = a.countOrder ?? Number.POSITIVE_INFINITY
        const bOrder = b.countOrder ?? Number.POSITIVE_INFINITY
        return aOrder - bOrder || a.productName.localeCompare(b.productName)
      }

      if (!aHasCount && bHasCount) return -1
      if (aHasCount && !bHasCount) return 1

      if (sortBy === "name") return a.productName.localeCompare(b.productName)
      if (sortBy === "shelf") return (a.shelfName || "ZZZ").localeCompare(b.shelfName || "ZZZ")
      if (sortBy === "expected") return b.availablePieces - a.availablePieces
      if (sortBy === "price") return (b.pcsSalesPrice || 0) - (a.pcsSalesPrice || 0)
      if (sortBy === "expiry") {
        const aExpiry = a.expiryInput || a.shortestExpiry
        const bExpiry = b.expiryInput || b.shortestExpiry
        if (!aExpiry && !bExpiry) return 0
        if (!aExpiry) return -1
        if (!bExpiry) return 1
        return new Date(aExpiry).getTime() - new Date(bExpiry).getTime()
      }
      if (sortBy === "status") {
        const aDiff = aHasCount ? Number(a.countedPcs) - a.availablePieces : 0
        const bDiff = bHasCount ? Number(b.countedPcs) - b.availablePieces : 0
        return aDiff - bDiff
      }
      return a.productName.localeCompare(b.productName)
    })

    return list
  }, [products, searchTerm, selectedShelfFilter, sortBy, countMode, quickCountedProductKeys])

  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * productsPerPage
    return filteredProducts.slice(start, start + productsPerPage)
  }, [filteredProducts, currentPage])
  const totalPages = Math.ceil(filteredProducts.length / productsPerPage)
  const pageNumbers = useMemo(() => {
    const firstPage = Math.max(1, currentPage - 3)
    const lastPage = Math.min(totalPages, currentPage + 3)
    return Array.from({ length: lastPage - firstPage + 1 }, (_, index) => firstPage + index)
  }, [currentPage, totalPages])
  useEffect(() => { setCurrentPage(1) }, [searchTerm, selectedShelfFilter, sortBy])

  return (
    <main className="space-y-6 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Inventory physical audit</p>
          <h1 className="text-3xl font-bold">{editId ? "Edit stock count" : "Stock count"}</h1>
          <p className="text-sm text-muted-foreground">Record shelf counts, verify expiry dates, and analyze stock differences.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" type="button" onClick={() => setCreateShelfOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Create shelf
          </Button>
          <Button variant="outline" type="button" onClick={() => setDateRangeOpen(true)}>
            <CalendarIcon className="mr-1.5 h-4 w-4" />
            View stock counts
          </Button>
          <Button variant="outline" asChild>
            <Link href="/stock">Back to stock</Link>
          </Button>
        </div>
      </div>

      <Tabs
        value={countMode}
        onValueChange={(value) => {
          setCountMode(value as "quick" | "multi")
          setStockSourceEnabled(false)
          setStockDraft(createCountStockDraft())
          setStockSearchTerm("")
          setQuickSelectedProductName(null)
          setSearchTerm("")
          setSearchDropdownOpen(false)
          setStockSearchDropdownOpen(false)
        }}
      >
        <TabsList aria-label="Stock count mode" className="grid w-full max-w-sm grid-cols-2">
          <TabsTrigger value="quick" disabled={Boolean(editId)}>Quick Count</TabsTrigger>
          <TabsTrigger value="multi" disabled={Boolean(editId)}>Multi Count</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Top Search & Filter Bar */}
      <div className="grid gap-3 grid-cols-1 md:grid-cols-4 items-end rounded-lg border bg-card p-4">
        <div className="relative md:col-span-2">
          {COUNT_STOCK_ENABLED && countMode === "quick" && !editId ? (
            <label htmlFor="count-stock-source" className="mb-2 flex cursor-pointer items-center gap-2 text-sm font-medium">
              <input
                id="count-stock-source"
                type="checkbox"
                className="h-4 w-4 accent-primary"
                checked={stockSourceEnabled}
                onChange={(event) => {
                  setStockSourceEnabled(event.target.checked)
                  setSearchTerm("")
                  setStockSearchTerm("")
                  setQuickSelectedProductName(null)
                  setStockDraft(createCountStockDraft())
                  setSearchDropdownOpen(false)
                  setStockSearchDropdownOpen(false)
                }}
              />
              Use unstocked imports or create a new product
            </label>
          ) : null}
          <Label htmlFor={stockSourceEnabled ? "count-stock-search" : "top-search"} className="text-sm font-semibold">
            {stockSourceEnabled ? "Search unstocked import or create new" : "Search product"}
          </Label>
          <div className="relative mt-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              id={stockSourceEnabled ? "count-stock-search" : "top-search"}
              className="pl-9"
              placeholder={stockSourceEnabled ? "Search pending-price products (2+ letters)..." : "Type product name (3+ letters)..."}
              value={stockSourceEnabled ? stockSearchTerm : searchTerm}
              onFocus={() => {
                if (stockSourceEnabled && stockSearchTerm.trim().length >= 2) setStockSearchDropdownOpen(true)
                if (!stockSourceEnabled && searchTerm.trim().length >= 3) setSearchDropdownOpen(true)
              }}
              onChange={(e) => {
                if (stockSourceEnabled) {
                  setStockSearchTerm(e.target.value)
                  setStockDraft(createCountStockDraft())
                  setStockSearchDropdownOpen(e.target.value.trim().length >= 2)
                } else {
                  setSearchTerm(e.target.value)
                  setQuickSelectedProductName(null)
                  setSearchDropdownOpen(e.target.value.trim().length >= 3)
                }
              }}
              onBlur={() => {
                if (stockSourceEnabled) setTimeout(() => setStockSearchDropdownOpen(false), 150)
                else setTimeout(() => setSearchDropdownOpen(false), 150)
              }}
            />
          </div>
          {stockSourceEnabled && stockSearchDropdownOpen && (stockSearchSuggestions.length > 0 || canCreateStockProduct) ? (
            <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-56 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
              {stockSearchSuggestions.map((productName) => (
                <button
                  key={productName}
                  type="button"
                  className="flex w-full items-center justify-between rounded px-2 py-2 text-left text-sm hover:bg-accent"
                  onMouseDown={(event) => {
                    event.preventDefault()
                    setStockDraft(createCountStockDraft(productName))
                    setStockSearchTerm(productName)
                    setStockSearchDropdownOpen(false)
                  }}
                >
                  <span className="font-medium">{productName}</span>
                  <span className="text-xs text-muted-foreground">Imported · pending price</span>
                </button>
              ))}
              {canCreateStockProduct ? (
                <button
                  type="button"
                  className="flex w-full items-center justify-between rounded px-2 py-2 text-left text-sm hover:bg-accent"
                  onMouseDown={(event) => {
                    event.preventDefault()
                    const productName = stockSearchTerm.replace(/\s+/g, " ").trim()
                    setStockDraft(createCountStockDraft(productName, true))
                    setStockSearchTerm(productName)
                    setStockSearchDropdownOpen(false)
                  }}
                >
                  <span className="font-medium">Create “{stockSearchTerm.trim()}”</span>
                  <span className="text-xs text-muted-foreground">New product</span>
                </button>
              ) : null}
            </div>
          ) : null}
          {!stockSourceEnabled && searchDropdownOpen && searchSuggestions.length > 0 ? (
            <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-48 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
              {searchSuggestions.map((item) => (
                <button
                  key={item.productName}
                  type="button"
                  className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    setSearchTerm(item.productName)
                    setQuickSelectedProductName(countMode === "quick" ? item.productName : null)
                    if (countMode === "quick") {
                      const ordered = products
                        .filter((product) => quickCountedProductKeys.has(countProductKey(product.productName)))
                        .sort((left, right) => (left.countOrder ?? Number.MAX_SAFE_INTEGER) - (right.countOrder ?? Number.MAX_SAFE_INTEGER))
                      const currentIndex = ordered.findIndex((product) => countProductKey(product.productName) === countProductKey(item.productName))
                      setQuickInsertBefore(currentIndex >= 0 && ordered[currentIndex + 1]
                        ? countProductKey(ordered[currentIndex + 1].productName)
                        : "")
                    }
                    setSearchDropdownOpen(false)
                  }}
                >
                  <span className="font-medium">{item.productName}</span>
                  <span className="text-xs text-muted-foreground">{item.shelfName || "No shelf"}</span>
                </button>
              ))}
            </div>
          ) : null}
          {stockSourceEnabled && stockSearchTerm.trim().length >= 2 && !loadingUnstockedProducts
            && stockSearchSuggestions.length === 0 && !canCreateStockProduct ? (
              <p className="mt-2 text-xs text-muted-foreground">No pending-price unstocked import matches this name. Switch the checkbox off to choose an existing stocked product.</p>
            ) : null}
          {stockSourceEnabled && loadingUnstockedProducts ? <p className="mt-2 text-xs text-muted-foreground">Loading unstocked imports...</p> : null}
        </div>

        <div>
          <Label htmlFor="sort-by" className="text-sm font-semibold">Sort by</Label>
          <select
            id="sort-by"
            className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
          >
            <option className="bg-background text-foreground" value="countOrder">Count order (shelf order)</option>
            <option className="bg-background text-foreground" value="name">Product name</option>
            <option className="bg-background text-foreground" value="shelf">Shelf name</option>
            <option className="bg-background text-foreground" value="expected">Expected quantity</option>
            <option className="bg-background text-foreground" value="price">Sales price</option>
            <option className="bg-background text-foreground" value="expiry">Expiry date</option>
            <option className="bg-background text-foreground" value="status">Difference status</option>
          </select>
        </div>
      </div>

      {countMode === "quick" && stockSourceEnabled && stockDraft.productName ? (
        <section aria-labelledby="count-stock-product-title" className="space-y-4 rounded-xl border border-accent/30 bg-accent/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {stockDraft.isNewProduct ? "New catalog product" : "Unstocked imported product"}
              </p>
              <h2 id="count-stock-product-title" className="text-xl font-bold">{stockDraft.productName}</h2>
            </div>
            <div className="flex items-center gap-2">
              <StockProductImageDialog
                productName={stockDraft.productName}
                imageUrl={productImages[countProductKey(stockDraft.productName)]}
                onImageSaved={(imageUrl) => setProductImages((current) => ({
                  ...current,
                  [countProductKey(stockDraft.productName)]: imageUrl,
                }))}
              />
              <Button type="button" variant="ghost" onClick={() => {
                setStockDraft(createCountStockDraft())
                setStockSearchTerm("")
              }}>
                Clear
              </Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex items-center gap-2 rounded-lg border bg-background/70 p-3 text-sm font-medium">
              <input type="checkbox" className="h-4 w-4 accent-primary" checked={stockDraft.carton} onChange={(event) => setStockDraft((current) => ({ ...current, carton: event.target.checked }))} />
              Carton units
            </label>
            <label className="flex items-center gap-2 rounded-lg border bg-background/70 p-3 text-sm font-medium">
              <input type="checkbox" className="h-4 w-4 accent-primary" checked={stockDraft.pack} onChange={(event) => setStockDraft((current) => ({ ...current, pack: event.target.checked }))} />
              Pack units
            </label>
            <label className="flex items-center gap-2 rounded-lg border bg-background/70 p-3 text-sm font-medium">
              <input type="checkbox" className="h-4 w-4 accent-primary" checked={stockDraft.wholesale} onChange={(event) => setStockDraft((current) => ({ ...current, wholesale: event.target.checked }))} />
              Wholesale prices
            </label>
            {stockDraft.carton ? (
              <>
                <div className="rounded-lg border bg-background/70 p-3">
                  <Label htmlFor="count-stock-carton-qty">Carton quantity</Label>
                  <Input id="count-stock-carton-qty" type="number" min="1" value={stockDraft.cartonQty} onChange={(event) => setStockDraft((current) => ({ ...current, cartonQty: event.target.value }))} />
                </div>
                <div className="rounded-lg border bg-background/70 p-3">
                  <Label htmlFor="count-stock-packs-per-carton">Packs per carton</Label>
                  <Input id="count-stock-packs-per-carton" type="number" min="1" value={stockDraft.packsPerCarton} onChange={(event) => setStockDraft((current) => ({ ...current, packsPerCarton: event.target.value }))} />
                </div>
              </>
            ) : null}
            {stockDraft.pack ? (
              <div className="rounded-lg border bg-background/70 p-3">
                <Label htmlFor="count-stock-pack-qty">Pack quantity</Label>
                <Input id="count-stock-pack-qty" type="number" min="1" value={stockDraft.packQty} onChange={(event) => setStockDraft((current) => ({ ...current, packQty: event.target.value }))} />
              </div>
            ) : null}
            {stockDraft.carton || stockDraft.pack ? (
              <div className="rounded-lg border bg-background/70 p-3">
                <Label htmlFor="count-stock-pcs-count">Pieces per pack</Label>
                <Input id="count-stock-pcs-count" type="number" min="1" value={stockDraft.pcsCount} onChange={(event) => setStockDraft((current) => ({ ...current, pcsCount: event.target.value }))} />
              </div>
            ) : null}
            <div className="rounded-lg border bg-background/70 p-3">
              <Label htmlFor="count-stock-pcs-qty">Loose pieces</Label>
              <Input id="count-stock-pcs-qty" type="number" min="0" value={stockDraft.pcsQty} onChange={(event) => setStockDraft((current) => ({ ...current, pcsQty: event.target.value }))} />
            </div>
            <div className="rounded-lg border bg-background/70 p-3">
              <Label htmlFor="count-stock-cost">Purchase cost</Label>
              <Input id="count-stock-cost" type="number" min="0" step="0.01" value={stockDraft.costPrice} onChange={(event) => setStockDraft((current) => ({ ...current, costPrice: event.target.value }))} />
            </div>
            {stockDraft.carton ? (
              <div className="rounded-lg border bg-background/70 p-3">
                <Label htmlFor="count-stock-carton-price">Carton sales price</Label>
                <Input id="count-stock-carton-price" type="number" min="0" step="0.01" value={stockDraft.cartonSalesPrice} onChange={(event) => setStockDraft((current) => ({ ...current, cartonSalesPrice: event.target.value }))} />
              </div>
            ) : null}
            {stockDraft.pack ? (
              <div className="rounded-lg border bg-background/70 p-3">
                <Label htmlFor="count-stock-pack-price">Pack sales price</Label>
                <Input id="count-stock-pack-price" type="number" min="0" step="0.01" value={stockDraft.packSalesPrice} onChange={(event) => setStockDraft((current) => ({ ...current, packSalesPrice: event.target.value }))} />
              </div>
            ) : null}
            <div className="rounded-lg border bg-background/70 p-3">
              <Label htmlFor="count-stock-pcs-price">Piece sales price</Label>
              <Input id="count-stock-pcs-price" type="number" min="0" step="0.01" value={stockDraft.pcsSalesPrice} onChange={(event) => setStockDraft((current) => ({ ...current, pcsSalesPrice: event.target.value }))} />
            </div>
            <div className="rounded-lg border bg-background/70 p-3">
              <Label htmlFor="count-stock-expiry">Expiry date</Label>
              <Input id="count-stock-expiry" type="date" value={stockDraft.expiry} onChange={(event) => setStockDraft((current) => ({ ...current, expiry: event.target.value }))} />
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="button" onClick={addCountStockLine}>
              <Plus className="mr-2 h-4 w-4" />
              Add to stock table
            </Button>
          </div>
        </section>
      ) : null}

      {countMode === "quick" && !stockSourceEnabled && quickSelectedProduct ? (
        <section aria-labelledby="quick-count-product-title" className="space-y-4 rounded-xl border border-accent/30 bg-accent/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Selected product</p>
              <h2 id="quick-count-product-title" className="text-xl font-bold">{quickSelectedProduct.productName}</h2>
            </div>
            <div className="flex items-center gap-2">
              <StockProductImageDialog
                productName={quickSelectedProduct.productName}
                imageUrl={productImages[countProductKey(quickSelectedProduct.productName)]}
                onImageSaved={(imageUrl) => setProductImages((current) => ({
                  ...current,
                  [countProductKey(quickSelectedProduct.productName)]: imageUrl,
                }))}
              />
              <Button
                type="button"
                disabled={dailyCountSaved && !editingSavedCount}
                onClick={() => {
                  const selectedKey = countProductKey(quickSelectedProduct.productName)
                  const ordered = products
                    .filter((product) => quickCountedProductKeys.has(countProductKey(product.productName))
                      && countProductKey(product.productName) !== selectedKey)
                    .sort((left, right) => (left.countOrder ?? Number.MAX_SAFE_INTEGER) - (right.countOrder ?? Number.MAX_SAFE_INTEGER))
                  const insertionIndex = quickInsertBefore
                    ? ordered.findIndex((product) => countProductKey(product.productName) === quickInsertBefore)
                    : ordered.length
                  ordered.splice(insertionIndex < 0 ? ordered.length : insertionIndex, 0, quickSelectedProduct)
                  const nextOrder = new Map(ordered.map((product, index) => [countProductKey(product.productName), index + 1]))
                  setProducts((current) => current.map((product) => {
                    const order = nextOrder.get(countProductKey(product.productName))
                    return order == null ? product : { ...product, countOrder: order }
                  }))
                  setQuickCountedProductKeys((current) => new Set(current).add(selectedKey))
                  setQuickRemovedProductNames((current) => {
                    const next = new Set(current)
                    next.delete(selectedKey)
                    return next
                  })
                  setSaveState("idle")
                  setQuickSelectedProductName(null)
                  setQuickInsertBefore("")
                  setSearchTerm("")
                  setSearchDropdownOpen(false)
                }}
              >
                {quickCountedProductKeys.has(countProductKey(quickSelectedProduct.productName)) ? "Update count table" : "Add to count table"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setQuickSelectedProductName(null)
                  setSearchTerm("")
                  setSearchDropdownOpen(false)
                }}
              >
                Clear
              </Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border bg-background/70 p-3">
              <Label htmlFor="quick-count-pcs">Physical count (pcs)</Label>
              <Input
                id="quick-count-pcs"
                type="number"
                min="0"
                value={quickSelectedProduct.countedPcs ?? ""}
                disabled={dailyCountSaved && !editingSavedCount}
                onChange={(event) => handleCountChange(quickSelectedProduct.productName, event.target.value, "pcs")}
              />
            </div>
            {Number(quickSelectedProduct.piecesPerPack) > 0 ? (
              <div className="rounded-lg border bg-background/70 p-3">
                <Label htmlFor="quick-count-packs">Physical count (packs)</Label>
                <Input
                  id="quick-count-packs"
                  type="number"
                  min="0"
                  value={quickSelectedProduct.countedPacks ?? ""}
                  disabled={dailyCountSaved && !editingSavedCount}
                  onChange={(event) => handleCountChange(quickSelectedProduct.productName, event.target.value, "pack")}
                />
              </div>
            ) : null}
            <div className="rounded-lg border bg-background/70 p-3">
              <Label htmlFor="quick-count-expiry">Expiry date</Label>
              <Input
                id="quick-count-expiry"
                type="date"
                value={quickSelectedProduct.expiryInput || ""}
                disabled={dailyCountSaved && !editingSavedCount}
                onChange={(event) => handleExpiryChange(quickSelectedProduct.productName, event.target.value)}
              />
            </div>
            <div className="rounded-lg border bg-background/70 p-3">
              <p className="text-sm text-muted-foreground">Expected stock</p>
              <p className="font-semibold">{quickSelectedProduct.availablePieces.toLocaleString()} pcs</p>
              <p className="mt-1 text-sm text-muted-foreground">Shelf: {quickSelectedProduct.shelfName || "Unassigned"}</p>
            </div>
            <div className="rounded-lg border bg-background/70 p-3">
              <Label htmlFor="quick-count-insert-before">Position in count table</Label>
              <select
                id="quick-count-insert-before"
                className="mt-1 w-full rounded-md border bg-background px-2 py-2 text-sm"
                value={quickInsertBefore}
                onChange={(event) => setQuickInsertBefore(event.target.value)}
                disabled={dailyCountSaved && !editingSavedCount}
              >
                <option value="">At end of table</option>
                {products
                  .filter((product) => quickCountedProductKeys.has(countProductKey(product.productName))
                    && countProductKey(product.productName) !== countProductKey(quickSelectedProduct.productName))
                  .sort((left, right) => (left.countOrder ?? Number.MAX_SAFE_INTEGER) - (right.countOrder ?? Number.MAX_SAFE_INTEGER))
                  .map((product) => (
                    <option key={product.productName} value={countProductKey(product.productName)}>
                      Before #{product.countOrder ?? "-"} {product.productName}
                    </option>
                  ))}
              </select>
            </div>
          </div>
        </section>
      ) : null}

      {/* Action & Date Controls */}
      <div className="sticky top-2 z-30 flex flex-col gap-3 rounded-lg border bg-card/95 p-4 shadow-md backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Label htmlFor="count-date" className="whitespace-nowrap text-sm font-semibold">Count date:</Label>
            <input
              id="count-date"
              type="date"
              className="rounded border bg-transparent px-3 py-1.5 text-sm"
              value={format(countDate, "yyyy-MM-dd")}
              onChange={(e) => { setSaveState("idle"); setCountDate(new Date(`${e.target.value}T00:00:00`)) }}
            />
            <span className="text-xs text-muted-foreground">({filteredProducts.length} products listed)</span>
          </div>
          {countMode === "quick" ? (
            <Popover open={templatePopoverOpen} onOpenChange={setTemplatePopoverOpen}>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline" className="gap-2" disabled={loading || loadingTemplate || savingTemplate}>
                  <Layers className="h-4 w-4" />
                  Count table templates
                  {loadingTemplate ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] space-y-3">
                <div>
                  <Label htmlFor="count-table-name">Count table name</Label>
                  <Input
                    id="count-table-name"
                    value={tableName}
                    onChange={(event) => setTableName(event.target.value)}
                    placeholder="e.g. Antibiotics shelf"
                    disabled={savingTemplate}
                  />
                </div>
                <div>
                  <Label htmlFor="count-template-picker">Load a saved table</Label>
                  <select
                    id="count-template-picker"
                    className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                    value=""
                    disabled={templatesLoading || loadingTemplate || savingTemplate}
                    onChange={(event) => {
                      const value = event.target.value
                      if (value === "__new_count_table__") requestTemplateAction({ type: "new" })
                      else if (value) requestTemplateAction({ type: "load", id: value })
                    }}
                  >
                    <option value="">{templatesLoading ? "Loading tables..." : "Choose a saved table"}</option>
                    <option value="__new_count_table__">Start a new table</option>
                    {countTemplates.map((template) => (
                      <option key={template.id} value={template.id}>{template.name}</option>
                    ))}
                  </select>
                  {!templatesLoading && countTemplates.length === 0 ? (
                    <p className="mt-1 text-xs text-muted-foreground">No saved count tables yet.</p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  className="w-full"
                  onClick={() => void saveCountTableTemplate()}
                  disabled={savingTemplate || loadingTemplate || templatesLoading}
                >
                  {savingTemplate ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                  Save count table
                </Button>
              </PopoverContent>
            </Popover>
          ) : null}
        </div>

        <div className="max-w-sm">
          <Label htmlFor="shelf-filter" className="text-sm font-semibold">Shelf filter <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <select
            id="shelf-filter"
            className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground"
            value={selectedShelfFilter}
            onChange={(e) => setSelectedShelfFilter(e.target.value)}
          >
            <option className="bg-background text-foreground" value={ALL_PRODUCTS_OPTION}>All products — no shelf required</option>
            {shelves.map((s) => (
              <option key={s.id} className="bg-background text-foreground" value={s.name}>
                {s.name} {s.number ? `(#${s.number})` : ""}
              </option>
            ))}
            <option className="bg-background text-foreground" value={ADD_TO_SHELF_OPTION}>Add to shelf</option>
          </select>
        </div>
      </div>

      {/* Main Table */}
      {selectedShelfFilter && (countMode === "multi" || quickCountedProductKeys.size > 0) ? (
        <div ref={tableTopRef} className="w-full max-w-full overflow-x-auto touch-pan-x touch-pan-y scrollbar-thin [webkit-overflow-scrolling:touch] [overscroll-behavior-x:contain] rounded-lg border">
          <Table className="bg-foreground/10 min-w-[1100px]">
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">S/N</TableHead>
              <TableHead className="w-[240px]">Product name</TableHead>
              {selectedShelfFilter !== ADD_TO_SHELF_OPTION ? <TableHead className="w-[120px]">Count (Pcs)</TableHead> : null}
              {selectedShelfFilter !== ADD_TO_SHELF_OPTION ? <TableHead className="w-[120px]">Count (Pack)</TableHead> : null}
              {canMergeProducts ? <TableHead className="w-16 text-center"><span className="sr-only">Merge</span><GitMerge className="mx-auto h-4 w-4" /></TableHead> : null}
              {selectedShelfFilter === ADD_TO_SHELF_OPTION ? (
                <TableHead className="w-[120px] text-center">Add to shelf</TableHead>
              ) : (
                <TableHead className="w-[160px]">Shelf</TableHead>
              )}
              <TableHead className="w-[150px]">Shortest expiry</TableHead>
              <TableHead className="w-[220px]">Expected quantity</TableHead>
              <TableHead className="w-[220px]">Difference</TableHead>
              <TableHead className="w-[120px]">Sales price</TableHead>
              {countMode === "quick" ? <TableHead className="w-[90px]">Remove</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={(canMergeProducts ? (selectedShelfFilter === ADD_TO_SHELF_OPTION ? 8 : 10) : (selectedShelfFilter === ADD_TO_SHELF_OPTION ? 7 : 9)) + (countMode === "quick" ? 1 : 0)} className="py-8 justify-center items-center text-center text-muted-foreground">
                  Loading stock count products...
                </TableCell>
              </TableRow>
            ) : filteredProducts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={(canMergeProducts ? (selectedShelfFilter === ADD_TO_SHELF_OPTION ? 8 : 10) : (selectedShelfFilter === ADD_TO_SHELF_OPTION ? 7 : 9)) + (countMode === "quick" ? 1 : 0)} className="py-8 justify-center items-center text-center text-muted-foreground">
                  {countMode === "quick" ? "Search for a product and choose a suggestion to count it." : "No stock products found for audit."}
                </TableCell>
              </TableRow>
            ) : (
              paginatedProducts.map((p, index) => {
                const hasCount = p.countedPcs !== "" && p.countedPcs !== undefined && p.countedPcs !== null
                const countNum = hasCount ? Number(p.countedPcs) : null
                const diffPcs = countNum !== null ? countNum - p.availablePieces : null
                const piecesPerPack = Number(p.piecesPerPack) || 0
                const countedPacks = p.countedPacks == null
                  ? (countNum == null || piecesPerPack <= 0 ? "" : String(Math.floor(countNum / piecesPerPack)))
                  : String(p.countedPacks)
                const looseCountedPcs = countNum == null
                  ? ""
                  : String(countNum - (Number(countedPacks) || 0) * piecesPerPack)

                const expectedFormatted = formatPcsToUnits(p.availablePieces, p.packsPerCarton, p.piecesPerPack, p.cartonEnabled, p.packEnabled)
                const diffFormatted = diffPcs !== null ? formatPcsToUnits(diffPcs, p.packsPerCarton, p.piecesPerPack, p.cartonEnabled, p.packEnabled) : "-"

                const isLower = diffPcs !== null && diffPcs < 0
                const isExceeded = diffPcs !== null && diffPcs > 0

                return (
                  <TableRow
                    key={p.productName}
                    className={`${hasCount ? "bg-muted/30" : "hover:bg-muted/40"} ${countMode === "quick" ? "cursor-pointer" : ""}`}
                    onClick={countMode === "quick" ? () => {
                      setQuickSelectedProductName(p.productName)
                      setSearchTerm(p.productName)
                      setSearchDropdownOpen(false)
                    } : undefined}
                  >
                    <TableCell className="justify-center items-center text-center">{(currentPage - 1) * productsPerPage + index + 1}</TableCell>
                    <TableCell className="font-medium justify-center items-center text-center">{p.countOrder ? <span className="mr-2 inline-flex min-w-7 justify-center rounded bg-primary/10 px-1.5 py-0.5 text-xs font-bold text-primary">{p.countOrder}</span> : null}{p.productName}</TableCell>
                    {selectedShelfFilter !== ADD_TO_SHELF_OPTION ? <TableCell className="justify-center items-center text-center">
                      <Input
                        type="number"
                        min="0"
                        placeholder="Count pcs"
                        className="h-8 text-xs font-semibold"
                        value={piecesPerPack > 0 ? looseCountedPcs : p.countedPcs ?? ""}
                        disabled={dailyCountSaved && !editingSavedCount}
                        onChange={(e) => handleCountChange(p.productName, e.target.value, "pcs")}
                      />
                    </TableCell> : null}
                    {selectedShelfFilter !== ADD_TO_SHELF_OPTION ? <TableCell className="justify-center items-center text-center">
                      <Input
                        type="number"
                        min="0"
                        placeholder={piecesPerPack > 0 ? "Count packs" : "No pack size"}
                        className="h-8 text-xs font-semibold"
                        value={countedPacks}
                        disabled={piecesPerPack <= 0 || (dailyCountSaved && !editingSavedCount)}
                        onChange={(e) => handleCountChange(p.productName, e.target.value, "pack")}
                      />
                      {piecesPerPack > 0 ? <span className="text-[10px] text-muted-foreground">{piecesPerPack} pcs/pack</span> : null}
                    </TableCell> : null}
                    {canMergeProducts ? <TableCell className="justify-center items-center text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Merge ${p.productName}`}
                        title={`Merge ${p.productName}`}
                        onClick={() => {
                          setMergeSource(p.productName)
                          setMergeTarget("")
                          setSelectedMergeProducts([])
                          setMergeDialogOpen(true)
                        }}
                      >
                        <GitMerge className="h-4 w-4 text-amber-600" />
                      </Button>
                    </TableCell> : null}
                    {selectedShelfFilter === ADD_TO_SHELF_OPTION ? (
                      <TableCell className="justify-center items-center text-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Add ${p.productName} to a shelf`}
                          title={`Add ${p.productName} to a shelf`}
                          onClick={() => {
                            setAssignProductName(p.productName)
                            setAssignShelfId("")
                            setAssignShelfOpen(true)
                          }}
                        >
                          <span className="text-lg font-bold text-emerald-500">+</span>
                        </Button>
                      </TableCell>
                    ) : (
                      <TableCell className="justify-center items-center text-center">
                        <select
                          className="w-full rounded border bg-transparent px-2 py-1 text-xs"
                          value={p.shelfId || ""}
                          disabled={dailyCountSaved && !editingSavedCount}
                          onChange={(e) => handleShelfAssign(p.productName, e.target.value)}
                        >
                          <option value="">Select shelf</option>
                          {shelves.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} {s.number ? `(#${s.number})` : ""}
                            </option>
                          ))}
                        </select>
                      </TableCell>
                    )}
                    <TableCell className="justify-center items-center text-center">
                      <input
                        type="date"
                        className="w-full rounded border bg-transparent px-2 py-1 text-xs"
                        value={p.expiryInput || ""}
                        disabled={dailyCountSaved && !editingSavedCount}
                        onChange={(e) => handleExpiryChange(p.productName, e.target.value)}
                      />
                    </TableCell>
                    <TableCell className="text-xs justify-center items-center text-center">
                      <div>{expectedFormatted}</div>
                      <div className="text-[11px] text-muted-foreground">({p.availablePieces.toLocaleString()} Pcs total)</div>
                    </TableCell>
                    <TableCell className="text-xs font-medium justify-center items-center text-center">
                      {diffPcs === null ? (
                        <span className="text-muted-foreground">-</span>
                      ) : (
                        <span className={isLower ? "text-red-500 font-bold" : isExceeded ? "text-emerald-500 font-bold" : "text-foreground font-semibold"}>
                          {diffFormatted} ({diffPcs > 0 ? `+${diffPcs}` : diffPcs} Pcs)
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs justify-center items-center text-center">
                      {p.pcsSalesPrice ? `₦${p.pcsSalesPrice.toLocaleString()}/pc` : p.packSalesPrice ? `₦${p.packSalesPrice.toLocaleString()}/pk` : "-"}
                    </TableCell>
                    {countMode === "quick" ? (
                      <TableCell className="text-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove ${p.productName} from count table`}
                          title={`Remove ${p.productName} from count table`}
                          disabled={dailyCountSaved && !editingSavedCount}
                          onClick={(event) => { event.stopPropagation(); removeQuickCountProduct(p.productName) }}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    ) : null}
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
        </div>
      ) : null}
      {COUNT_STOCK_ENABLED && stockLines.length > 0 ? (
        <section className="space-y-4 rounded-lg border bg-card p-4" aria-labelledby="count-stock-table-title">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="count-stock-table-title" className="text-xl font-semibold">Stock table from Count</h2>
              <p className="text-sm text-muted-foreground">
                Staff submissions stay pending until an admin approves this entire table from Stock History.
              </p>
            </div>
            <span className="text-sm text-muted-foreground">{stockLines.length} product line(s)</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <Label htmlFor="count-stock-company">Company name</Label>
              <Input id="count-stock-company" value={stockCompanyName} onChange={(event) => setStockCompanyName(event.target.value)} />
            </div>
            <div>
              <Label htmlFor="count-stock-rep">Rep name</Label>
              <Input id="count-stock-rep" value={stockRepName} onChange={(event) => setStockRepName(event.target.value)} />
            </div>
            <div>
              <Label htmlFor="count-stock-paid">Amount paid</Label>
              <Input id="count-stock-paid" type="number" min="0" step="0.01" value={stockAmountPaid} onChange={(event) => setStockAmountPaid(event.target.value)} />
            </div>
          </div>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Units / total pieces</TableHead>
                  <TableHead>Purchase cost</TableHead>
                  <TableHead>Selling prices</TableHead>
                  <TableHead>Expiry</TableHead>
                  <TableHead>Remove</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stockLines.map((line, index) => (
                  <TableRow key={`${countProductKey(line.productName)}-${index}`}>
                    <TableCell className="font-medium">{line.productName}</TableCell>
                    <TableCell>
                      <span className="block">{countStockPieces(line).toLocaleString()} pcs total</span>
                      {line.carton ? <span className="block text-xs text-muted-foreground">{line.cartonQty} carton(s) × {line.packsPerCarton} packs × {line.pcsCount} pcs</span> : null}
                      {line.pack ? <span className="block text-xs text-muted-foreground">{line.packQty} pack(s) × {line.pcsCount} pcs</span> : null}
                      {Number(line.pcsQty) > 0 ? <span className="block text-xs text-muted-foreground">{line.pcsQty} loose pcs</span> : null}
                    </TableCell>
                    <TableCell>₦{Number(line.costPrice).toLocaleString()}</TableCell>
                    <TableCell>
                      <span className="block text-xs">{line.wholesale ? "Wholesale" : "Retail"}</span>
                      {Number(line.cartonSalesPrice) > 0 ? <span className="block text-xs">Carton ₦{Number(line.cartonSalesPrice).toLocaleString()}</span> : null}
                      {Number(line.packSalesPrice) > 0 ? <span className="block text-xs">Pack ₦{Number(line.packSalesPrice).toLocaleString()}</span> : null}
                      {Number(line.pcsSalesPrice) > 0 ? <span className="block text-xs">Piece ₦{Number(line.pcsSalesPrice).toLocaleString()}</span> : null}
                    </TableCell>
                    <TableCell>{line.expiry || "-"}</TableCell>
                    <TableCell>
                      <Button type="button" size="icon" variant="ghost" aria-label={`Remove ${line.productName} from stock table`} onClick={() => setStockLines((current) => current.filter((_, rowIndex) => rowIndex !== index))}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium">
              Total purchase cost: ₦{stockLines.reduce((sum, line) => sum + (Number(line.costPrice) || 0), 0).toLocaleString()}
            </p>
            <Button type="button" onClick={() => void handleSaveCountStock()} disabled={savingCountStock}>
              {savingCountStock ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
              {savingCountStock ? "Submitting..." : "Submit stock table"}
            </Button>
          </div>
        </section>
      ) : null}
      {countMode === "quick" && !stockSourceEnabled && quickCountedProductKeys.size === 0 && !quickSelectedProduct && !loading ? (
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          Search for a product, enter its physical count, then add it to the count list.
        </p>
      ) : null}

      <div className="fixed bottom-5 right-5 z-40 flex gap-2">
        {dailyCountSaved && !editingSavedCount ? (
          <Button type="button" onClick={() => { setEditingSavedCount(true); setSaveState("idle") }} className="h-12 gap-2 rounded-full px-6 shadow-xl">
            <Check className="h-4 w-4" />Edit count for this day
          </Button>
        ) : <Button type="button" onClick={() => void handleSaveStockCount()} disabled={saving || saveState === "saved"} className="h-12 gap-2 rounded-full px-6 shadow-xl">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}{editingSavedCount ? "Save count edits" : "Save count"}
        </Button>}
      </div>

      {selectedShelfFilter && !loading && paginatedProducts.length > 0 && totalPages > 1 ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button variant="outline" onClick={() => { setCurrentPage((page) => Math.max(1, page - 1)); tableTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }) }} disabled={currentPage === 1}>Previous</Button>
          {pageNumbers.map((page) => (
            <Button key={page} type="button" variant={page === currentPage ? "default" : "outline"} className="h-9 w-9 p-0" onClick={() => { setCurrentPage(page); tableTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }) }}>{page}</Button>
          ))}
          <Button variant="outline" onClick={() => { setCurrentPage((page) => Math.min(totalPages, page + 1)); tableTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }) }} disabled={currentPage === totalPages}>Next</Button>
          <span className="ml-1 text-sm text-muted-foreground">Page {currentPage} of {totalPages}</span>
        </div>
      ) : null}

      <Dialog
        open={templateActionOpen}
        onOpenChange={(open) => {
          setTemplateActionOpen(open)
          if (!open) setTemplateAction(null)
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Replace the current count table?</DialogTitle>
            <DialogDescription>
              Your current product list and unsaved counts will be discarded. Saved templates are never changed; loading one creates a new working copy.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setTemplateActionOpen(false)}>
              Keep current table
            </Button>
            <Button type="button" onClick={confirmTemplateAction}>
              Discard and continue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal 1: Create Shelf */}
      <Dialog open={createShelfOpen} onOpenChange={setCreateShelfOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create shelf</DialogTitle>
            <DialogDescription>Add a new shelf object to organize stock products.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-3">
            <div>
              <Label htmlFor="new-shelf-name">Shelf name *</Label>
              <Input id="new-shelf-name" value={shelfName} onChange={(e) => setShelfName(e.target.value)} placeholder="e.g. Shelf A" />
            </div>
            <div>
              <Label htmlFor="new-shelf-num">Shelf number</Label>
              <Input id="new-shelf-num" value={shelfNumber} onChange={(e) => setShelfNumber(e.target.value)} placeholder="e.g. 01" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="row-from">Row from</Label>
                <Input id="row-from" type="number" value={shelfRowFrom} onChange={(e) => setShelfRowFrom(e.target.value)} placeholder="2" />
              </div>
              <div>
                <Label htmlFor="row-to">Row to</Label>
                <Input id="row-to" type="number" value={shelfRowTo} onChange={(e) => setShelfRowTo(e.target.value)} placeholder="3" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="col-from">Column from</Label>
                <Input id="col-from" type="number" value={shelfColFrom} onChange={(e) => setShelfColFrom(e.target.value)} placeholder="1" />
              </div>
              <div>
                <Label htmlFor="col-to">Column to</Label>
                <Input id="col-to" type="number" value={shelfColTo} onChange={(e) => setShelfColTo(e.target.value)} placeholder="4" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" onClick={handleShelfCreate} disabled={savingShelf}>
              {savingShelf ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Save shelf
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal 2: Merge Product Confirmation */}
      {canMergeProducts ? <Dialog open={mergeDialogOpen} onOpenChange={setMergeDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GitMerge className="h-5 w-5 text-amber-500" />
              Combine &amp; Merge Products
            </DialogTitle>
            <DialogDescription>
              Search and tick checkboxes for duplicate versions to combine into 1 product.
              The <strong>last checked product</strong> is the preserved target name.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <Label htmlFor="merge-target-input" className="text-xs font-semibold">
                Type product name to search &amp; select duplicates
              </Label>
              <Input
                id="merge-target-input"
                className="mt-1"
                placeholder="Search products (e.g. Paracetamol, Amox...)"
                value={mergeTarget}
                onChange={(e) => setMergeTarget(e.target.value)}
              />
            </div>

            {/* Suggestions list with checkboxes and prices */}
            {mergeTarget.trim().length >= 2 ? (
              <div className="rounded-md border bg-muted/20 p-2">
                <p className="mb-2 text-[11px] font-medium text-muted-foreground">
                  Matching products (tick to select, last ticked becomes preserved name):
                </p>
                {mergeTargetSuggestions.length === 0 ? (
                  <p className="py-2 text-center text-xs text-muted-foreground">No matching products found.</p>
                ) : (
                  <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                    {mergeTargetSuggestions.map((item) => {
                      const isChecked = selectedMergeProducts.some(
                        (p) => p.toLowerCase() === item.productName.toLowerCase()
                      )
                      const isPreserved = preservedTarget?.toLowerCase() === item.productName.toLowerCase()

                      const priceLabels = [
                        item.pcsSalesPrice != null ? `₦${item.pcsSalesPrice.toLocaleString()}/pc` : null,
                        item.packSalesPrice != null ? `₦${item.packSalesPrice.toLocaleString()}/pack` : null,
                        item.cartonSalesPrice != null ? `₦${item.cartonSalesPrice.toLocaleString()}/ctn` : null,
                      ].filter((l): l is string => l !== null)

                      return (
                        <div
                          key={item.productName}
                          className={`flex items-center justify-between gap-2 rounded-md border p-2 text-xs transition-colors ${
                            isPreserved
                              ? "border-emerald-500/60 bg-emerald-500/10 dark:bg-emerald-950/20"
                              : isChecked
                              ? "border-amber-500/50 bg-amber-500/10 dark:bg-amber-950/20"
                              : "hover:bg-muted/50"
                          }`}
                        >
                          <label className="flex flex-1 cursor-pointer items-center gap-2.5">
                            <input
                              type="checkbox"
                              className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                              checked={isChecked}
                              onChange={() => toggleMergeProduct(item.productName)}
                            />
                            <span className="font-medium text-foreground">{item.productName}</span>
                          </label>

                          <div className="flex items-center gap-2">
                            {priceLabels.length > 0 ? (
                              <span className="rounded bg-background px-1.5 py-0.5 text-[11px] font-semibold text-foreground border shadow-xs">
                                {priceLabels.join(" · ")}
                              </span>
                            ) : null}

                            {isPreserved ? (
                              <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                ★ Preserved Target
                              </span>
                            ) : isChecked ? (
                              <button
                                type="button"
                                className="text-[10px] text-muted-foreground underline hover:text-foreground"
                                onClick={() => setAsPreservedTarget(item.productName)}
                              >
                                Set as Target
                              </button>
                            ) : null}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            ) : null}

            {/* Merge Plan Summary */}
            {preservedTarget ? (
              <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs space-y-2">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                  <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                  Preserved Target Name (Surviving Product):
                </div>
                <div className="rounded bg-background/80 p-2 font-bold text-foreground border border-emerald-500/20">
                  {preservedTarget}
                </div>

                <div className="mt-2 text-[11px] text-emerald-900 dark:text-emerald-200">
                  <strong>{sourcesToMerge.length} product(s)</strong> will be merged into <em>{preservedTarget}</em>:
                </div>
                <div className="flex flex-wrap gap-1">
                  {sourcesToMerge.map((src) => (
                    <span
                      key={src}
                      className="inline-flex items-center gap-1 rounded bg-muted/80 px-2 py-0.5 text-[11px] font-medium border"
                    >
                      <span>{src}</span>
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-md border border-dashed p-3 text-center text-xs text-muted-foreground">
                Search above and tick checkboxes for the duplicate versions you want to combine.
                The last checked product will be the preserved name.
              </div>
            )}

            <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] text-amber-800 dark:text-amber-300">
              <strong>Warning:</strong> All previous DB stock, sales, count lines, and shelf assignments for the selected products will be permanently updated to the preserved target name to eliminate duplicates.
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => setMergeDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleMergeExecute}
              disabled={merging || !preservedTarget || sourcesToMerge.length === 0}
            >
              {merging ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Confirm combine &amp; merge ({sourcesToMerge.length + (preservedTarget ? 1 : 0)} products)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog> : null}

      {/* Modal 3: Assign Product To Shelf */}
      <Dialog open={assignShelfOpen} onOpenChange={setAssignShelfOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add product to shelf</DialogTitle>
            <DialogDescription>Select a shelf to assign <strong className="text-foreground">{assignProductName}</strong> to.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-3">
            <div>
              <Label htmlFor="assign-shelf-select">Available shelves</Label>
              <select
                id="assign-shelf-select"
                className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground"
                value={assignShelfId}
                onChange={(e) => setAssignShelfId(e.target.value)}
              >
                <option value="">Select shelf</option>
                {shelves.map((shelf) => (
                  <option key={shelf.id} value={shelf.id}>
                    {shelf.name} {shelf.number ? `(#${shelf.number})` : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => setAssignShelfOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleAssignShelfToProduct} disabled={!assignShelfId.trim()}>
              Save shelf
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal 4: View Stock Counts Dialog */}
      <Dialog open={dateRangeOpen} onOpenChange={setDateRangeOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>View saved stock counts</DialogTitle>
            <DialogDescription>Select a date or date range to inspect saved stock count sessions.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-3">
            <div>
              <Label htmlFor="count-single-date">Single date</Label>
              <input
                id="count-single-date"
                type="date"
                className="mt-1 w-full rounded border bg-transparent px-3 py-2 text-sm"
                value={format(viewDate, "yyyy-MM-dd")}
                onChange={(e) => {
                  setViewDate(new Date(`${e.target.value}T00:00:00`))
                  setViewRange({ from: undefined, to: undefined })
                }}
              />
            </div>
            <div>
              <Label htmlFor="count-range-from">Range from</Label>
              <input
                id="count-range-from"
                type="date"
                className="mt-1 w-full rounded border bg-transparent px-3 py-2 text-sm"
                value={viewRange.from ? format(viewRange.from, "yyyy-MM-dd") : ""}
                onChange={(e) => setViewRange((prev) => ({ ...prev, from: e.target.value ? new Date(`${e.target.value}T00:00:00`) : undefined }))}
              />
            </div>
            <div>
              <Label htmlFor="count-range-to">Range to</Label>
              <input
                id="count-range-to"
                type="date"
                className="mt-1 w-full rounded border bg-transparent px-3 py-2 text-sm"
                value={viewRange.to ? format(viewRange.to, "yyyy-MM-dd") : ""}
                onChange={(e) => setViewRange((prev) => ({ ...prev, to: e.target.value ? new Date(`${e.target.value}T00:00:00`) : undefined }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => { router.push("/count/all"); setDateRangeOpen(false) }}>
              All
            </Button>
            <Button
              type="button"
              onClick={() => {
                const from = viewRange.from ? format(viewRange.from, "yyyy-MM-dd") : ""
                const to = viewRange.to ? format(viewRange.to, "yyyy-MM-dd") : ""
                router.push(from && to ? `/count/${from}_to_${to}` : `/count/${format(viewDate, "yyyy-MM-dd")}`)
                setDateRangeOpen(false)
              }}
            >
              OK
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  )
}
